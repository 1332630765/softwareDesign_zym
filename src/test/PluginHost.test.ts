import { createTestShapeFactory } from "./helpers/CliFixture.js";
import test from "node:test";
import assert from "node:assert/strict";
import { CommandRegistry } from "../cli/CliCommand.js";
import { TreeDecoratorRegistry } from "../domain/TreeDecorator.js";
import { AttributeHandlerRegistry } from "../domain/AttributeHandler.js";
import { PluginHost } from "../plugins/PluginHost.js";
import { type Plugin } from "../plugins/PluginContract.js";
import { BadgeProvider } from "./fixtures/BadgeProvider.js";
import { StatsCommand } from "../plugins/stats/StatsCommand.js";
import { SvgDocument } from "../domain/SvgDocument.js";

function setup() {
  const shapes = createTestShapeFactory();
  const commands = new CommandRegistry();
  const decorators = new TreeDecoratorRegistry();
  const attributes = new AttributeHandlerRegistry();
  return { shapes, commands, decorators, attributes,
    host: new PluginHost(shapes, commands, decorators, attributes) };
}

test("activation and manifest checks do not publish partial registrations", () => {
  const { host, shapes, commands } = setup();
  const broken: Plugin = { activate(ctx) {
    ctx.registerShape(new BadgeProvider());
    throw new Error("boom");
  } };
  assert.throws(() => host.activate({ name: "broken" }, broken), /plugin failed to activate: broken \(boom\)/);
  assert.equal(shapes.supports("badge"), false);
  const mismatch: Plugin = { activate(ctx) { ctx.registerCommand(new StatsCommand()); } };
  assert.throws(() => host.activate({ name: "mismatch" }, mismatch), /plugin manifest mismatch: mismatch/);
  assert.equal(commands.find("stats"), undefined);
});

test("later registration conflict rolls back earlier categories and preserves existing plugins", () => {
  const { host, shapes, commands, decorators } = setup();
  decorators.register({ name: "taken", decorate: () => "!" });
  const plugin: Plugin = { activate(ctx) {
    ctx.registerShape(new BadgeProvider());
    ctx.registerCommand(new StatsCommand());
    ctx.registerDecorator({ name: "taken", decorate: () => "?" });
  } };
  assert.throws(() => host.activate({ name: "conflict", contributes: {
    shapes: ["badge"], commands: ["stats"], decorators: ["taken"]
  } }, plugin), /duplicate registration: decorators\/taken/);
  assert.equal(shapes.supports("badge"), false);
  assert.equal(commands.find("stats"), undefined);
  assert.equal(decorators.suffix(new SvgDocument(10, 10)), "!");
});

test("successful activation publishes all contributions and forwards options", () => {
  const { host, shapes, commands } = setup();
  const plugin: Plugin = { activate(ctx, options) {
    assert.deepEqual(options, { mode: "test" });
    ctx.registerShape(new BadgeProvider());
    ctx.registerCommand(new StatsCommand());
  } };
  host.activate({ name: "good", contributes: { shapes: ["badge"], commands: ["stats"] } },
    plugin, { mode: "test" });
  assert.equal(shapes.supports("badge"), true);
  assert.ok(commands.find("stats"));
});
