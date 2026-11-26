import { type ShapeProvider } from "../domain/ShapeProvider.js";
import { type CliCommand } from "../cli/CliCommand.js";
import { type TreeDecorator } from "../domain/TreeDecorator.js";
import { type AttributeHandler } from "../domain/AttributeHandler.js";

export interface PluginManifest {
  readonly name: string;
  readonly contributes?: {
    readonly shapes?: readonly string[];
    readonly commands?: readonly string[];
    readonly decorators?: readonly string[];
    readonly attributes?: readonly string[];
  };
}

/** The only registration surface visible to an activating plugin. */
export interface PluginContext {
  registerShape(provider: ShapeProvider): void;
  registerCommand(command: CliCommand): void;
  registerDecorator(decorator: TreeDecorator): void;
  registerAttribute(handler: AttributeHandler): void;
}

export interface Plugin {
  activate(context: PluginContext, options?: unknown): void;
}

export type Registrations = {
  readonly shapes: readonly ShapeProvider[];
  readonly commands: readonly CliCommand[];
  readonly decorators: readonly TreeDecorator[];
  readonly attributes: readonly AttributeHandler[];
};

/** Collects one plugin's contributions without mutating the live registries. */
export class StagedPluginContext implements PluginContext {
  private readonly shapes: ShapeProvider[] = [];
  private readonly commands: CliCommand[] = [];
  private readonly decorators: TreeDecorator[] = [];
  private readonly attributes: AttributeHandler[] = [];

  registerShape(provider: ShapeProvider): void { this.shapes.push(provider); }
  registerCommand(command: CliCommand): void { this.commands.push(command); }
  registerDecorator(decorator: TreeDecorator): void { this.decorators.push(decorator); }
  registerAttribute(handler: AttributeHandler): void { this.attributes.push(handler); }

  verify(manifest: PluginManifest): Registrations {
    const actual = {
      shapes: this.shapes.map(item => item.type),
      commands: this.commands.map(item => item.name),
      decorators: this.decorators.map(item => item.name),
      attributes: this.attributes.map(item => item.name)
    };
    for (const category of Object.keys(actual) as (keyof typeof actual)[]) {
      const names = actual[category];
      if (names.some(name => !name || names.indexOf(name) !== names.lastIndexOf(name))) {
        throw new Error(`duplicate registration: ${category}/${names.find(name => !name || names.indexOf(name) !== names.lastIndexOf(name))}`);
      }
    }
    const declared = {
      shapes: manifest.contributes?.shapes ?? [],
      commands: manifest.contributes?.commands ?? [],
      decorators: manifest.contributes?.decorators ?? [],
      attributes: manifest.contributes?.attributes ?? []
    };
    const same = (left: readonly string[], right: unknown): boolean => {
      if (!Array.isArray(right) || right.some(name => typeof name !== "string")) return false;
      if (left.length !== right.length) return false;
      const sortedLeft = [...left].sort();
      const sortedRight = [...right].sort();
      return sortedLeft.every((name, index) => name === sortedRight[index]);
    };
    if ((Object.keys(actual) as (keyof typeof actual)[]).some(category => !same(actual[category], declared[category]))) {
      throw new Error(`plugin manifest mismatch: ${manifest.name} (declared: ${JSON.stringify(declared)}, registered: ${JSON.stringify(actual)})`);
    }
    return { shapes: [...this.shapes], commands: [...this.commands],
      decorators: [...this.decorators], attributes: [...this.attributes] };
  }
}
