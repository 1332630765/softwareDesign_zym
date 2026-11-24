import { cwd } from "node:process";
import { type CliCommand } from "../../cli/CliCommand.js";
import { type DirectoryEntry, type DirectoryReader } from "./DirectoryReader.js";

export class DirCommand implements CliCommand {
  readonly name = "dir";
  readonly help = "dir";

  constructor(private readonly reader: DirectoryReader, private readonly workingDirectory = cwd) {}

  execute(args: readonly string[]): string {
    if (args.length !== 0) throw new Error("usage: dir");
    const path = this.workingDirectory();
    let entries: readonly DirectoryEntry[];
    try {
      entries = this.reader.read(path);
    } catch {
      return `error: cannot read directory: ${path}`;
    }
    if (entries.length === 0) return "(empty directory)";
    return [...entries].sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "dir" ? -1 : 1;
      return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
    }).map(entry => `${entry.kind === "dir" ? "[DIR]" : "[FILE]"}  ${entry.name}`).join("\n");
  }
}
