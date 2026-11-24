import { readdirSync } from "node:fs";
import { type DirectoryEntry, type DirectoryReader } from "./DirectoryReader.js";

/** Adapter from Node's Dirent API to the command's directory port. */
export class NodeDirectoryReader implements DirectoryReader {
  read(path: string): readonly DirectoryEntry[] {
    return readdirSync(path, { withFileTypes: true }).map(entry => ({
      name: entry.name,
      kind: entry.isDirectory() ? "dir" : "file"
    }));
  }
}
