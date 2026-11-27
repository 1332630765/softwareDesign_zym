import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { assemble } from "../cli/assemble.js";
import { CommandDispatcher } from "../cli/CommandDispatcher.js";
import { createTestDispatcher, createTestEditor } from "./helpers/CliFixture.js";
import { ModifiedStar } from "../plugins/tree-star/ModifiedStar.js";
import { SvgDocument } from "../domain/SvgDocument.js";
import { Rect } from "../domain/Rect.js";

test("star tracks edit, save, re-edit, undo and redo against the saved content", async () => {
  const { dispatcher: cli, errors } = await assemble();
  assert.deepEqual(errors, []);
  const folder = mkdtempSync(join(tmpdir(), "svg-star-"));
  try {
    assert.equal(cli.dispatch("init"), "canvas 800x600 created");
    assert.equal(cli.dispatch("tree"), "svg (800x600)");
    cli.dispatch("create g flow");
    cli.dispatch("create rect r1 0 0 10 10 in flow");
    assert.match(cli.dispatch("tree"), /^svg \(800x600\) \*\n└── g#flow \*\n    └── rect#r1.* \*$/);
    const file = join(folder, "drawing.svg");
    cli.dispatch(`save "${file}"`);
    assert.doesNotMatch(cli.dispatch("tree"), /\*/);
    cli.dispatch("set r1 fill red");
    assert.match(cli.dispatch("tree"), /^svg \(800x600\) \*\n└── g#flow \*\n    └── rect#r1.* \*$/);
    cli.dispatch("undo");
    assert.doesNotMatch(cli.dispatch("tree"), /\*/);
    cli.dispatch("redo");
    assert.match(cli.dispatch("tree"), /rect#r1.* \*/);
    cli.dispatch(`read "${file}"`);
    assert.doesNotMatch(cli.dispatch("tree"), /\*/);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

test("box type and star coexist in the same line in code and config assembly", async () => {
  const config = fileURLToPath(new URL("../../plugins.config.json", import.meta.url));
  const code = await assemble();
  const configured = await assemble(config);
  assert.deepEqual(code.errors, []);
  assert.deepEqual(configured.errors, []);
  const folder = mkdtempSync(join(tmpdir(), "svg-star-box-"));
  const file = join(folder, "box.svg");
  const session = (cli: CommandDispatcher): string[] => {
    cli.dispatch("init");
    cli.dispatch('create box n1 1 2 50 30 "start"');
    cli.dispatch(`save "${file}"`);
    const before = cli.dispatch("tree");
    cli.dispatch("set n1 fill blue");
    return [before, cli.dispatch("tree")];
  };
  try {
    const a = session(code.dispatcher);
    assert.deepEqual(a, session(configured.dispatcher));
    assert.match(a[0], /g#n1 \(box\)/);
    assert.doesNotMatch(a[0], /\*/);
    assert.match(a[1], /g#n1 \(box\) \*[\s\S]*rect#n1-rect.*fill=blue \*/);
    assert.doesNotMatch(a[1], /text#n1-label.*\*/);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

test("standalone star instance owns its checkpoint without module-global state", () => {
  const first = new ModifiedStar();
  const second = new ModifiedStar();
  const document = new SvgDocument(10, 10);
  first.onCheckpoint(document);
  document.root.add(new Rect("r1", new Map([["x", "0"], ["y", "0"], ["width", "1"], ["height", "1"]])));
  assert.equal(first.decorate(document, document.root.children[0]), "*");
  assert.equal(first.decorate(document, undefined), "*");
  assert.equal(second.decorate(document, undefined), "");
});

test("without optional labels the Phase 1 tree output is unchanged", () => {
  const cli = createTestDispatcher(createTestEditor());
  cli.dispatch("init");
  cli.dispatch("create rect r1 0 0 10 10");
  assert.equal(cli.dispatch("tree"), "svg (800x600)\n└── rect#r1  x=0 y=0 w=10 h=10");
});
