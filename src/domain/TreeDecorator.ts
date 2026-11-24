import { Shape } from "./Shape.js";
import { SvgDocument } from "./SvgDocument.js";

/** Supplies one suffix for a tree title line; undefined shape means the SVG root. */
export interface TreeDecorator {
  readonly name: string;
  decorate(document: SvgDocument, shape: Shape | undefined): string;
}

export class TreeDecoratorRegistry {
  private readonly items: TreeDecorator[] = [];

  register(decorator: TreeDecorator): void {
    if (!decorator.name || this.items.some(item => item.name === decorator.name)) {
      throw new Error(`duplicate tree decorator: ${decorator.name}`);
    }
    this.items.push(decorator);
  }

  suffix(document: SvgDocument, shape?: Shape): string {
    return this.items.map(item => item.decorate(document, shape)).filter(Boolean).join(" ");
  }
}
