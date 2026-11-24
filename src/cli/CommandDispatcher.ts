import { SvgEditor } from "../application/SvgEditor.js";
import { Tokenizer } from "./Tokenizer.js";
import { CommandRegistry } from "./CliCommand.js";
import { registerBuiltinCommands } from "./BuiltinCommands.js";

/** Host-side tokenizer and lookup; command behavior lives in registered objects. */
export class CommandDispatcher {
  constructor(private readonly editor: SvgEditor, private readonly tokenizer = new Tokenizer(),
    private readonly commands = new CommandRegistry()) {
    registerBuiltinCommands(this.commands);
  }

  dispatch(line: string): string {
    const input = line.trim();
    if (!input || input.startsWith("#")) return "";
    const [name, ...args] = this.tokenizer.tokenize(input);
    const command = this.commands.find(name);
    if (!command) throw new Error(`unknown command: ${name}`);
    return command.execute(args, this.editor);
  }
}
