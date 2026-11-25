import { type Plugin } from "../PluginContract.js";
import { BoxProvider } from "./BoxProvider.js";
import { BoxAttributes } from "./BoxAttributes.js";
import { BoxTypeDecorator } from "./BoxTypeDecorator.js";

const plugin: Plugin = {
  activate(context) {
    context.registerShape(new BoxProvider());
    context.registerAttribute(new BoxAttributes());
    context.registerDecorator(new BoxTypeDecorator());
  }
};

export default plugin;
