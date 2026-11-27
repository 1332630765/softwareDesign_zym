import { ShapeFactory } from "../domain/ShapeFactory.js";
import { BuiltinShapeProvider } from "../domain/BuiltinShapeProvider.js";
import { Group } from "../domain/Group.js";
import { Rect } from "../domain/Rect.js";
import { Circle } from "../domain/Circle.js";
import { Ellipse } from "../domain/Ellipse.js";
import { Line } from "../domain/Line.js";
import { TextShape } from "../domain/TextShape.js";

/** Register the Phase 1 shape implementations at the composition boundary. */
export function registerBuiltinShapes(factory: ShapeFactory): void {
  factory.register(new BuiltinShapeProvider("g", [], undefined, false,
    id => new Group(id), "usage: create g <id>"));
  factory.register(new BuiltinShapeProvider("rect", ["x", "y", "width", "height"], "fill", false,
    (id, attributes) => new Rect(id, attributes)));
  factory.register(new BuiltinShapeProvider("circle", ["cx", "cy", "r"], "fill", false,
    (id, attributes) => new Circle(id, attributes)));
  factory.register(new BuiltinShapeProvider("ellipse", ["cx", "cy", "rx", "ry"], "fill", false,
    (id, attributes) => new Ellipse(id, attributes)));
  factory.register(new BuiltinShapeProvider("line", ["x1", "y1", "x2", "y2"], "stroke", false,
    (id, attributes) => new Line(id, attributes)));
  factory.register(new BuiltinShapeProvider("text", ["x", "y"], undefined, true,
    (id, attributes, content) => new TextShape(id, attributes, content)));
}
