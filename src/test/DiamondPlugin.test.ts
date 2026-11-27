import { createTestShapeFactory } from "./helpers/CliFixture.js";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { assemble } from "../cli/assemble.js";
import { CommandRegistry } from "../cli/CliCommand.js";
import { TreeDecoratorRegistry } from "../domain/TreeDecorator.js";
import { AttributeHandlerRegistry } from "../domain/AttributeHandler.js";
import { PluginHost } from "../plugins/PluginHost.js";
import { type PluginManifest } from "../plugins/PluginContract.js";
import diamond from "../plugins/diamond/plugin.js";

test("diamond activates independently and preserves geometry through editing and SVG", async () => {
  const factory = createTestShapeFactory();
  const manifest = JSON.parse(readFileSync(new URL("../../plugins/diamond/package.json", import.meta.url), "utf8")) as PluginManifest;
  new PluginHost(factory, new CommandRegistry(), new TreeDecoratorRegistry(), new AttributeHandlerRegistry())
    .activate(manifest, diamond);
  const shape = factory.create("diamond", "d1", ["10", "20", "80", "40", "gold"]);
  assert.equal(shape.get("points"), "50,20 90,40 50,60 10,40");
  shape.move(5, -10);
  assert.equal(shape.get("points"), "55,10 95,30 55,50 15,30");
  shape.scale(2);
  assert.equal(shape.get("points"), "110,20 190,60 110,100 30,60");
  assert.equal(shape.clone().get("fill"), "gold");
  assert.throws(() => factory.create("diamond", "bad", ["0", "0", "-1", "5"]), /invalid number/);

  const folder = mkdtempSync(join(tmpdir(), "svg-diamond-"));
  try {
    const file = join(folder, "diamond.svg");
    const code = await assemble();
    assert.deepEqual(code.errors, []);
    code.dispatcher.dispatch("init 200 100");
    code.dispatcher.dispatch("create diamond d1 10 20 80 40 gold");
    code.dispatcher.dispatch(`save ${file}`);
    assert.match(readFileSync(file, "utf8"), /<polygon id="d1" points="50,20 90,40 50,60 10,40" fill="gold"\/>/);
    const restored = await assemble();
    restored.dispatcher.dispatch(`read ${file}`);
    assert.match(restored.dispatcher.dispatch("tree"), /polygon#d1 \(diamond\).*points=50,20 90,40 50,60 10,40/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test("config assembly loads the same diamond plugin and yields identical output", async () => {
  const config = fileURLToPath(new URL("../../plugins.config.json", import.meta.url));
  const coded = await assemble();
  const configured = await assemble(config);
  assert.deepEqual(coded.errors, []);
  assert.deepEqual(configured.errors, []);
  const session = ["init 200 100", "create diamond d1 10 20 80 40 gold", "tree", "move d1 5 -10", "undo", "redo", "stats"];
  const run = (cli: typeof coded.dispatcher) => session.map(line => cli.dispatch(line)).join("\n");
  const output = run(coded.dispatcher);
  assert.equal(output, run(configured.dispatcher));
  assert.match(output, /polygon#d1 \(diamond\)/);
  assert.match(output, /diamond#d1 moved by \(5,-10\)/);
  assert.match(output, /diamond#d1 moved back by \(-5,10\)/);
});
