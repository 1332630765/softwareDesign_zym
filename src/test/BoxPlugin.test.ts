import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { assemble } from "../cli/assemble.js";
import { CommandDispatcher } from "../cli/CommandDispatcher.js";
import { createTestDispatcher, createTestEditor, createTestShapeFactory } from "./helpers/CliFixture.js";
import { CommandRegistry } from "../cli/CliCommand.js";
import { TreeDecoratorRegistry } from "../domain/TreeDecorator.js";
import { AttributeHandlerRegistry } from "../domain/AttributeHandler.js";
import { PluginHost } from "../plugins/PluginHost.js";
import boxPlugin from "../plugins/box/plugin.js";

test("box reproduces the Phase 1 composite session in both assembly modes", async () => {
  const config = fileURLToPath(new URL("../../plugins.config.json", import.meta.url));
  const code = await assemble();
  const configured = await assemble(config);
  assert.deepEqual(code.errors, []);
  assert.deepEqual(configured.errors, []);
  const session = [
    "init 800 600", 'create box n1 120 100 160 60 "开始"',
    'create box n2 520 100 160 60 "处理数据"',
    "create line arrow1 280 130 520 130 black",
    "group flowchart n1 n2 arrow1", "move n2 0 100", "undo",
    "set n2 fill #f5a623", 'set n2 label "处理数据 v2"', "undo", "tree", "stats"
  ];
  const run = (cli: CommandDispatcher) => session.map(line => cli.dispatch(line));
  const actual = run(code.dispatcher);
  assert.deepEqual(actual, run(configured.dispatcher));
  assert.equal(actual[1], "box#n1 created (g#n1 + rect#n1-rect + text#n1-label)");
  assert.equal(actual[5], "box#n2 moved by (0,100)");
  assert.equal(actual[7], "box#n2 fill propagated to n2-rect");
  assert.equal(actual[8], 'box#n2 label updated: "处理数据 v2"');
  assert.equal(actual[9], 'box#n2 label restored: "处理数据"');
  assert.match(actual[10], /g#n2 \(box\)[\s\S]*rect#n2-rect.*fill=#f5a623[\s\S]*text#n2-label.*"处理数据"/);
  assert.match(actual[10], /text#n1-label  \(200,130\) "开始"/);
  assert.match(actual[10], /text#n2-label  \(600,130\) "处理数据"/);
  assert.equal(actual[11], "rect: 2  text: 2  line: 1  (total 5, containers 3)");
  assert.throws(() => code.dispatcher.dispatch("ungroup n1"), /cannot ungroup composite shape: n1/);
});

test("box protects required parts, supports nesting and undo, and checks child id collisions", async () => {
  const { dispatcher: cli } = await assemble();
  cli.dispatch("init");
  cli.dispatch('create box n1 10 20 100 50 "one"');
  assert.match(cli.dispatch("tree"), /text#n1-label  \(60,45\) "one"/);
  const before = cli.dispatch("tree");
  assert.throws(() => cli.dispatch("delete n1-rect"), /cannot remove required box part/);
  assert.equal(cli.dispatch("tree"), before);
  cli.dispatch("create g outside");
  assert.throws(() => cli.dispatch("addto outside n1-label"), /cannot remove required box part/);
  assert.match(cli.dispatch("tree"), /text#n1-label/);
  cli.dispatch('create box inner 20 30 50 40 "two" in n1');
  assert.match(cli.dispatch("tree"), /g#inner \(box\)/);
  cli.dispatch("undo");
  assert.doesNotMatch(cli.dispatch("tree"), /g#inner/);
  cli.dispatch("scale n1 2");
  assert.match(cli.dispatch("tree"), /rect#n1-rect  x=20 y=40 w=200 h=100/);
  assert.match(cli.dispatch("tree"), /text#n1-label  \(120,90\) "one"/);
  cli.dispatch("undo");
  assert.match(cli.dispatch("tree"), /rect#n1-rect  x=10 y=20 w=100 h=50/);
  cli.dispatch("delete n1");
  assert.doesNotMatch(cli.dispatch("tree"), /g#n1/);
  cli.dispatch("undo");
  assert.match(cli.dispatch("tree"), /g#n1 \(box\)/);
  cli.dispatch("create rect clash-rect 0 0 1 1");
  const stable = cli.dispatch("tree");
  assert.throws(() => cli.dispatch('create box clash 0 0 10 10 "x"'), /id already exists: clash-rect/);
  assert.equal(cli.dispatch("tree"), stable);
});

test("box round-trip, missing-plugin degradation and malformed-read rollback", async () => {
  const folder = mkdtempSync(join(tmpdir(), "svg-box-"));
  try {
    const file = join(folder, "box.svg");
    const malformed = join(folder, "bad.svg");
    const { dispatcher: cli } = await assemble();
    cli.dispatch("init");
    cli.dispatch('create box n1 12 34 90 40 "标题"');
    cli.dispatch(`save "${file}"`);
    assert.match(readFileSync(file, "utf8"), /<g id="n1" data-kind="box">/);
    assert.match(readFileSync(file, "utf8"), /<text id="n1-label" x="57" y="54" text-anchor="middle" dominant-baseline="middle">标题<\/text>/);
    cli.dispatch(`read "${file}"`);
    assert.match(cli.dispatch("tree"), /g#n1 \(box\)/);
    assert.match(cli.dispatch("tree"), /text#n1-label  \(57,54\) "标题"/);
    const plain = createTestDispatcher(createTestEditor());
    plain.dispatch(`read "${file}"`);
    assert.match(plain.dispatch("tree"), /g#n1\n[\s\S]*rect#n1-rect/);
    assert.doesNotMatch(plain.dispatch("tree"), /\(box\)/);
    const before = cli.dispatch("tree");
    writeFileSync(malformed, '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><g id="broken" data-kind="box"><rect id="broken-rect"/></g></svg>');
    assert.throws(() => cli.dispatch(`read "${malformed}"`), /invalid box: broken/);
    assert.equal(cli.dispatch("tree"), before);
    writeFileSync(malformed, '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><g id="bad" data-kind="box"><circle id="bad-rect"/><text id="bad-label">x</text></g></svg>');
    assert.throws(() => cli.dispatch(`read "${malformed}"`), /invalid box: bad/);
    assert.equal(cli.dispatch("tree"), before);
    writeFileSync(malformed, '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><g id="bad" data-kind="box"><rect id="bad-rect"/><text id="bad-label">x</text><rect id="bad-rect"/></g></svg>');
    assert.throws(() => cli.dispatch(`read "${malformed}"`), /id already exists: bad-rect/);
    assert.equal(cli.dispatch("tree"), before);
    assert.throws(() => cli.dispatch("undo"), /undo not allowed after io command/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test("box plugin activates alone against the four public registries", () => {
  const shapes = createTestShapeFactory();
  const commands = new CommandRegistry();
  const decorators = new TreeDecoratorRegistry();
  const attributes = new AttributeHandlerRegistry();
  const host = new PluginHost(shapes, commands, decorators, attributes);
  host.activate({ name: "box", contributes: {
    shapes: ["box"], attributes: ["box-attributes"], decorators: ["box-type-label"]
  } }, boxPlugin);
  const cli = createTestDispatcher(createTestEditor(shapes, undefined, undefined, undefined, decorators, attributes),
    undefined, commands);
  cli.dispatch("init");
  assert.match(cli.dispatch('create box single 1 2 30 20 "hello"'), /box#single created/);
  assert.match(cli.dispatch("tree"), /g#single \(box\)/);
});
