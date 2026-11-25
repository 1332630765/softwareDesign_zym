import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { assemble } from "../dist/cli/assemble.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const transcript = join(root, "doc", "transcript");
const workspace = mkdtempSync(join(tmpdir(), "svg-final-baseline-"));
const baselineSource = join(workspace, "final");
const fixture = join(workspace, "fixture");

function run(dispatcher) {
  const output = [];
  for (const raw of readFileSync(join(transcript, "cli-1.txt"), "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    try {
      const result = dispatcher.dispatch(line);
      if (result) output.push(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      output.push(`error: ${message.replace(/\s*\r?\n\s*/g, " ")}`);
    }
  }
  return output.join("\n") + "\n";
}

function resetFixture() {
  process.chdir(workspace);
  rmSync(fixture, { recursive: true, force: true });
  mkdirSync(fixture);
  copyFileSync(join(transcript, "other.svg"), join(fixture, "other.svg"));
  process.chdir(fixture);
}

const originalDirectory = process.cwd();
try {
  mkdirSync(baselineSource);
  const archive = execFileSync("git", ["archive", "final"], { cwd: root, maxBuffer: 20 * 1024 * 1024 });
  execFileSync("tar", ["-xf", "-"], { cwd: baselineSource, input: archive });
  symlinkSync(join(root, "node_modules"), join(baselineSource, "node_modules"), "junction");
  execFileSync(process.execPath, [join(root, "node_modules", "typescript", "bin", "tsc"), "-p", "tsconfig.json"], {
    cwd: baselineSource,
    stdio: "pipe",
  });
  const [{ CommandDispatcher }, { SvgEditor }] = await Promise.all([
    import(pathToFileURL(join(baselineSource, "dist", "cli", "CommandDispatcher.js")).href),
    import(pathToFileURL(join(baselineSource, "dist", "application", "SvgEditor.js")).href),
  ]);

  resetFixture();
  const finalOutput = run(new CommandDispatcher(new SvgEditor()));
  resetFixture();
  const { dispatcher, errors } = await assemble(join(transcript, "no-plugins.config.json"));
  assert.deepEqual(errors, []);
  const currentOutput = run(dispatcher);
  assert.equal(currentOutput, finalOutput, "no-plugin output differs from final tag");
  assert.equal(currentOutput, readFileSync(join(transcript, "cli-1.baseline.expected.txt"), "utf8"));
  console.log("Phase 1 final tag and current no-plugin session: byte-identical output OK");
} finally {
  process.chdir(originalDirectory);
  rmSync(workspace, { recursive: true, force: true });
}
