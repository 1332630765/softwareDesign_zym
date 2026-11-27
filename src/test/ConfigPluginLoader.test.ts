import { createTestShapeFactory } from "./helpers/CliFixture.js";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ConfigPluginLoader } from "../plugins/ConfigPluginLoader.js";
import { PluginHost } from "../plugins/PluginHost.js";
import { CommandRegistry } from "../cli/CliCommand.js";
import { TreeDecoratorRegistry } from "../domain/TreeDecorator.js";
import { AttributeHandlerRegistry } from "../domain/AttributeHandler.js";

test("config loader reports four failure classes, continues, and passes options", async () => {
  const folder = mkdtempSync(join(tmpdir(), "svg-loader-"));
  const commands = new CommandRegistry();
  const loader = new ConfigPluginLoader(new PluginHost(createTestShapeFactory(), commands,
    new TreeDecoratorRegistry(), new AttributeHandlerRegistry()));
  const make = (id: string, code: string, declared: string[]): void => {
    const dir = join(folder, id);
    mkdirSync(dir);
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: id, type: "module", main: "index.js",
      contributes: { commands: declared } }));
    writeFileSync(join(dir, "index.js"), code);
  };
  const command = (name: string) => `export default { activate(ctx, options) { ctx.registerCommand({name: '${name}', help: '${name}', execute: () => String(options?.value ?? '${name}')}); } };`;
  try {
    make("no-default", "export const value = 1;", []);
    make("mismatch", command("actual"), ["declared"]);
    make("throws", "export default { activate() { throw new Error('boom'); } };", []);
    make("good", command("good"), ["good"]);
    make("duplicate", command("good"), ["good"]);
    mkdirSync(join(folder, "broken-entry"));
    writeFileSync(join(folder, "broken-entry", "package.json"),
      JSON.stringify({ name: "broken-entry", type: "module", main: "missing.js", contributes: {} }));
    const config = join(folder, "plugins.config.json");
    writeFileSync(config, JSON.stringify({ plugins: [
      { module: "./missing" }, { module: "./no-default" }, { module: "./mismatch" },
      { module: "./throws" }, { module: "./good", options: { value: "configured" } },
      { module: "./duplicate" }, { module: "./broken-entry" }, { module: "./disabled", enabled: false }
    ] }));
    const errors = await loader.load(config);
    assert.equal(errors.length, 6);
    assert.match(errors[0], /plugin not found: \.\/missing/);
    assert.match(errors[1], /plugin has no default export: \.\/no-default/);
    assert.match(errors[2], /plugin manifest mismatch: mismatch/);
    assert.match(errors[3], /plugin failed to activate: throws \(boom\)/);
    assert.match(errors[4], /duplicate registration: commands\/good/);
    assert.match(errors[5], /plugin failed to activate: \.\/broken-entry/);
    assert.equal(commands.find("good")?.execute([], {} as never), "configured");
    assert.equal(commands.find("actual"), undefined);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test("invalid config does not activate plugins", async () => {
  const folder = mkdtempSync(join(tmpdir(), "svg-config-"));
  try {
    const config = join(folder, "plugins.config.json");
    writeFileSync(config, '{"plugins":[{"module":7}]}');
    const loader = new ConfigPluginLoader(new PluginHost(createTestShapeFactory(), new CommandRegistry(),
      new TreeDecoratorRegistry(), new AttributeHandlerRegistry()));
    assert.deepEqual(await loader.load(config), ["error: invalid plugin config"]);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
