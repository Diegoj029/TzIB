import assert from "node:assert/strict";
import test from "node:test";
import { compileDocument } from "@tzib/compiler";
import { renderPrintHtml } from "@tzib/export-pdf";
import { parseTzmd } from "@tzib/parser";
import { renderHtmlDocument } from "@tzib/renderer-html";

const graphSource = `id: line-explorer
title: Move the line
type: cartesian-2d
viewport:
  x: [-10, 10]
  y: [-10, 10]
parameters:
  m:
    label: Slope
    value: 1
    min: -5
    max: 5
    step: 0.25
  b:
    label: Y-intercept
    value: 0
    min: -10
    max: 10
    step: 0.5
expressions:
  - id: line
    expression: "y = m*x + b"
controls:
  - type: slider
    parameter: m
accessibility:
  description: Two sliders control the line.
`;

const labSource = `id: hello-runtime
title: Hello Runtime
mode: inline
access:
  visibility: public
runtime:
  default: javascript
layout:
  type: split
files:
  - path: hello.js
    editable: true
    starter: |
      console.log("Hello")
tasks:
  - id: run
    title: Run
    instructions: Run the file.
    check:
      type: js-test
      file: hello.js
`;

test("compiler resolves equations, graph/lab embeds, and renderer emits HTML", () => {
  const document = parseTzmd(`---
title: Linear Functions
---

# Linear Functions

As shown in @eq-linear, slope matters.

$$
y = mx + b
$$ {#eq-linear}

<MathGraph src="./graphs/line-explorer.tzgraph.yml" />

<Lab src="./labs/hello-runtime.tzlab.yml" />
`);

  const compiled = compileDocument(document, {
    chapterNumber: 1,
    readAsset(src) {
      if (src.endsWith(".tzgraph.yml")) {
        return graphSource;
      }

      if (src.endsWith(".tzlab.yml")) {
        return labSource;
      }

      return undefined;
    }
  });

  assert.equal(compiled.equations[0].number, "1.1");
  assert.equal(compiled.graphs.length, 1);
  assert.equal(compiled.labs.length, 1);
  assert.equal(compiled.diagnostics.filter((diagnostic) => diagnostic.severity === "error").length, 0);

  const rendered = renderHtmlDocument(compiled);
  assert.match(rendered.html, /Equation 1\.1/);
  assert.match(rendered.html, /tzib-graph/);
  assert.match(rendered.html, /tzib-lab/);

  const print = renderPrintHtml(compiled, { title: "Linear Functions" });
  assert.match(print.html, /tzib-title-page/);
  assert.match(print.css, /@page/);
});
