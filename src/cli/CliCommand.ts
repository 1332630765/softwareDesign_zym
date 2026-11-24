import { SvgEditor } from "../application/SvgEditor.js";

/** A CLI command plugin; parsing of quoted tokens is handled by the host. */
export interface CliCommand {
  readonly name: string;
  readonly help: string;
  execute(args: readonly string[], editor: SvgEditor): string;
}

export class CommandRegistry {
  private readonly commands = new Map<string, CliCommand>();
  private readonly visibleHelp = new Set<string>();

  register(command: CliCommand, showInHelp = true): void {
    if (!/^[a-z][a-z0-9-]*$/.test(command.name)) throw new Error(`invalid command name: ${command.name}`);
    if (!command.help.trim()) throw new Error(`missing command help: ${command.name}`);
    if (this.commands.has(command.name)) {
      throw new Error(`duplicate command: ${command.name}`);
    }
    this.commands.set(command.name, command);
    if (showInHelp) this.visibleHelp.add(command.name);
  }

  unregister(name: string): void {
    this.commands.delete(name);
    this.visibleHelp.delete(name);
  }

  find(name: string): CliCommand | undefined { return this.commands.get(name); }
  helpLines(): string[] { return Array.from(this.commands.values())
    .filter(command => this.visibleHelp.has(command.name)).map(command => `  ${command.help}`); }
}
