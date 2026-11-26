import { SvgDocument } from "../domain/SvgDocument.js";
import { Shape } from "../domain/Shape.js";
import { Group } from "../domain/Group.js";
import { NumberFormatter } from "../domain/NumberFormatter.js";
import { AttributeHandlerRegistry } from "../domain/AttributeHandler.js";
import { CommandHistory } from "./CommandHistory.js";
import { SnapshotCommand } from "./SnapshotCommand.js";

/** Owns geometry and attribute changes; structural edits stay in ShapeEditingService. */
export class GeometryEditingService {
  constructor(private readonly getDocument: () => SvgDocument,
    private readonly history: CommandHistory,
    private readonly attributes: AttributeHandlerRegistry) {}

  move(id: string, dx: number, dy: number): string {
    this.validateFinite(dx);
    this.validateFinite(dy);
    const shape = this.requireShape(id);
    const original = this.position(shape);
    const byOffset = shape instanceof Group || original === undefined;
    const message = byOffset
      ? `${shape.type}#${id} moved by (${dx},${dy})`
      : `${shape.type}#${id} moved to ${this.nextPosition(shape, dx, dy)}`;
    const undone = byOffset
      ? `${shape.type}#${id} moved back by (${-dx},${-dy})`
      : `${shape.type}#${id} moved back to ${original}`;
    return this.edit(() => { shape.move(dx, dy); return message; }, undone, message);
  }

  scale(id: string, factor: number): string {
    if (!Number.isFinite(factor) || factor <= 0) throw new Error("scale factor must be positive");
    const shape = this.requireShape(id);
    const message = `${shape.type}#${id} scaled by ${factor}`;
    return this.edit(() => { shape.scale(factor); return message; },
      `${shape.type}#${id} scale restored`, message);
  }

  set(id: string, attribute: string, value: string): string {
    const shape = this.requireShape(id);
    const handler = this.attributes.resolve(shape, attribute);
    if (handler) {
      const previous = shape.get(attribute);
      const message = handler.describeApplied?.(shape, attribute, value)
        ?? `${shape.type}#${id} updated: ${attribute}="${value}"`;
      const undone = handler.describeUndone?.(shape, attribute, previous)
        ?? `${shape.type}#${id} updated: ${attribute} restored`;
      return this.edit(() => {
        handler.apply(this.getDocument(), shape, attribute, value);
        return message;
      }, undone, message);
    }
    if (!shape.allowedAttributes().has(attribute)) throw new Error(`unknown attribute: ${attribute}`);
    const numeric = new Set(["x", "y", "width", "height", "cx", "cy", "r", "rx", "ry",
      "x1", "y1", "x2", "y2", "stroke-width"]);
    if (numeric.has(attribute) && !NumberFormatter.isGeometryValue(attribute, value)) {
      throw new Error(`invalid number: ${value}`);
    }
    const previous = shape.get(attribute);
    const message = `${shape.type}#${id} updated: ${attribute}="${value}"`;
    return this.edit(() => { shape.set(attribute, value); return message; },
      `${shape.type}#${id} updated: ${attribute}="${previous ?? ""}"`, message);
  }

  private requireShape(id: string): Shape {
    const shape = this.getDocument().find(id);
    if (!shape) throw new Error(`no such shape: ${id}`);
    return shape;
  }
  private edit(action: () => string, undo: string, redo: string): string {
    return this.history.execute(new SnapshotCommand(this.getDocument(), action, undo, redo));
  }
  private position(shape: Shape): string | undefined {
    const x = shape.get("x") ?? shape.get("cx") ?? shape.get("x1");
    const y = shape.get("y") ?? shape.get("cy") ?? shape.get("y1");
    return x === undefined || y === undefined ? undefined : `(${x},${y})`;
  }
  private nextPosition(shape: Shape, dx: number, dy: number): string {
    const x = Number(shape.get("x") ?? shape.get("cx") ?? shape.get("x1") ?? 0) + dx;
    const y = Number(shape.get("y") ?? shape.get("cy") ?? shape.get("y1") ?? 0) + dy;
    return `(${NumberFormatter.format(x)},${NumberFormatter.format(y)})`;
  }
  private validateFinite(value: number): void {
    if (!Number.isFinite(value)) throw new Error(`invalid number: ${value}`);
  }
}
