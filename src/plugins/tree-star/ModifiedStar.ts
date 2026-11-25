import { Group } from "../../domain/Group.js";
import { Shape } from "../../domain/Shape.js";
import { SvgDocument } from "../../domain/SvgDocument.js";
import { TextShape } from "../../domain/TextShape.js";
import { type TreeDecorator } from "../../domain/TreeDecorator.js";

function attributes(values: ReadonlyMap<string, string>): [string, string][] {
  return [...values].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
}

function fingerprint(shape: Shape): string {
  return JSON.stringify([
    shape.type, shape.svgTag, shape.id, attributes(shape.attrs),
    shape instanceof TextShape ? shape.content : null,
    shape instanceof Group ? shape.children.map(fingerprint) : null
  ]);
}

function canvasFingerprint(document: SvgDocument): string {
  return JSON.stringify([document.width, document.height, document.viewBox,
    attributes(document.rootAttributes), document.root.children.map(fingerprint)]);
}

/** Dirty means current content differs from the latest successful save/read/init point. */
export class ModifiedStar implements TreeDecorator {
  readonly name = "modified-star";
  private savedCanvas?: string;
  private readonly savedNodes = new Map<string, string>();

  onCheckpoint(document: SvgDocument): void {
    this.savedCanvas = canvasFingerprint(document);
    this.savedNodes.clear();
    const visit = (shape: Shape): void => {
      this.savedNodes.set(shape.id, fingerprint(shape));
      if (shape instanceof Group) shape.children.forEach(visit);
    };
    document.root.children.forEach(visit);
  }

  decorate(document: SvgDocument, shape: Shape | undefined): string {
    if (this.savedCanvas === undefined) return "";
    if (shape === undefined) return canvasFingerprint(document) === this.savedCanvas ? "" : "*";
    return fingerprint(shape) === this.savedNodes.get(shape.id) ? "" : "*";
  }
}
