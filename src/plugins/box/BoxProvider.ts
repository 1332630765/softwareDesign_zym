import { NumberFormatter } from "../../domain/NumberFormatter.js";
import { Rect } from "../../domain/Rect.js";
import { TextShape } from "../../domain/TextShape.js";
import { Shape } from "../../domain/Shape.js";
import { type ShapeProvider } from "../../domain/ShapeProvider.js";
import { Box } from "./Box.js";

export class BoxProvider implements ShapeProvider {
  readonly type = "box";
  readonly svgTag = "g";
  readonly svgKind = "box";

  create(id: string, args: string[]): Shape {
    if (args.length !== 5) throw new Error("usage: create box <id> <x> <y> <w> <h> \"label\"");
    const fields = ["x", "y", "width", "height"] as const;
    fields.forEach((field, index) => {
      if (!NumberFormatter.isGeometryValue(field, args[index])) throw new Error(`invalid number: ${args[index]}`);
    });
    const [x, y, width, height, title] = args;
    const box = new Box(id);
    box.add(new Rect(`${id}-rect`, new Map([
      ["x", x], ["y", y], ["width", width], ["height", height], ["fill", "#4a90d9"]
    ])));
    box.add(new TextShape(`${id}-label`, new Map([
      ["x", NumberFormatter.format(Number(x) + Number(width) / 2)],
      ["y", NumberFormatter.format(Number(y) + Number(height) / 2)],
      ["text-anchor", "middle"],
      ["dominant-baseline", "middle"]
    ]), title));
    return box;
  }

  restore(id: string, attributes: Map<string, string>): Shape { return new Box(id, attributes); }
  validateRestoredTree(shape: Shape): void { (shape as Box).validate(); }

  describeCreated(shape: Shape, parentId?: string): string {
    const id = shape.id;
    return `box#${id} created (g#${id} + rect#${id}-rect + text#${id}-label)`
      + (parentId === undefined ? "" : ` in g#${parentId}`);
  }
}
