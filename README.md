# TzIB

**Text Interactive Books: an open-source engine and file format for interactive, executable technical books.**

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6.svg)](tsconfig.json)
[![Status](https://img.shields.io/badge/status-early%20development-6b7280.svg)](#project-status)

TzIB is an open-source engine and packaged book format being built for technical books that people can read, explore, run, visualize, annotate, and practice with directly in the browser. The preferred packaged book extension is `.tzx`; source books are written as TzMD-style content with optional graph, lab, theme, and runtime manifests.

TzIB is book-first. It is designed around chapters, sections, equations, figures, references, accessible reading, static output, and durable exports before it adds executable cells or runtime workspaces. HTML/CSS is the canonical output. PDF is an export target, currently represented by print-ready HTML/CSS that can be handed to a PDF engine adapter.

The project is being built as a self-contained TypeScript monorepo with TzIB-owned parser, AST, compiler, renderer, graph, lab, runtime, package, and theme APIs. External libraries may be vendored or adapted later, but the architecture should not depend on Jupyter, Desmos, Docusaurus, Quarto, GitBook, or any hosted platform as its foundation.

## Why TzIB Exists

Technical learning is often split across static books, notebooks, documentation sites, videos, LMS modules, slide decks, and coding labs. That split makes serious material harder to maintain, version, export, cite, and learn from. TzIB exists to bring reading, visualization, execution, and guided practice into one portable, Git-friendly, book-first format.

The name **TzIB** means **Text Interactive Books**. The "z" completes the word and gives the project its distinctive identity. It also nods to **tzib / ts'íib**, a word associated with writing, inscription, and recorded knowledge in Mesoamerican linguistic and cultural contexts. TzIB is developed by **Dataztlán**, where the "z" is also the central letter of the name.

## What TzIB Is

TzIB is a book-first publishing system for technical learning. It treats a technical book as the primary artifact: structured chapters, equations, figures, and guided practice that travel together as portable source files and compile into accessible, export-ready output.

At its core, TzIB is:

- a **compiler** for interactive technical books;
- a **content format** for portable, versionable book sources;
- a **rendering engine** for canonical HTML/CSS output;
- an **interaction model** for SVG-first explanations, algebraic graphs, controls, and labs;
- a **runtime and lab architecture** that supports client-side and server-side execution without making either mandatory.

## Core Capabilities

The v1 architecture includes the following capability areas. Some are already implemented in the current packages; others are represented by package boundaries and specs that will continue to mature.

### Authoring

- `.tzmd` and `.tzmdx`-style source files.
- Frontmatter for chapter and book metadata.
- Chapters, sections, paragraphs, code fences, thematic breaks, links, images, and inline formatting.
- TzIB component syntax for book-native blocks such as `<Callout>`, `<MathGraph>`, `<Lab>`, and checkpoints.
- Cross-references, citations, glossary terms, figures, and search text extraction.

### Math

- LaTeX-style inline and block formulas.
- Equation numbering by chapter.
- Equation labels and references.
- A TzIB-owned math rendering boundary through `@tzib/math`.
- Planned macro expansion and deeper equation-system support.

### Interactive Diagrams

- SVG-first scene and rendering APIs.
- Semantic diagram parts through TzIB-owned SVG and interaction packages.
- Controls for sliders, toggles, range inputs, steppers, scrubbers, draggers, and reset actions.
- Static fallbacks and reduced-motion/accessibility metadata as part of the model.
- Planned richer animation timelines and author-facing diagram syntax.

### Algebraic Graphing

- `.tzgraph.yml` graph manifests.
- Cartesian 2D graphs.
- Algebraic expressions such as `y = m*x + b`.
- Parameters, sliders, dynamic text, accessibility metadata, and SVG snapshots.
- Safe expression parsing/evaluation, sampling, derivatives, roots, and intersections in `@tzib/math-graph`.

### Labs

- `.tzlab.yml` lab manifests.
- Inline and fullscreen lab modes.
- Tasks, hints, starter files, solution visibility, file metadata, and runtime declarations.
- JavaScript lab execution through the current guarded runtime adapter.
- Planned richer checkpoints, persistence, and full workspace integrations.

### Runtime Architecture

- Normalized runtime request, result, output, and error protocol.
- Current JavaScript runtime adapter.
- Python and SQL adapter interfaces that currently report adapter-required status.
- WASM runtime manifest types.
- Remote runtime package boundary for future server-side execution.

### Export

- HTML/CSS as canonical output.
- Static site rendering and search index generation.
- Print-ready HTML/CSS for PDF export.
- Static fallbacks for interactive graphs and labs.
- `.tzx` structured package output.
- EPUB manifest support as an adapter boundary.

### Theming

- Theme token manifests.
- CSS variable generation.
- Default technical-manual theme.
- Typography, color, layout, and component token groups.

### Access Model

- Public, registered, restricted, and private access metadata.
- Lab-level access metadata.
- Static-output checks intended to keep restricted content out of public exports.

### Packaging

- Structured `.tzx` package layout.
- Package manifest generation.
- `tzib package` and `tzib unpack` commands.
- See [specs/tzx-format](specs/tzx-format/README.md) for the current package-format notes.

## Architecture

```txt
.tzmd / .tzmdx / .tzgraph.yml / .tzlab.yml / theme / assets
        |
        v
Parser
        |
        v
TzIB AST
        |
        v
Compiler + content graph + diagnostics
        |
        v
HTML renderer + static snapshots + interactive islands
        |
        v
Static site / print-ready HTML / .tzx package
```

At the package level, the current monorepo is organized around owned boundaries:

- `@tzib/ast`, `@tzib/parser`, `@tzib/compiler`, and `@tzib/manifest` define the core book model.
- `@tzib/renderer-html`, `@tzib/renderer-static`, `@tzib/export-html`, and `@tzib/export-pdf` produce HTML-oriented output.
- `@tzib/math`, `@tzib/math-graph`, `@tzib/svg`, `@tzib/controls`, `@tzib/interactive`, and `@tzib/animation` define interactive explanation primitives.
- `@tzib/lab`, `@tzib/runtime-core`, `@tzib/runtime-js`, `@tzib/runtime-python`, `@tzib/runtime-sql`, `@tzib/runtime-wasm`, and `@tzib/runtime-remote` define the lab and execution surface.
- `@tzib/theme`, `@tzib/components-core`, `@tzib/plugin-api`, and `@tzib/cli` provide theming, component, extension, and command-line tooling.

## Repository Structure

```txt
.
|-- packages/
|   |-- ast/                 Framework-independent TzIB AST
|   |-- parser/              TzMD parser
|   |-- compiler/            Content graph, references, diagnostics
|   |-- renderer-html/       Canonical HTML renderer
|   |-- renderer-static/     Static site renderer
|   |-- export-html/         HTML export facade
|   |-- export-pdf/          Print-ready HTML/CSS export
|   |-- export-epub/         EPUB adapter manifest boundary
|   |-- manifest/            Project config, package manifest, TzIB data parser
|   |-- math/                Math rendering boundary
|   |-- math-graph/          Algebraic graph parser, evaluator, SVG snapshots
|   |-- svg/                 SVG scene model and renderer
|   |-- controls/            Accessible control model
|   |-- interactive/         Interactive island model
|   |-- lab/                 Lab manifest model and validation
|   |-- runtime-core/        Runtime protocol
|   |-- runtime-js/          Guarded JavaScript runtime adapter
|   |-- runtime-python/      Python runtime adapter interface
|   |-- runtime-sql/         SQL runtime adapter interface
|   |-- runtime-wasm/        WASM runtime manifest model
|   |-- runtime-remote/      Remote runtime boundary
|   |-- theme/               Theme tokens and CSS generation
|   |-- components-core/     Core component boundaries
|   |-- plugin-api/          Plugin API boundary
|   `-- cli/                 `tzib` command-line interface
|-- specs/                   Living subsystem and format specs
|-- examples/                Example books and project templates
|-- tests/                   Node test suite
|-- CONTRIBUTING.md
|-- SECURITY.md
`-- LICENSE
```

## Development Quick Start

The repository currently uses npm workspaces and TypeScript project references.

```bash
npm install
npm run build
npm test
```

The CLI is built from `packages/cli` and can be run through the root script after `npm run build`:

```bash
npm run tzib -- help
npm run tzib -- init my-book --template algebra
```

From the generated book directory:

```bash
cd my-book
../node_modules/.bin/tzib build
../node_modules/.bin/tzib dev
../node_modules/.bin/tzib validate
../node_modules/.bin/tzib export pdf
../node_modules/.bin/tzib package
```

`tzib export pdf` currently writes print-ready HTML and CSS to `dist/print.html` and `dist/print.css`. A binary PDF renderer is an adapter target, not a completed dependency of the core CLI.

## Example Source

A TzIB chapter is intended to read like a technical book source file, with interactive elements embedded where they clarify the material.

```md
---
title: Linear Functions
description: Learn how slope and intercept change a line.
order: 1
---

# Linear Functions

A linear function has the form:

$$
y = mx + b
$$ {#eq-linear}

The parameter $m$ controls the **slope**. The parameter $b$ controls the **y-intercept**.

<MathGraph src="./graphs/line-explorer.tzgraph.yml" />

<Callout type="idea" title="Main idea">
The slope is a rate of change. It tells you how much $y$ changes when $x$ increases by one unit.
</Callout>

<Lab src="./labs/hello-runtime.tzlab.yml" />
```

The graph manifest is separate, portable, and export-aware:

```yaml
id: line-explorer
title: Move the line
description: Explore how slope and intercept affect a linear function.
type: cartesian-2d
viewport:
  x: [-10, 10]
  y: [-10, 10]
  pan: true
  zoom: true
  grid: true
  axes: true
  lockAspectRatio: true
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
    latex: "y = mx + b"
    expression: "y = m*x + b"
controls:
  - type: slider
    parameter: m
    label: Slope
    showValue: true
  - type: slider
    parameter: b
    label: Y-intercept
    showValue: true
accessibility:
  label: "Interactive Cartesian graph of y equals m x plus b."
  description: "Two sliders control the slope and y-intercept of a line."
  keyboard: true
  dataTable: true
  reducedMotionFallback: true
```

See [examples/algebra-book](examples/algebra-book) and [examples/minimal-book](examples/minimal-book) for current examples.

## CLI

The current CLI shell includes:

```txt
tzib init my-book --template minimal|algebra
tzib dev
tzib build
tzib preview
tzib validate
tzib check-links
tzib check-a11y
tzib export html
tzib export pdf
tzib package
tzib unpack dist/book.tzx
tzib add graph|lab|theme
tzib lab test ./book/example.tzlab.yml
tzib clean
```

Some commands are intentionally thin in the current foundation. For example, `check-links` and `check-a11y` currently run validation, while deeper link crawling and accessibility checks are roadmap items.

## Design Principles

- **Book-first:** chapters, reading flow, figures, references, and export quality come before notebook-like execution.
- **HTML-first:** fast, accessible, SEO-friendly HTML/CSS is the canonical output.
- **Local-first where possible:** client-side reading, graphing, and execution should be preferred when practical.
- **Self-contained core:** parser, AST, compiler, renderer, graph, lab, theme, and package APIs belong to TzIB.
- **Accessibility by default:** interactive content needs labels, keyboard paths, reduced-motion handling, and static fallbacks.
- **Export matters:** books should degrade cleanly to print-ready output and package formats.
- **Runtime optionality:** JavaScript, Python, SQL, WASM, and remote execution should fit behind a normalized protocol.
- **No vendor lock-in:** content should remain portable across hosts and runtime providers.
- **Git-friendly content:** source files should be plain-text, reviewable, diffable, and versionable.
- **Progressive interactivity:** a book should remain useful when JavaScript, runtime access, or network services are unavailable.

## Project Status

TzIB is in early active development. The current repository is a v1 foundation, not a finished publishing platform.

Implemented foundation work includes:

- TypeScript workspace packages for the core architecture.
- TzMD parsing for frontmatter, headings, paragraphs, code fences, math blocks, inline math, links, citations, glossary terms, references, callouts, checkpoints, graph embeds, and lab embeds.
- AST and compiler passes for headings, equation numbering, references, graph/lab asset validation, diagnostics, and search text.
- Static HTML rendering with theme-generated CSS.
- Print-ready HTML/CSS export for PDF pipelines.
- Algebraic graph parsing, validation, expression evaluation, sampling, and SVG snapshot rendering.
- Lab manifest parsing, validation, starter-file extraction, and basic rendered lab UI.
- Normalized runtime protocol and guarded JavaScript execution.
- CLI commands for initialization, build, dev server, validation, export, packaging, unpacking, and lab testing.

Planned or adapter-stage work includes:

- Binary PDF generation through a PDF engine adapter.
- Production Python, SQL, WASM, and remote runtime adapters.
- Richer accessibility audits and link checking.
- Deeper citation, bibliography, glossary, and macro systems.
- More complete interactive SVG authoring and animation workflows.
- Documentation, examples, and compatibility fixtures for the `.tzx` package format.

## Roadmap

- **v0.1 foundation:** package boundaries, parser, AST, compiler, HTML renderer, theme tokens, CLI templates, graph and lab manifests.
- **Parser and AST:** stricter TzMD grammar, source maps, diagnostics, references, citations, glossary, and macro support.
- **Compiler and HTML renderer:** book-level content graph, navigation, search, static fallbacks, and interactive island hydration.
- **Math and equations:** robust macro expansion, equation references, numbering configuration, and print behavior.
- **SVG and algebraic graphs:** richer graph types, semantic diagram parts, controls, animation, snapshots, and accessibility metadata.
- **Labs and runtime protocol:** checkpoints, persistence, normalized outputs, client-side adapters, and optional remote execution.
- **PDF export:** pagination, headers, footers, page numbers, static replacements, and binary PDF adapter integration.
- **`.tzx` packaging:** stable manifest, validation, packaging, unpacking, reproducible artifacts, and compatibility tests.
- **Docs and examples:** complete author guide, format specs, example books, and contribution-oriented test fixtures.

## Contributing

Contributions are welcome across code, specs, examples, tests, documentation, accessibility, and design review. Good contribution areas include:

- parser and compiler diagnostics;
- renderer behavior and static fallbacks;
- graph, SVG, controls, and animation primitives;
- lab manifests and runtime adapters;
- export behavior for HTML, print, PDF, and packages;
- accessibility audits and keyboard interaction tests;
- example books and fixture projects;
- RFCs for format, runtime, package, and component changes.

Start with [CONTRIBUTING.md](CONTRIBUTING.md). Please also follow the [Code of Conduct](CODE_OF_CONDUCT.md) and use issues, discussions, or RFC-style proposals for larger design changes.

## Security

Security issues should be reported responsibly. See [SECURITY.md](SECURITY.md) for the current reporting guidance.

Runtime execution is a core security boundary for TzIB. The current JavaScript runtime blocks a small set of dangerous globals and dynamic execution features, but it should not be treated as a production sandbox for untrusted code without further isolation.

## License

TzIB is licensed under the [Apache License 2.0](LICENSE).

## Built by Dataztlán

TzIB is initiated and maintained by **Dataztlán** as part of its work on open tools for technical education, scientific computing, interactive publishing, and accessible learning infrastructure.
