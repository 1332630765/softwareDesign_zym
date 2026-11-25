import { type Plugin } from "../PluginContract.js";
import { ModifiedStar } from "./ModifiedStar.js";

const plugin: Plugin = {
  activate(context) { context.registerDecorator(new ModifiedStar()); }
};

export default plugin;
