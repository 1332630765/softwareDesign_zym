import { type TreeDecorator } from "../../domain/TreeDecorator.js";
import { Shape } from "../../domain/Shape.js";
import { Box } from "./Box.js";

export class BoxTypeDecorator implements TreeDecorator {
  readonly name = "box-type-label";
  decorate(_document: unknown, shape: Shape | undefined): string {
    return shape instanceof Box ? "(box)" : "";
  }
}
