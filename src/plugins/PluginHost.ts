import { ShapeFactory } from "../domain/ShapeFactory.js";
import { CommandRegistry } from "../cli/CliCommand.js";
import { TreeDecoratorRegistry } from "../domain/TreeDecorator.js";
import { AttributeHandlerRegistry } from "../domain/AttributeHandler.js";
import { type Plugin, type PluginManifest, StagedPluginContext } from "./PluginContract.js";

/** Host-side assembly. A failed plugin cannot leave partial registrations behind. */
export class PluginHost {
  constructor(
    private readonly shapes: ShapeFactory,
    private readonly commands: CommandRegistry,
    private readonly decorators: TreeDecoratorRegistry,
    private readonly attributes: AttributeHandlerRegistry
  ) {}

  activate(manifest: PluginManifest, plugin: Plugin, options?: unknown): void {
    const stage = new StagedPluginContext();
    try {
      plugin.activate(stage, options);
    } catch (error) {
      throw new Error(`plugin failed to activate: ${manifest.name} (${this.reason(error)})`);
    }
    const contributions = stage.verify(manifest);
    const rollback: Array<() => void> = [];
    const publish = (category: string, name: string, register: () => void, undo: () => void): void => {
      try { register(); } catch (error) {
        const reason = this.reason(error);
        if (/duplicate|already registered/.test(reason)) {
          throw new Error(`duplicate registration: ${category}/${name}`);
        }
        throw new Error(`plugin failed to activate: ${manifest.name} (${reason})`);
      }
      rollback.push(undo);
    };
    try {
      for (const item of contributions.shapes) {
        publish("shapes", item.type, () => this.shapes.register(item), () => this.shapes.unregister(item.type));
      }
      for (const item of contributions.commands) {
        publish("commands", item.name, () => this.commands.register(item), () => this.commands.unregister(item.name));
      }
      for (const item of contributions.decorators) {
        publish("decorators", item.name, () => this.decorators.register(item),
          () => this.decorators.unregister(item.name));
      }
      for (const item of contributions.attributes) {
        publish("attributes", item.name, () => this.attributes.register(item),
          () => this.attributes.unregister(item.name));
      }
    } catch (error) {
      for (const undo of rollback.reverse()) undo();
      throw error;
    }
  }

  private reason(error: unknown): string { return error instanceof Error ? error.message : String(error); }
}
