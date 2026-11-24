import test from "node:test";
import assert from "node:assert/strict";
import { CommandRegistry, type CliCommand } from "../cli/CliCommand.js";
import { CommandDispatcher } from "../cli/CommandDispatcher.js";
import { SvgEditor } from "../application/SvgEditor.js";

test("optional command registers, dispatches and contributes help", () => {
  const registry = new CommandRegistry();
  const command: CliCommand = {
    name: "probe", help: "probe <value>",
    execute: args => { if (args.length !== 1) throw new Error("usage: probe <value>"); return `seen ${args[0]}`; }
  };
  registry.register(command);
  const cli = new CommandDispatcher(new SvgEditor(), undefined, registry);
  assert.equal(cli.dispatch('probe "two words"'), "seen two words");
  assert.match(cli.dispatch("help"), /  probe <value>$/m);
  assert.throws(() => cli.dispatch("probe"), /usage: probe <value>/);
  assert.throws(() => registry.register(command), /duplicate command/);
});

test("without optional commands the Phase 1 help and unknown behavior remain", () => {
  const cli = new CommandDispatcher(new SvgEditor());
  assert.doesNotMatch(cli.dispatch("help"), /probe/);
  assert.throws(() => cli.dispatch("probe"), /unknown command: probe/);
});

test("a plugin cannot shadow an existing built-in command before or after host setup", () => {
  const builtinName: CliCommand = { name: "save", help: "save override", execute: () => "wrong" };
  const before = new CommandRegistry();
  before.register(builtinName);
  assert.throws(() => new CommandDispatcher(new SvgEditor(), undefined, before), /duplicate command: save/);

  const after = new CommandRegistry();
  const cli = new CommandDispatcher(new SvgEditor(), undefined, after);
  assert.throws(() => after.register(builtinName), /duplicate command: save/);
  assert.match(cli.dispatch("help"), /save \[file.svg\]/);
});
