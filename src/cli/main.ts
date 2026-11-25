import { createInterface } from "node:readline";
import { stdin, stdout } from "node:process";
import { argv } from "node:process";
import { assemble } from "./assemble.js";

const configPath = argv[2] === "--config" ? (argv[3] ?? "") : undefined;
const { dispatcher, errors } = await assemble(configPath);
errors.forEach(error => console.log(error));
const input = createInterface({ input: stdin, output: stdout, prompt: "svg> " });
let closed = false;
input.on("close", () => { closed = true; });

console.log("svg-editor 0.1 — type 'help' for commands");
input.prompt();
input.on("line", line => {
  try {
    const result = dispatcher.dispatch(line);
    if (result) console.log(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log(`error: ${message.replace(/\s*\r?\n\s*/g, " ")}`);
  }
  if (!closed) input.prompt();
});
