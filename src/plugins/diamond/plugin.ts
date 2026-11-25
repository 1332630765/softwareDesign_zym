import { type Plugin } from "../PluginContract.js";
import { DiamondProvider } from "./DiamondProvider.js";

const plugin: Plugin = {
  activate(context) { context.registerShape(new DiamondProvider()); }
};

export default plugin;
