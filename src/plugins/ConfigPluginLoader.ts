import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { type Plugin, type PluginManifest } from "./PluginContract.js";
import { PluginHost } from "./PluginHost.js";

interface ConfigEntry { module: string; enabled?: boolean; options?: unknown }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function entries(config: unknown): ConfigEntry[] {
  if (!isRecord(config) || !Array.isArray(config.plugins)) throw new Error("invalid plugin config");
  return config.plugins.map((item: unknown) => {
    if (!isRecord(item) || typeof item.module !== "string" || !item.module.trim()
      || (item.enabled !== undefined && typeof item.enabled !== "boolean")) {
      throw new Error("invalid plugin config");
    }
    return { module: item.module, enabled: item.enabled as boolean | undefined, options: item.options };
  });
}

function packageDirectory(entry: string): string {
  let directory = dirname(entry);
  while (true) {
    if (existsSync(join(directory, "package.json"))) return directory;
    const parent = dirname(directory);
    if (parent === directory) throw new Error("plugin package.json not found");
    directory = parent;
  }
}

/** Resolves modules from the config file, then delegates registration to PluginHost. */
export class ConfigPluginLoader {
  constructor(private readonly host: PluginHost) {}

  async load(configPath: string): Promise<string[]> {
    let configured: ConfigEntry[];
    try {
      configured = entries(JSON.parse(readFileSync(configPath, "utf8")));
    } catch {
      return ["error: invalid plugin config"];
    }
    const errors: string[] = [];
    const base = dirname(resolve(configPath));
    const requireFromConfig = createRequire(resolve(configPath));
    for (const item of configured) {
      if (item.enabled === false) continue;
      let entry: string;
      try {
        entry = requireFromConfig.resolve(item.module);
      } catch (error) {
        const local = item.module.startsWith(".") || isAbsolute(item.module);
        const targetExists = local && existsSync(resolve(base, item.module));
        if (isRecord(error) && error.code === "MODULE_NOT_FOUND" && !targetExists) {
          errors.push(`error: plugin not found: ${item.module}`);
        } else {
          errors.push(`error: plugin failed to activate: ${item.module} (${this.reason(error)})`);
        }
        continue;
      }
      let manifest: PluginManifest;
      let loaded: Record<string, unknown>;
      try {
        const configuredPath = resolve(base, item.module);
        const packageDir = item.module.startsWith(".") || isAbsolute(item.module)
          ? (existsSync(configuredPath) && statSync(configuredPath).isDirectory()
            ? configuredPath : packageDirectory(entry))
          : packageDirectory(entry);
        manifest = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8"));
        if (!isRecord(manifest) || typeof manifest.name !== "string") throw new Error("invalid plugin manifest");
        loaded = await import(pathToFileURL(entry).href);
      } catch (error) {
        errors.push(`error: plugin failed to activate: ${item.module} (${this.reason(error)})`);
        continue;
      }
      if (!loaded.default) {
        errors.push(`error: plugin has no default export: ${item.module}`);
        continue;
      }
      const plugin = loaded.default as Plugin;
      if (typeof plugin.activate !== "function") {
        errors.push(`error: plugin failed to activate: ${manifest.name} (invalid default export)`);
        continue;
      }
      try {
        this.host.activate(manifest, plugin, item.options);
      } catch (error) {
        errors.push(`error: ${this.reason(error)}`);
      }
    }
    return errors;
  }

  private reason(error: unknown): string { return error instanceof Error ? error.message : String(error); }
}
