import { SvgEditor } from "../../application/SvgEditor.js";
import { CommandRegistry } from "../../cli/CliCommand.js";
import { CommandDispatcher } from "../../cli/CommandDispatcher.js";
import { registerBuiltinCommands } from "../../cli/BuiltinCommands.js";
import { Tokenizer } from "../../cli/Tokenizer.js";
import { ShapeFactory } from "../../domain/ShapeFactory.js";
import { registerBuiltinShapes } from "../../cli/BuiltinShapes.js";

export function createTestShapeFactory(): ShapeFactory {
  const factory = new ShapeFactory();
  registerBuiltinShapes(factory);
  return factory;
}

export function createTestEditor(...args: ConstructorParameters<typeof SvgEditor>): SvgEditor {
  const [factory, files, parser, serializer, decorators, attributes] = args;
  return new SvgEditor(factory ?? createTestShapeFactory(), files, parser, serializer, decorators, attributes);
}

/** Test assembly with the same built-in registration step as the production composition root. */
export function createTestDispatcher(editor: SvgEditor, tokenizer = new Tokenizer(),
  commands = new CommandRegistry()): CommandDispatcher {
  registerBuiltinCommands(commands);
  return new CommandDispatcher(editor, commands, tokenizer);
}
