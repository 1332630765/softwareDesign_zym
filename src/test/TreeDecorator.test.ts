import test from "node:test";
import assert from "node:assert/strict";
import { SvgDocument } from "../domain/SvgDocument.js";
import { TreeDecoratorRegistry, type TreeDecorator } from "../domain/TreeDecorator.js";
import { TreeRenderer } from "../view/TreeRenderer.js";

test("tree decorators append in registration order and preserve baseline when absent", () => {
  const document = new SvgDocument(100, 80);
  const baseline = new TreeRenderer().render(document);
  assert.equal(baseline, "svg (100x80)");
  const registry = new TreeDecoratorRegistry();
  const first: TreeDecorator = { name: "one", decorate: () => "*" };
  const second: TreeDecorator = { name: "two", decorate: () => "(test)" };
  registry.register(first);
  registry.register(second);
  assert.equal(new TreeRenderer(registry).render(document), "svg (100x80) * (test)");
  assert.throws(() => registry.register(first), /duplicate tree decorator/);
  assert.equal(new TreeRenderer().render(document), baseline);
});
