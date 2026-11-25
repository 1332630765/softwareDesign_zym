import { type Plugin } from "../PluginContract.js";
import { StatsCommand } from "./StatsCommand.js";

const plugin: Plugin = {
  activate(context) { context.registerCommand(new StatsCommand()); }
};

export default plugin;
