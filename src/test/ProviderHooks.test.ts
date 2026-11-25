import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ShapeFactory } from "../domain/ShapeFactory.js";
import { Shape } from "../domain/Shape.js";
import { Group } from "../domain/Group.js";
import { BadgeProvider } from "./fixtures/BadgeProvider.js";
import { CommandDispatcher } from "../cli/CommandDispatcher.js";
import { SvgEditor } from "../application/SvgEditor.js";

class ValidatedBadgeProvider extends BadgeProvider {
  describeCreated(shape: Shape, parentId?: string): string {
    return `badge#${shape.id} ready${parentId ? ` in ${parentId}` : ""}`;
  }

  validateRestoredTree(shape: Shape): void {
    if (!(shape instanceof Group) || shape.children.length !== 1
      || shape.children[0].id !== `${shape.id}-rect` || shape.children[0].type !== "rect") {
      throw new Error(`invalid badge: ${shape.id}`);
    }
  }
}

test("provider hooks customize creation and reject malformed restored subtrees atomically", () => {
  const factory = new ShapeFactory();
  factory.register(new ValidatedBadgeProvider());
  const cli = new CommandDispatcher(new SvgEditor(factory));
  cli.dispatch("init");
  assert.equal(cli.dispatch("create badge b1"), "badge#b1 ready");
  assert.equal(cli.dispatch("move b1 1 2"), "badge#b1 moved by (1,2)");
  assert.equal(cli.dispatch("undo"), "badge#b1 moved back by (-1,-2)");
  const before = cli.dispatch("tree");
  const folder = mkdtempSync(join(tmpdir(), "svg-provider-hook-"));
  try {
    const file = join(folder, "malformed.svg");
    writeFileSync(file, '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><g id="bad" data-kind="badge"/></svg>');
    assert.throws(() => cli.dispatch(`read "${file}"`), /invalid badge: bad/);
    assert.equal(cli.dispatch("tree"), before);
    assert.match(cli.dispatch("undo"), /badge#b1 removed/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
