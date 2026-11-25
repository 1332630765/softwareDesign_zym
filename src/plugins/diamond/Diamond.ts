import { NumberFormatter } from "../../domain/NumberFormatter.js";
import { Shape } from "../../domain/Shape.js";
import { ShapeSummary } from "../../domain/ShapeSummary.js";

/** SVG polygon backed by four diamond vertices. */
export class Diamond extends Shape {
  readonly type = "diamond";
  get svgTag(): string { return "polygon"; }

  allowedAttributes(): ReadonlySet<string> { return new Set(this.commonAttributes()); }
  summary(): string { return `points=${this.get("points")}${ShapeSummary.style(this)}`; }
  clone(): Diamond { return new Diamond(this.id, this.copyAttributes()); }

  move(dx: number, dy: number): void { this.transform((x, y) => [x + dx, y + dy]); }
  scale(factor: number): void { this.transform((x, y) => [x * factor, y * factor]); }

  validate(): void { this.points(); }

  private points(): Array<[number, number]> {
    const tokens = (this.get("points") ?? "").trim().split(/[\s,]+/);
    if (tokens.length !== 8 || tokens.some(token => !NumberFormatter.isNumber(token))) {
      throw new Error(`invalid diamond points: ${this.id}`);
    }
    return [0, 2, 4, 6].map(index => [Number(tokens[index]), Number(tokens[index + 1])]);
  }

  private transform(change: (x: number, y: number) => [number, number]): void {
    const points = this.points().map(([x, y]) => change(x, y)
      .map(value => NumberFormatter.format(value)).join(","));
    this.importAttribute("points", points.join(" "));
  }
}
