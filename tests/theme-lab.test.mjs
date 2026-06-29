import assert from "node:assert/strict";
import test from "node:test";
import { parseLabSpec, starterFiles, validateLabSpec } from "@tzib/lab";
import { parseTheme, compileThemeCss } from "@tzib/theme";

test("theme YAML compiles to CSS variables", () => {
  const theme = parseTheme(`id: custom
colors:
  background: "#ffffff"
  accent: "#315C7C"
layout:
  contentWidth: "700px"
`);
  const css = compileThemeCss(theme);
  assert.match(css, /--tzib-background: #ffffff/);
  assert.match(css, /--tzib-layout-content-width: 700px/);
});

test("lab manifest parses block scalars and validates task files", () => {
  const spec = parseLabSpec(`id: state-vector-lab
title: Build a 2D State Vector Simulator
mode: inline
access:
  visibility: public
runtime:
  default: javascript
layout:
  type: split
files:
  - path: simulator.js
    editable: true
    starter: |
      export function updatePosition(position, velocity, dt) {
        return position
      }
  - path: tests.js
    editable: false
    hidden: true
    content: |
      console.log("test")
tasks:
  - id: implement-update
    title: Implement updatePosition
    instructions: Complete the function.
    check:
      type: js-test
      file: tests.js
`);

  assert.match(starterFiles(spec)["simulator.js"], /updatePosition/);
  assert.equal(validateLabSpec(spec).diagnostics.filter((diagnostic) => diagnostic.severity === "error").length, 0);
});
