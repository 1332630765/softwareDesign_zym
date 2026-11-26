import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSvgOutline } from "../outline.js";

test("nested groups, ids and no-id leaves retain source positions", () => {
  const xml = '<svg>\n  <g id="flow">\n    <rect id="start"/>\n    <text>Hi</text>\n  </g>\n</svg>';
  const root = parseSvgOutline(xml)[0];
  assert.equal(root.name, "svg");
  assert.equal(root.children[0].name, "g#flow");
  assert.equal(root.children[0].children[0].name, "rect#start");
  assert.equal(root.children[0].children[1].name, "text");
  assert.equal(xml.slice(root.children[0].children[0].start, root.children[0].children[0].selectionEnd), '<rect id="start"/>');
  assert.ok(root.children[0].end >= root.children[0].children[0].selectionEnd);
  assert.equal(xml.slice(root.children[0].children[0].start, root.children[0].children[0].end),
    '<rect id="start"/>');
  assert.equal(xml.slice(root.children[0].start, root.children[0].end),
    '<g id="flow">\n    <rect id="start"/>\n    <text>Hi</text>\n  </g>');
  assert.equal(root.end, xml.length);
});

test("new content produces a new outline", () => {
  assert.equal(parseSvgOutline('<svg><rect/></svg>')[0].children[0].name, "rect");
  assert.equal(parseSvgOutline('<svg><circle/></svg>')[0].children[0].name, "circle");
});

test("incomplete XML clears outline without throwing", () => {
  assert.deepEqual(parseSvgOutline('<svg><g>'), []);
});
