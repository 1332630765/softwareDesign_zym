import { readFileSync } from "node:fs";
import { SvgEditor } from "../application/SvgEditor.js";
import { ShapeFactory } from "../domain/ShapeFactory.js";
import { TreeDecoratorRegistry } from "../domain/TreeDecorator.js";
import { AttributeHandlerRegistry } from "../domain/AttributeHandler.js";
import { PluginHost } from "../plugins/PluginHost.js";
import { ConfigPluginLoader } from "../plugins/ConfigPluginLoader.js";
import { type Plugin, type PluginManifest } from "../plugins/PluginContract.js";
import stats from "../plugins/stats/plugin.js";
import dir from "../plugins/dir/plugin.js";
import box from "../plugins/box/plugin.js";
import treeStar from "../plugins/tree-star/plugin.js";
import diamond from "../plugins/diamond/plugin.js";
import { CommandRegistry } from "./CliCommand.js";
import { CommandDispatcher } from "./CommandDispatcher.js";
import { registerBuiltinCommands } from "./BuiltinCommands.js";
import { registerBuiltinShapes } from "./BuiltinShapes.js";

export interface AssemblyResult {
  dispatcher: CommandDispatcher;
  errors: string[];
}

/** Composition root: choose plugins in code or in config, then use the same host. */
export async function assemble(configPath?: string): Promise<AssemblyResult> {
  const factory = new ShapeFactory();
  registerBuiltinShapes(factory);
  const commands = new CommandRegistry();
  registerBuiltinCommands(commands);
  const decorators = new TreeDecoratorRegistry();
  const attributes = new AttributeHandlerRegistry();
  const editor = new SvgEditor(factory, undefined, undefined, undefined, decorators, attributes);
  const dispatcher = new CommandDispatcher(editor, commands);
  const host = new PluginHost(factory, commands, decorators, attributes);
  if (configPath !== undefined) {
    return { dispatcher, errors: await new ConfigPluginLoader(host).load(configPath) };
  }
  const errors: string[] = [];
  const coded: Array<[string, Plugin]> = [["stats", stats], ["dir", dir], ["box", box], ["tree-star", treeStar],
    ["diamond", diamond]];
  for (const [name, plugin] of coded) {
    try {
      const manifest = JSON.parse(readFileSync(new URL(`../../plugins/${name}/package.json`, import.meta.url), "utf8")) as PluginManifest;
      host.activate(manifest, plugin);
    } catch (error) {
      errors.push(`error: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return { dispatcher, errors };
}
