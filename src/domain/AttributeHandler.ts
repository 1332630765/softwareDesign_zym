import { Shape } from "./Shape.js";
import { SvgDocument } from "./SvgDocument.js";

/** A handler owns the domain meaning of one or more attributes for a shape. */
export interface AttributeHandler {
  readonly name: string;
  handles(shape: Shape, attribute: string): boolean;
  apply(document: SvgDocument, shape: Shape, attribute: string, value: string): void;
}

export class AttributeHandlerRegistry {
  private readonly items: AttributeHandler[] = [];

  register(handler: AttributeHandler): void {
    if (!handler.name || this.items.some(item => item.name === handler.name)) {
      throw new Error(`duplicate attribute handler: ${handler.name}`);
    }
    this.items.push(handler);
  }

  resolve(shape: Shape, attribute: string): AttributeHandler | undefined {
    const matches = this.items.filter(item => item.handles(shape, attribute));
    if (matches.length > 1) throw new Error(`ambiguous attribute handler: ${attribute}`);
    return matches[0];
  }
}
