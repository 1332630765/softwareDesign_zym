import { Shape } from "./Shape.js";
import { SvgDocument } from "./SvgDocument.js";

/** A handler owns the domain meaning of one or more attributes for a shape. */
export interface AttributeHandler {
  readonly name: string;
  handles(shape: Shape, attribute: string): boolean;
  apply(document: SvgDocument, shape: Shape, attribute: string, value: string): void;
  describeApplied?(shape: Shape, attribute: string, value: string): string;
  describeUndone?(shape: Shape, attribute: string, previousValue: string | undefined): string;
}

export class AttributeHandlerRegistry {
  private readonly items: AttributeHandler[] = [];

  register(handler: AttributeHandler): void {
    if (!handler.name || this.items.some(item => item.name === handler.name)) {
      throw new Error(`duplicate attribute handler: ${handler.name}`);
    }
    this.items.push(handler);
  }

  unregister(name: string): void {
    const index = this.items.findIndex(item => item.name === name);
    if (index >= 0) this.items.splice(index, 1);
  }

  resolve(shape: Shape, attribute: string): AttributeHandler | undefined {
    const matches = this.items.filter(item => item.handles(shape, attribute));
    if (matches.length > 1) throw new Error(`ambiguous attribute handler: ${attribute}`);
    return matches[0];
  }
}
