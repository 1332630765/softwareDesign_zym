import { type AttributeHandler } from "../../domain/AttributeHandler.js";
import { Shape } from "../../domain/Shape.js";
import { Box } from "./Box.js";

export class BoxAttributes implements AttributeHandler {
  readonly name = "box-attributes";
  handles(shape: Shape, attribute: string): boolean {
    return shape instanceof Box && (attribute === "fill" || attribute === "label");
  }
  apply(_document: unknown, shape: Shape, attribute: string, value: string): void {
    const box = shape as Box;
    if (attribute === "fill") box.setFrameFill(value);
    else box.setTitle(value);
  }
  describeApplied(shape: Shape, attribute: string, value: string): string {
    return attribute === "fill" ? `box#${shape.id} fill propagated to ${shape.id}-rect`
      : `box#${shape.id} label updated: "${value}"`;
  }
  describeUndone(shape: Shape, attribute: string, previous: string | undefined): string {
    return attribute === "fill" ? `box#${shape.id} fill restored`
      : `box#${shape.id} label restored: "${previous ?? ""}"`;
  }
}
