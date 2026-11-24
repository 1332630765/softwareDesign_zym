import { SvgEditor } from "../application/SvgEditor.js";

/** A CLI command plugin; parsing of quoted tokens is handled by the host. */
export interface CliCommand {
  readonly name: string;
  readonly help: string;
  execute(args: readonly string[], editor: SvgEditor): string;
}

export class CommandRegistry {
  private readonly commands = new Map<string, CliCommand>();
  private readonly reserved = new Set<string>();

  reserve(names: readonly string[]): void {
    for (const name of names) {
      if (this.commands.has(name)) throw new Error(`duplicate command: ${name}`);
    }
    names.forEach(name => this.reserved.add(name));
  }

  register(command: CliCommand): void {
    if (!/^[a-z][a-z0-9-]*$/.test(command.name)) throw new Error(`invalid command name: ${command.name}`);
    if (!command.help.trim()) throw new Error(`missing command help: ${command.name}`);
    if (this.commands.has(command.name) || this.reserved.has(command.name)) {
      throw new Error(`duplicate command: ${command.name}`);
    }
    this.commands.set(command.name, command);
  }

  find(name: string): CliCommand | undefined { return this.commands.get(name); }
  helpLines(): string[] { return Array.from(this.commands.values(), command => `  ${command.help}`); }
}
