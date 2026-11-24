import { DOMParser } from "@xmldom/xmldom";

export interface OutlineNode {
  name: string;
  start: number;
  end: number;
  selectionEnd: number;
  children: OutlineNode[];
}

export function parseSvgOutline(source: string): OutlineNode[] {
  let invalid = false;
  let xml: ReturnType<DOMParser["parseFromString"]>;
  try {
    xml = new DOMParser({
      locator: true,
      onError: () => { invalid = true; }
    }).parseFromString(source, "application/xml");
  } catch {
    return [];
  }
  if (invalid || !xml.documentElement || xml.documentElement.localName !== "svg") return [];
  const lineStarts = [0];
  for (let i = 0; i < source.length; i++) if (source[i] === "\n") lineStarts.push(i + 1);
  type XmlElement = NonNullable<typeof xml.documentElement>;
  const convert = (element: XmlElement): OutlineNode => {
    const located = element as XmlElement & { lineNumber?: number; columnNumber?: number };
    const start = lineStarts[(located.lineNumber ?? 1) - 1] + (located.columnNumber ?? 1) - 1;
    const openingEnd = source.indexOf(">", start);
    return {
      name: `${element.localName}${element.getAttribute("id") ? `#${element.getAttribute("id")}` : ""}`,
      start,
      end: source.length,
      selectionEnd: openingEnd < start ? start + 1 : openingEnd + 1,
      children: Array.from(element.childNodes).filter(child => child.nodeType === 1).map(child => convert(child as XmlElement))
    };
  };
  return [convert(xml.documentElement)];
}
