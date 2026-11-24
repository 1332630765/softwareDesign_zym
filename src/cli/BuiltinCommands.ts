import { SvgEditor } from "../application/SvgEditor.js";
import { CommandRegistry, type CliCommand } from "./CliCommand.js";

type Action = (args: readonly string[], editor: SvgEditor) => string;

function arity(args: readonly string[], min: number, max: number, syntax: string): void {
  if (args.length < min || args.length > max) throw new Error(`usage: ${syntax}`);
}

function number(value: string | undefined, fallback?: number): number {
  if (value === undefined && fallback !== undefined) return fallback;
  const result = Number(value);
  if (value === undefined || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value.trim())
    || !Number.isFinite(result)) throw new Error(`invalid number: ${value}`);
  return result;
}

const baselineHelp = [
  "Commands:",
  "  init [w] [h] | read <file.svg> | save [file.svg] | canvas [w] [h]",
  "  create rect <id> <x> <y> <w> <h> [fill] [in <gid>]",
  "  create circle <id> <cx> <cy> <r> [fill] [in <gid>]",
  "  create ellipse <id> <cx> <cy> <rx> <ry> [fill] [in <gid>]",
  "  create line <id> <x1> <y1> <x2> <y2> [stroke] [in <gid>]",
  "  create text <id> <x> <y> \"content\" [in <gid>]",
  "  create g <id> [in <gid>] | delete <id>",
  "  move <id> <dx> <dy> | scale <id> <factor> | set <id> <attr> <value>",
  "  group <gid> <id...> | ungroup <gid> | addto <gid> <id>",
  "  front <id> | back <id> | tree [id] | show <id> | undo | redo | help"
];

/** Built-ins use exactly the same registration and lookup path as optional plugins. */
export function registerBuiltinCommands(registry: CommandRegistry): void {
  const add = (name: string, syntax: string, min: number, max: number, action: Action): void => {
    const command: CliCommand = {
      name, help: syntax,
      execute: (args, editor) => { arity(args, min, max, syntax); return action(args, editor); }
    };
    registry.register(command, false);
  };
  add("init", "init [w] [h]", 0, 2, (a, e) => e.init(number(a[0], 800), number(a[1], 600)));
  add("read", "read <file.svg>", 1, 1, (a, e) => e.read(a[0]));
  add("save", "save [file.svg]", 0, 1, (a, e) => e.save(a[0]));
  add("canvas", "canvas [w] [h]", 0, 2, (a, e) => {
    if (a.length === 1) throw new Error("usage: canvas [w] [h]");
    return a.length === 0 ? e.canvas() : e.canvas(number(a[0]), number(a[1]));
  });
  add("create", "create <type> <id> [params] [in <containerId>]", 2, Number.MAX_SAFE_INTEGER, (a, e) => {
    let args = [...a];
    let containerId: string | undefined;
    if (args.length >= 4 && args[args.length - 2] === "in") {
      containerId = args[args.length - 1];
      args = args.slice(0, -2);
    }
    return e.create(args[0], args[1], args.slice(2), containerId);
  });
  add("delete", "delete <id>", 1, 1, (a, e) => e.delete(a[0]));
  add("move", "move <id> <dx> <dy>", 3, 3, (a, e) => e.move(a[0], number(a[1]), number(a[2])));
  add("scale", "scale <id> <factor>", 2, 2, (a, e) => e.scale(a[0], number(a[1])));
  add("set", "set <id> <attr> <value>", 3, 3, (a, e) => e.set(a[0], a[1], a[2]));
  add("group", "group <newGid> <id1> <id2> ...", 2, Number.MAX_SAFE_INTEGER,
    (a, e) => e.group(a[0], a.slice(1)));
  add("ungroup", "ungroup <gid>", 1, 1, (a, e) => e.ungroup(a[0]));
  add("addto", "addto <gid> <id>", 2, 2, (a, e) => e.addTo(a[0], a[1]));
  add("front", "front <id>", 1, 1, (a, e) => e.reorder(a[0], true));
  add("back", "back <id>", 1, 1, (a, e) => e.reorder(a[0], false));
  add("tree", "tree [id]", 0, 1, (a, e) => e.tree(a[0]));
  add("show", "show <id>", 1, 1, (a, e) => e.show(a[0]));
  add("undo", "undo", 0, 0, (_a, e) => e.undo());
  add("redo", "redo", 0, 0, (_a, e) => e.redo());
  add("help", "help", 0, 0, () => baselineHelp.concat(registry.helpLines()).join("\n"));
}
