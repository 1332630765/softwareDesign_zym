import { type Plugin } from "../PluginContract.js";
import { DirCommand } from "./DirCommand.js";
import { NodeDirectoryReader } from "./NodeDirectoryReader.js";

const plugin: Plugin = {
  activate(context) { context.registerCommand(new DirCommand(new NodeDirectoryReader())); }
};

export default plugin;
