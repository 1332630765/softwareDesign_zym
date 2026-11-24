export interface DirectoryEntry {
  readonly name: string;
  readonly kind: "dir" | "file";
}

/** Port used by the dir command; implementations decide how entries are obtained. */
export interface DirectoryReader {
  read(path: string): readonly DirectoryEntry[];
}
