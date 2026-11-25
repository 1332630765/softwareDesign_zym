import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SvgEditor } from "../application/SvgEditor.js";
import { CommandDispatcher } from "../cli/CommandDispatcher.js";
import { TreeDecoratorRegistry, type TreeDecorator } from "../domain/TreeDecorator.js";

test("tree decorators receive detached init, save and read checkpoints only", () => {
  const events: string[] = [];
  const registry = new TreeDecoratorRegistry();
  const observer: TreeDecorator = {
    name: "observer", decorate: () => "",
    onCheckpoint: (document, reason) => {
      events.push(`${reason}:${document.count()}`);
      if (document.root.children.length) document.root.remove(document.root.children[0]);
    }
  };
  registry.register(observer);
  const cli = new CommandDispatcher(new SvgEditor(undefined, undefined, undefined, undefined, registry));
  const folder = mkdtempSync(join(tmpdir(), "svg-tree-checkpoint-"));
  try {
    cli.dispatch("init");
    cli.dispatch("create rect r1 0 0 10 10");
    assert.deepEqual(events, ["init:0"]);
    const file = join(folder, "example.svg");
    cli.dispatch(`save "${file}"`);
    assert.deepEqual(events, ["init:0", "save:1"]);
    assert.match(cli.dispatch("tree"), /rect#r1/);
    cli.dispatch(`read "${file}"`);
    assert.deepEqual(events, ["init:0", "save:1", "read:1"]);
    assert.match(cli.dispatch("tree"), /rect#r1/);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
