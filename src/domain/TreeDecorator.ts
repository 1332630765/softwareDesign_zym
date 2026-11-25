import { Shape } from "./Shape.js";
import { SvgDocument } from "./SvgDocument.js";

/** Supplies one suffix for a tree title line; undefined shape means the SVG root. */
export interface TreeDecorator {
  readonly name: string;
  decorate(document: SvgDocument, shape: Shape | undefined): string;
  /** Save-point lifecycle; the received document is detached from the editor. */
  onCheckpoint?(document: SvgDocument, reason: "init" | "read" | "save"): void;
}

export class TreeDecoratorRegistry {
  private readonly items: TreeDecorator[] = [];

  register(decorator: TreeDecorator): void {
    if (!decorator.name || this.items.some(item => item.name === decorator.name)) {
      throw new Error(`duplicate tree decorator: ${decorator.name}`);
    }
    this.items.push(decorator);
  }

  unregister(name: string): void {
    const index = this.items.findIndex(item => item.name === name);
    if (index >= 0) this.items.splice(index, 1);
  }

  suffix(document: SvgDocument, shape?: Shape): string {
    return this.items.map(item => item.decorate(document, shape)).filter(Boolean).join(" ");
  }

  checkpoint(document: SvgDocument, reason: "init" | "read" | "save"): void {
    for (const item of this.items) item.onCheckpoint?.(document.snapshot(), reason);
  }
}
