import { Shape } from "./Shape.js";
import { ShapeProvider } from "./ShapeProvider.js";

export class ShapeFactory {
  private readonly byType = new Map<string, ShapeProvider>();
  private readonly bySvg = new Map<string, ShapeProvider>();
  private readonly svgTags = new Set<string>();

  register(provider: ShapeProvider): void {
    const key = this.svgKey(provider.svgTag, provider.svgKind);
    if (this.byType.has(provider.type) || this.bySvg.has(key)) {
      throw new Error(`shape provider already registered: ${provider.type}`);
    }
    this.byType.set(provider.type, provider);
    this.bySvg.set(key, provider);
    this.svgTags.add(provider.svgTag);
  }

  unregister(type: string): void {
    const provider = this.byType.get(type);
    if (!provider) return;
    this.byType.delete(type);
    this.bySvg.delete(this.svgKey(provider.svgTag, provider.svgKind));
    if (![...this.byType.values()].some(other => other.svgTag === provider.svgTag)) {
      this.svgTags.delete(provider.svgTag);
    }
  }

  supports(type: string): boolean { return this.byType.has(type); }
  supportsSvg(tag: string): boolean { return this.svgTags.has(tag); }

  create(type: string, id: string, args: string[]): Shape {
    const provider = this.byType.get(type);
    if (!provider) throw new Error(`unknown shape type: ${type} (is the plugin loaded?)`);
    return provider.create(id, args);
  }

  describeCreated(shape: Shape, parentId?: string): string {
    const provider = this.byType.get(shape.type);
    return provider?.describeCreated?.(shape, parentId)
      ?? `${shape.type}#${shape.id} created${parentId === undefined ? "" : ` in g#${parentId}`}`;
  }

  validateRestoredTree(shape: Shape): void {
    this.byType.get(shape.type)?.validateRestoredTree?.(shape);
  }

  fromSvg(tag: string, id: string, attributes: Map<string, string>, content: string): Shape {
    const kind = attributes.get("data-kind");
    const provider = (kind ? this.bySvg.get(this.svgKey(tag, kind)) : undefined)
      ?? this.bySvg.get(this.svgKey(tag));
    if (!provider) throw new Error(`invalid SVG: unsupported element <${tag}>`);
    return provider.restore(id, attributes, content);
  }

  private svgKey(tag: string, kind?: string): string { return `${tag}\u0000${kind ?? ""}`; }
}
