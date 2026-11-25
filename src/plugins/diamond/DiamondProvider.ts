import { NumberFormatter } from "../../domain/NumberFormatter.js";
import { type ShapeProvider } from "../../domain/ShapeProvider.js";
import { Diamond } from "./Diamond.js";

export class DiamondProvider implements ShapeProvider {
  readonly type = "diamond";
  readonly svgTag = "polygon";

  create(id: string, args: string[]): Diamond {
    if (args.length !== 4 && args.length !== 5) {
      throw new Error("usage: create diamond <id> <x> <y> <w> <h> [fill]");
    }
    for (const [index, field] of ["x", "y", "width", "height"].entries()) {
      if (!NumberFormatter.isGeometryValue(field, args[index])) throw new Error(`invalid number: ${args[index]}`);
    }
    const [x, y, width, height] = args.map(Number);
    const format = NumberFormatter.format;
    const points = `${format(x + width / 2)},${format(y)} ${format(x + width)},${format(y + height / 2)} `
      + `${format(x + width / 2)},${format(y + height)} ${format(x)},${format(y + height / 2)}`;
    const attributes = new Map<string, string>([["points", points]]);
    if (args[4] !== undefined) attributes.set("fill", args[4]);
    return new Diamond(id, attributes);
  }

  restore(id: string, attributes: Map<string, string>): Diamond {
    const shape = new Diamond(id, attributes);
    shape.validate();
    return shape;
  }
}
