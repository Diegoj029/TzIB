# Graph Spec

`.tzgraph.yml` describes a TzIB-owned algebraic graph.

v1 supports:

- cartesian 2D viewports
- parameters
- explicit expressions such as `y = m*x + b`
- sliders and toggles
- dynamic text
- accessibility labels and descriptions
- static SVG snapshots

Expressions are parsed by `@tzib/math-graph`. They must not use `eval`, `Function`, imports, browser globals, or arbitrary identifiers. The allowed math functions are `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `sqrt`, `abs`, `log`, `ln`, `exp`, `floor`, `ceil`, `round`, `min`, and `max`.
