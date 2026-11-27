import test from "node:test";
import assert from "node:assert/strict";
import { CommandRegistry } from "../cli/CliCommand.js";
import { createTestDispatcher, createTestEditor } from "./helpers/CliFixture.js";
import { StatsCommand } from "../plugins/stats/StatsCommand.js";

test("stats follows depth-first first-seen leaf order and counts containers", () => {
  const registry = new CommandRegistry();
  registry.register(new StatsCommand());
  const cli = createTestDispatcher(createTestEditor(), undefined, registry);
  cli.dispatch("init");
  assert.equal(cli.dispatch("stats"), "(total 0, containers 0)");
  cli.dispatch("create g flow");
  cli.dispatch("create rect r1 0 0 10 10 in flow");
  cli.dispatch('create text t1 1 2 "hi" in flow');
  cli.dispatch("create g nested in flow");
  cli.dispatch("create circle c1 1 2 3 in nested");
  cli.dispatch("create rect r2 0 0 10 10");
  assert.equal(cli.dispatch("stats"), "rect: 2  text: 1  circle: 1  (total 4, containers 2)");
  assert.match(cli.dispatch("help"), /^  stats$/m);
  assert.throws(() => cli.dispatch("stats extra"), /usage: stats/);
  assert.match(cli.dispatch("undo"), /rect#r2/);
  assert.equal(cli.dispatch("stats"), "rect: 1  text: 1  circle: 1  (total 3, containers 2)");
});

test("disabling stats preserves unknown-command behavior", () => {
  const cli = createTestDispatcher(createTestEditor());
  assert.throws(() => cli.dispatch("stats"), /unknown command: stats/);
});
