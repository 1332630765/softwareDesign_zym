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
    const selectionEnd = openingEnd < start ? start + 1 : openingEnd + 1;
    const children = Array.from(element.childNodes).filter(child => child.nodeType === 1)
      .map(child => convert(child as XmlElement));
    let end = selectionEnd;
    if (!source.slice(start, selectionEnd).trimEnd().endsWith("/>")) {
      const closing = new RegExp(`</${element.tagName}\\s*>`, "g");
      closing.lastIndex = children.at(-1)?.end ?? selectionEnd;
      const match = closing.exec(source);
      if (match) end = match.index + match[0].length;
    }
    return {
      name: `${element.localName}${element.getAttribute("id") ? `#${element.getAttribute("id")}` : ""}`,
      start,
      end,
      selectionEnd,
      children
    };
  };
  return [convert(xml.documentElement)];
}
