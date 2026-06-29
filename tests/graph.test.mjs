import assert from "node:assert/strict";
import test from "node:test";
import {
  derivativeAt,
  evaluateExpression,
  findRoots,
  parseGraphSpec,
  renderGraphSvg,
  sampleExpression,
  validateGraphSpec
} from "@tzib/math-graph";

const graphSource = `id: line-explorer
title: Move the line
type: cartesian-2d
viewport:
  x: [-2, 2]
  y: [-2, 2]
parameters:
  m:
    label: Slope
    value: 2
    min: -5
    max: 5
    step: 1
  b:
    label: Intercept
    value: 1
    min: -5
    max: 5
    step: 1
expressions:
  - id: line
    expression: "y = m*x + b"
controls:
  - type: slider
    parameter: m
accessibility:
  description: A line controlled by slope and intercept.
`;

test("math graph evaluates expressions without eval", () => {
  assert.equal(evaluateExpression("y = m*x + b", { x: 3, m: 2, b: 1 }), 7);
  assert.equal(Math.round(derivativeAt("y = x^2", 3, {})), 6);
  assert.throws(() => evaluateExpression("y = fetch(x)", { x: 1 }), /not allowed/);
});

test("math graph parses, validates, samples, roots, and renders SVG", () => {
  const spec = parseGraphSpec(graphSource);
  const validation = validateGraphSpec(spec);
  assert.equal(validation.diagnostics.filter((diagnostic) => diagnostic.severity === "error").length, 0);
  assert.equal(sampleExpression("y = m*x + b", { m: 2, b: 1 }, spec.viewport).length > 20, true);
  assert.deepEqual(findRoots("y = x", {}, spec.viewport).map((value) => Math.round(value)), [0]);
  assert.match(renderGraphSvg(spec), /<svg/);
});

test("math graph reports undeclared expression identifiers", () => {
  const spec = parseGraphSpec(`id: bad
title: Bad
expressions:
  - id: bad
    expression: "y = m*x"
accessibility:
  description: Bad graph.
`);
  const diagnostics = validateGraphSpec(spec).diagnostics;
  assert.equal(diagnostics.some((diagnostic) => diagnostic.code === "TZIB-GRAPH-012"), true);
});
