import assert from "node:assert/strict";
import test from "node:test";
import { parseTzmd } from "@tzib/parser";

test("parseTzmd parses frontmatter, math, embeds, callouts, and references", () => {
  const document = parseTzmd(`---
title: Linear Functions
order: 1
---

# Linear Functions

The parameter $m$ controls the **slope**. See @eq-linear and \\ref{eq:linear}.

$$
y = mx + b
$$ {#eq-linear}

<MathGraph src="./graphs/line-explorer.tzgraph.yml" />

<Callout type="idea" title="Main idea">
Slope is a rate of change.
</Callout>
`);

  assert.equal(document.frontmatter.title, "Linear Functions");
  assert.equal(document.diagnostics.length, 0);
  assert.equal(document.blocks[0].type, "heading");
  assert.equal(document.blocks.some((block) => block.type === "mathBlock" && block.label === "eq-linear"), true);
  assert.equal(document.blocks.some((block) => block.type === "graphEmbed"), true);
  assert.equal(document.blocks.some((block) => block.type === "callout"), true);

  const paragraph = document.blocks.find((block) => block.type === "paragraph");
  assert.ok(paragraph);
  assert.equal(paragraph.children.some((inline) => inline.type === "inlineMath"), true);
  assert.equal(paragraph.children.filter((inline) => inline.type === "reference").length, 2);
});
