import { Group } from "../domain/Group.js";
import { Shape } from "../domain/Shape.js";
import { SvgDocument } from "../domain/SvgDocument.js";
import { TreeDecoratorRegistry } from "../domain/TreeDecorator.js";

export class TreeRenderer {
  constructor(private readonly decorators = new TreeDecoratorRegistry()) {}

  render(document: SvgDocument, shape?: Shape): string {
    if (shape) return this.lines(document, shape, "", true).join("\n");

    const rootSuffix = this.decorators.suffix(document);
    const lines = [`svg (${document.dimensions()})${rootSuffix ? ` ${rootSuffix}` : ""}`];
    document.root.children.forEach((child, index) => {
      lines.push(...this.lines(document, child, "", index === document.root.children.length - 1));
    });
    return lines.join("\n");
  }

  private lines(document: SvgDocument, shape: Shape, prefix: string, last: boolean): string[] {
    const summary = shape.summary();
    const suffix = this.decorators.suffix(document, shape);
    const lines = [`${prefix}${last ? "└── " : "├── "}${shape.label}${summary ? `  ${summary}` : ""}${suffix ? ` ${suffix}` : ""}`];
    if (shape instanceof Group) {
      shape.children.forEach((child, index) => {
        lines.push(...this.lines(document, child, prefix + (last ? "    " : "│   "), index === shape.children.length - 1));
      });
    }
    return lines;
  }
}
