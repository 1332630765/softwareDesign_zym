import { Group } from "../../domain/Group.js";
import { Shape } from "../../domain/Shape.js";
import { Rect } from "../../domain/Rect.js";
import { TextShape } from "../../domain/TextShape.js";

/** A container whose frame and title are mandatory, owned subparts. */
export class Box extends Group {
  override readonly type = "box";
  override get svgTag(): string { return "g"; }
  override get label(): string { return `g#${this.id}`; }
  override get isComposite(): boolean { return true; }

  constructor(id: string, attributes = new Map<string, string>([["data-kind", "box"]])) {
    super(id, attributes);
  }

  override remove(shape: Shape): void {
    if (shape.id === `${this.id}-rect` || shape.id === `${this.id}-label`) {
      throw new Error(`cannot remove required box part: ${shape.id}`);
    }
    super.remove(shape);
  }

  frame(): Rect {
    const part = this.children.find(child => child.id === `${this.id}-rect`);
    if (!(part instanceof Rect)) throw new Error(`invalid box: ${this.id}`);
    return part;
  }

  title(): TextShape {
    const part = this.children.find(child => child.id === `${this.id}-label`);
    if (!(part instanceof TextShape)) throw new Error(`invalid box: ${this.id}`);
    return part;
  }

  validate(): void {
    if (this.attrs.get("data-kind") !== "box") throw new Error(`invalid box: ${this.id}`);
    this.frame();
    this.title();
  }

  override get(attribute: string): string | undefined {
    if (attribute === "fill") return this.frame().get("fill");
    if (attribute === "label") return this.title().content;
    return super.get(attribute);
  }

  setFrameFill(value: string): void { this.frame().set("fill", value); }
  setTitle(value: string): void { this.title().set("text", value); }

  override summary(): string {
    return ["stroke", "stroke-width"].flatMap(name =>
      this.attrs.get(name) === undefined ? [] : [`${name}=${this.attrs.get(name)}`]).join(" ");
  }

  override clone(): Box {
    const copy = new Box(this.id, new Map(this.attrs));
    for (const child of this.children) copy.add(child.clone());
    return copy;
  }
}
