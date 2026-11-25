import { readFileSync, writeFileSync, copyFileSync, mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { assemble } from "../dist/cli/assemble.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const transcript = name => join(root, "doc", "transcript", name);
const config = join(root, "plugins.config.json");
const noPlugins = transcript("no-plugins.config.json");
const update = process.argv.includes("--update");

async function run(name, configPath) {
  const folder = mkdtempSync(join(tmpdir(), "svg-transcript-"));
  const original = process.cwd();
  try {
    mkdirSync(join(folder, "docs"));
    mkdirSync(join(folder, "plugins"));
    writeFileSync(join(folder, ".hidden"), "");
    writeFileSync(join(folder, "package.json"), "{}\n");
    copyFileSync(transcript("other.svg"), join(folder, "other.svg"));
    process.chdir(folder);
    const { dispatcher, errors } = await assemble(configPath);
    assert.deepEqual(errors, []);
    const results = [];
    for (const raw of readFileSync(transcript(`${name}.txt`), "utf8").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      try {
        const result = dispatcher.dispatch(line);
        if (result) results.push(result);
      } catch (error) {
        results.push(`error: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return results.join("\n") + "\n";
  } finally {
    process.chdir(original);
    rmSync(folder, { recursive: true, force: true });
  }
}

for (const name of ["cli-1", "box", "commands", "diamond"]) {
  const coded = await run(name);
  const configured = await run(name, config);
  assert.equal(coded, configured, `${name}: code/config mismatch`);
  const expectedPath = transcript(`${name}.expected.txt`);
  if (update) writeFileSync(expectedPath, coded, "utf8");
  else assert.equal(coded, readFileSync(expectedPath, "utf8"), `${name}: expected output mismatch`);
  console.log(`${name}: code/config parity and expected output OK`);
}

const baseline = await run("cli-1", noPlugins);
const baselinePath = transcript("cli-1.baseline.expected.txt");
if (update) writeFileSync(baselinePath, baseline, "utf8");
else assert.equal(baseline, readFileSync(baselinePath, "utf8"), "Phase 1 baseline mismatch");
console.log("cli-1: no-plugin baseline OK");
