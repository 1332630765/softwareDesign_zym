import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { assemble } from "../cli/assemble.js";

test("code and config assembly produce byte-identical CLI output in a fixed directory", async () => {
  const config = fileURLToPath(new URL("../../plugins.config.json", import.meta.url));
  const folder = mkdtempSync(join(tmpdir(), "svg-parity-"));
  const previous = process.cwd();
  try {
    mkdirSync(join(folder, "docs"));
    writeFileSync(join(folder, ".hidden"), "");
    writeFileSync(join(folder, "a.txt"), "");
    process.chdir(folder);
    const code = await assemble();
    const configured = await assemble(config);
    assert.deepEqual(code.errors, []);
    assert.deepEqual(configured.errors, []);
    const session = ["dir", "init 100 80", "create rect r1 0 0 10 10", "create g flow",
      "create circle c1 20 20 5 in flow", "stats", "tree", "help"];
    const run = (assembly: typeof code) => session.map(line => assembly.dispatcher.dispatch(line)).join("\n");
    assert.equal(run(code), run(configured));
    const output = run(await assemble(config));
    assert.match(output, /\[DIR\]  docs/);
    assert.match(output, /rect: 1  circle: 1  \(total 2, containers 1\)/);
  } finally {
    process.chdir(previous);
    rmSync(folder, { recursive: true, force: true });
  }
});

test("empty config keeps the built-in Phase 1 commands but disables optional plugins", async () => {
  const folder = mkdtempSync(join(tmpdir(), "svg-empty-config-"));
  try {
    const config = join(folder, "plugins.config.json");
    writeFileSync(config, '{"plugins":[]}');
    const assembled = await assemble(config);
    assert.deepEqual(assembled.errors, []);
    assert.doesNotMatch(assembled.dispatcher.dispatch("help"), /^  (stats|dir)$/m);
    assert.throws(() => assembled.dispatcher.dispatch("stats"), /unknown command: stats/);
    assert.equal(assembled.dispatcher.dispatch("init"), "canvas 800x600 created");
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
