import { Shape } from "./Shape.js";

/** A shape type owns both CLI creation and restoration from its SVG representation. */
export interface ShapeProvider {
  readonly type: string;
  readonly svgTag: string;
  readonly svgKind?: string;
  create(id: string, args: string[]): Shape;
  restore(id: string, attributes: Map<string, string>, content: string): Shape;
  /** Called after the complete SVG child subtree has been restored. */
  validateRestoredTree?(shape: Shape): void;
  /** Optional plugin-specific success text; built-ins retain the default message. */
  describeCreated?(shape: Shape, parentId?: string): string;
}
