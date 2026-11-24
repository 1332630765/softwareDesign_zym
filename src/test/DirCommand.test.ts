import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CommandRegistry } from "../cli/CliCommand.js";
import { CommandDispatcher } from "../cli/CommandDispatcher.js";
import { SvgEditor } from "../application/SvgEditor.js";
import { DirCommand } from "../plugins/dir/DirCommand.js";
import { NodeDirectoryReader } from "../plugins/dir/NodeDirectoryReader.js";
import { type DirectoryReader } from "../plugins/dir/DirectoryReader.js";

function cli(command: DirCommand): CommandDispatcher {
  const registry = new CommandRegistry();
  registry.register(command);
  return new CommandDispatcher(new SvgEditor(), undefined, registry);
}

test("dir sorts mixed, hidden and repeated entries through a reader double", () => {
  const reader: DirectoryReader = { read: () => [
    { name: "z.txt", kind: "file" }, { name: "beta", kind: "dir" },
    { name: ".env", kind: "file" }, { name: "alpha", kind: "dir" }
  ] };
  const command = cli(new DirCommand(reader, () => "/fixed"));
  const expected = "[DIR]  alpha\n[DIR]  beta\n[FILE]  .env\n[FILE]  z.txt";
  assert.equal(command.dispatch("dir"), expected);
  assert.equal(command.dispatch("dir"), expected);
  assert.match(command.dispatch("help"), /^  dir$/m);
  assert.throws(() => command.dispatch("dir extra"), /usage: dir/);
});

test("empty and failed reads leave the CLI usable and history unchanged", () => {
  let fail = false;
  const reader: DirectoryReader = { read: () => {
    if (fail) throw new Error("disk failed");
    return [];
  } };
  const command = cli(new DirCommand(reader, () => "/fixed"));
  assert.equal(command.dispatch("dir"), "(empty directory)");
  command.dispatch("init");
  command.dispatch("create rect r1 0 0 10 10");
  const before = command.dispatch("tree");
  fail = true;
  assert.equal(command.dispatch("dir"), "error: cannot read directory: /fixed");
  assert.equal(command.dispatch("tree"), before);
  assert.match(command.dispatch("undo"), /rect#r1 removed/);
});

test("Node adapter reads a real temporary directory without recursion", () => {
  const folder = mkdtempSync(join(tmpdir(), "svg-dir-"));
  try {
    mkdirSync(join(folder, "docs"));
    writeFileSync(join(folder, "b.svg"), "");
    writeFileSync(join(folder, ".hidden"), "");
    const command = cli(new DirCommand(new NodeDirectoryReader(), () => folder));
    assert.equal(command.dispatch("dir"), "[DIR]  docs\n[FILE]  .hidden\n[FILE]  b.svg");
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test("unloaded dir is unknown", () => {
  assert.throws(() => new CommandDispatcher(new SvgEditor()).dispatch("dir"), /unknown command: dir/);
});
