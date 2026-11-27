import test from "node:test";
import assert from "node:assert/strict";
import { AttributeHandlerRegistry, type AttributeHandler } from "../domain/AttributeHandler.js";
import { createTestDispatcher, createTestEditor } from "./helpers/CliFixture.js";

test("registered attribute behavior is one undo unit and absent handlers preserve defaults", () => {
  const registry = new AttributeHandlerRegistry();
  const handler: AttributeHandler = {
    name: "special-fill",
    handles: (shape, attribute) => shape.type === "rect" && attribute === "fill",
    apply: (_document, shape, _attribute, value) => shape.set("fill", `custom-${value}`),
    describeApplied: shape => `${shape.type}#${shape.id} custom fill applied`,
    describeUndone: shape => `${shape.type}#${shape.id} custom fill restored`
  };
  registry.register(handler);
  assert.throws(() => registry.register(handler), /duplicate attribute handler/);
  const cli = createTestDispatcher(createTestEditor(undefined, undefined, undefined, undefined, undefined, registry));
  cli.dispatch("init");
  cli.dispatch("create rect r1 0 0 10 10");
  assert.equal(cli.dispatch("set r1 fill red"), "rect#r1 custom fill applied");
  assert.match(cli.dispatch("show r1"), /custom-red/);
  assert.equal(cli.dispatch("undo"), "rect#r1 custom fill restored");
  assert.doesNotMatch(cli.dispatch("show r1"), /custom-red/);
  cli.dispatch("redo");
  assert.match(cli.dispatch("show r1"), /custom-red/);
  const baseline = createTestDispatcher(createTestEditor());
  baseline.dispatch("init");
  baseline.dispatch("create rect r1 0 0 10 10");
  baseline.dispatch("set r1 fill red");
  assert.match(baseline.dispatch("show r1"), /fill=red/);
});

test("conflicting handlers leave document and history unchanged", () => {
  const registry = new AttributeHandlerRegistry();
  registry.register({ name: "first", handles: () => true, apply: () => {} });
  registry.register({ name: "second", handles: () => true, apply: () => {} });
  const cli = createTestDispatcher(createTestEditor(undefined, undefined, undefined, undefined, undefined, registry));
  cli.dispatch("init");
  cli.dispatch("create rect r1 0 0 10 10");
  const before = cli.dispatch("tree");
  assert.throws(() => cli.dispatch("set r1 fill red"), /ambiguous attribute handler/);
  assert.equal(cli.dispatch("tree"), before);
});

test("a handler that throws after mutation rolls back and does not fall back", () => {
  const registry = new AttributeHandlerRegistry();
  registry.register({
    name: "failing-fill",
    handles: (shape, attribute) => shape.type === "rect" && attribute === "fill",
    apply: (_document, shape) => { shape.set("fill", "partial"); throw new Error("plugin failed"); }
  });
  const cli = createTestDispatcher(createTestEditor(undefined, undefined, undefined, undefined, undefined, registry));
  cli.dispatch("init");
  cli.dispatch("create rect r1 0 0 10 10");
  cli.dispatch("set r1 stroke blue");
  cli.dispatch("undo");
  const before = cli.dispatch("show r1");
  assert.throws(() => cli.dispatch("set r1 fill red"), /plugin failed/);
  assert.equal(cli.dispatch("show r1"), before);
  assert.match(cli.dispatch("redo"), /stroke/);
  assert.match(cli.dispatch("show r1"), /stroke=blue/);
  assert.match(cli.dispatch("undo"), /stroke/);
});
