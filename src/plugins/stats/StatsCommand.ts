import { type CliCommand } from "../../cli/CliCommand.js";
import { SvgEditor } from "../../application/SvgEditor.js";
import { Group } from "../../domain/Group.js";
import { Shape } from "../../domain/Shape.js";

export class StatsCommand implements CliCommand {
  readonly name = "stats";
  readonly help = "stats";

  execute(args: readonly string[], editor: SvgEditor): string {
    if (args.length !== 0) throw new Error("usage: stats");
    const counts = new Map<string, number>();
    let containers = 0;
    let total = 0;
    const visit = (shape: Shape): void => {
      if (shape instanceof Group) {
        containers++;
        shape.children.forEach(visit);
      } else {
        counts.set(shape.type, (counts.get(shape.type) ?? 0) + 1);
        total++;
      }
    };
    editor.inspectDocument().root.children.forEach(visit);
    const summary = `(total ${total}, containers ${containers})`;
    return [...Array.from(counts, ([type, count]) => `${type}: ${count}`), summary].join("  ");
  }
}
