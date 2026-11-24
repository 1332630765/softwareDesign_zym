import test from "node:test";
import assert from "node:assert/strict";
import { StagedPluginContext } from "../plugins/PluginContract.js";
import { StatsCommand } from "../plugins/stats/StatsCommand.js";

test("staged registrations are checked as sets against all manifest categories", () => {
  const stage = new StagedPluginContext();
  stage.registerCommand(new StatsCommand());
  assert.equal(stage.verify({ name: "stats", contributes: { commands: ["stats"] } }).commands.length, 1);
  assert.throws(() => stage.verify({ name: "stats", contributes: { commands: ["other"] } }),
    /plugin manifest mismatch: stats/);
});

test("duplicate registration is rejected before anything reaches live registries", () => {
  const stage = new StagedPluginContext();
  stage.registerCommand(new StatsCommand());
  stage.registerCommand(new StatsCommand());
  assert.throws(() => stage.verify({ name: "bad", contributes: { commands: ["stats"] } }),
    /duplicate registration: commands\/stats/);
});
