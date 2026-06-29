#!/usr/bin/env node
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { compileDocument, type CompiledDocument } from "@tzib/compiler";
import { renderPrintHtml } from "@tzib/export-pdf";
import { parseLabSpec, starterFiles, validateLabSpec } from "@tzib/lab";
import { createTzxManifest, defaultProjectConfig, stringifyTzibData, type TzibProjectConfig } from "@tzib/manifest";
import { parseTzmd } from "@tzib/parser";
import { renderHtmlDocument } from "@tzib/renderer-html";
import { createJavaScriptRuntime } from "@tzib/runtime-js";
import { defaultTheme, parseTheme } from "@tzib/theme";

type CommandHandler = (args: string[]) => Promise<void> | void;

interface ProjectBuild {
  config: TzibProjectConfig;
  compiled: CompiledDocument[];
}

const commands: Record<string, CommandHandler> = {
  init: commandInit,
  build: commandBuild,
  dev: commandDev,
  preview: commandDev,
  validate: commandValidate,
  "check-links": commandCheckLinks,
  "check-a11y": commandCheckA11y,
  export: commandExport,
  package: commandPackage,
  unpack: commandUnpack,
  add: commandAdd,
  lab: commandLab,
  clean: commandClean,
  help: () => printHelp()
};

async function main(): Promise<void> {
  const [command = "help", ...args] = process.argv.slice(2);
  const handler = commands[command];
  if (!handler) {
    throw new Error(`Unknown command "${command}". Run "tzib help".`);
  }

  await handler(args);
}

function commandInit(args: string[]): void {
  const target = args.find((arg) => !arg.startsWith("-")) ?? "my-tzib-book";
  const template = readFlag(args, "--template") ?? "minimal";
  const root = path.resolve(process.cwd(), target);
  if (fs.existsSync(root) && fs.readdirSync(root).length > 0) {
    throw new Error(`Refusing to initialize into non-empty directory: ${root}`);
  }

  fs.mkdirSync(root, { recursive: true });
  writeTemplate(root, template);
  console.log(`Created ${template} TzIB book at ${root}`);
}

function commandBuild(): void {
  const build = buildProject(process.cwd());
  const outDir = path.resolve(process.cwd(), "dist");
  fs.mkdirSync(outDir, { recursive: true });

  build.compiled.forEach((compiled, index) => {
    const rendered = renderHtmlDocument(compiled, {
      title: String(compiled.document.frontmatter.title ?? build.config.book.title),
      theme: loadTheme(process.cwd(), build.config)
    });
    const fileName = index === 0 ? "index.html" : `chapter-${index + 1}.html`;
    fs.writeFileSync(path.join(outDir, fileName), rendered.html);
    fs.writeFileSync(path.join(outDir, "style.css"), rendered.css);
    fs.writeFileSync(path.join(outDir, "search-index.json"), JSON.stringify(rendered.searchIndex, null, 2));
  });

  reportDiagnostics(build.compiled.flatMap((compiled) => compiled.diagnostics));
  console.log(`Built ${build.compiled.length} chapter(s) to ${outDir}`);
}

function commandValidate(): void {
  const build = buildProject(process.cwd());
  const diagnostics = build.compiled.flatMap((compiled) => compiled.diagnostics);
  reportDiagnostics(diagnostics);
  const errors = diagnostics.filter((diagnostic) => diagnostic.severity === "error");
  if (errors.length > 0) {
    process.exitCode = 1;
  } else {
    console.log("TzIB validation passed.");
  }
}

function commandCheckLinks(): void {
  commandValidate();
}

function commandCheckA11y(): void {
  commandValidate();
}

function commandExport(args: string[]): void {
  const target = args[0] ?? "html";
  if (target === "html") {
    commandBuild();
    return;
  }

  if (target !== "pdf") {
    throw new Error(`Unsupported export target "${target}".`);
  }

  const build = buildProject(process.cwd());
  const outDir = path.resolve(process.cwd(), "dist");
  fs.mkdirSync(outDir, { recursive: true });
  const first = build.compiled[0];
  if (!first) {
    throw new Error("No chapters found to export.");
  }

  const exported = renderPrintHtml(first, {
    title: build.config.book.title,
    theme: loadTheme(process.cwd(), build.config)
  });
  fs.writeFileSync(path.join(outDir, "print.html"), exported.html);
  fs.writeFileSync(path.join(outDir, "print.css"), exported.css);
  reportDiagnostics(build.compiled.flatMap((compiled) => compiled.diagnostics));
  for (const note of exported.notes) {
    console.log(note);
  }

  console.log(`Wrote print-ready PDF HTML to ${path.join(outDir, "print.html")}`);
}

function commandPackage(): void {
  const build = buildProject(process.cwd());
  const outDir = path.resolve(process.cwd(), "dist", "book.tzx");
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(outDir, "content"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "assets"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "graphs"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "controls"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "animations"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "labs"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "theme"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "data"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "references"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "exports"), { recursive: true });

  const contentRoot = path.resolve(process.cwd(), build.config.content?.root ?? "./book");
  if (fs.existsSync(contentRoot)) {
    fs.cpSync(contentRoot, path.join(outDir, "content"), { recursive: true });
  }

  const manifest = createTzxManifest(build.config);
  fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
  reportDiagnostics(build.compiled.flatMap((compiled) => compiled.diagnostics));
  console.log(`Created structured .tzx package at ${outDir}`);
}

function commandUnpack(args: string[]): void {
  const source = path.resolve(process.cwd(), args[0] ?? "dist/book.tzx");
  const target = path.resolve(process.cwd(), args[1] ?? "unpacked-book");
  if (!fs.existsSync(source)) {
    throw new Error(`Package does not exist: ${source}`);
  }

  fs.rmSync(target, { recursive: true, force: true });
  fs.cpSync(source, target, { recursive: true });
  console.log(`Unpacked ${source} to ${target}`);
}

function commandAdd(args: string[]): void {
  const kind = args[0];
  if (kind === "graph") {
    writeFileIfMissing(path.resolve(process.cwd(), "line-explorer.tzgraph.yml"), algebraGraphTemplate());
    console.log("Added line-explorer.tzgraph.yml");
    return;
  }

  if (kind === "lab") {
    writeFileIfMissing(path.resolve(process.cwd(), "hello-runtime.tzlab.yml"), labTemplate());
    console.log("Added hello-runtime.tzlab.yml");
    return;
  }

  if (kind === "theme") {
    writeFileIfMissing(path.resolve(process.cwd(), "tzib.theme.yml"), themeTemplate());
    console.log("Added tzib.theme.yml");
    return;
  }

  throw new Error('Usage: tzib add graph|lab|theme');
}

async function commandLab(args: string[]): Promise<void> {
  if (args[0] !== "test") {
    throw new Error("Usage: tzib lab test ./path/to/lab.tzlab.yml");
  }

  const labPath = path.resolve(process.cwd(), args[1] ?? "");
  const spec = parseLabSpec(fs.readFileSync(labPath, "utf8"));
  const validation = validateLabSpec(spec);
  reportDiagnostics(validation.diagnostics);

  const jsTasks = spec.tasks.filter((task) => task.check?.type === "js-test" && task.check.file);
  const runtime = createJavaScriptRuntime({ timeoutMs: 1000 });
  for (const task of jsTasks) {
    const files = starterFiles(spec);
    const source = files[task.check?.file ?? ""] ?? "";
    const result = await runtime.execute({
      id: task.id,
      source,
      language: "javascript",
      mode: "lab-session",
      files
    });
    console.log(`${task.id}: ${result.ok ? "passed" : "failed"}`);
    for (const output of result.outputs) {
      if ("value" in output) {
        console.log(output.value);
      }
    }
  }
}

function commandClean(): void {
  fs.rmSync(path.resolve(process.cwd(), "dist"), { recursive: true, force: true });
  console.log("Removed dist.");
}

function commandDev(): void {
  commandBuild();
  const root = path.resolve(process.cwd(), "dist");
  const port = Number(process.env.PORT ?? 5173);
  const server = http.createServer((request, response) => {
    const requestUrl = new URL(request.url ?? "/", `http://127.0.0.1:${port}`);
    const filePath = path.join(root, requestUrl.pathname === "/" ? "index.html" : requestUrl.pathname);
    if (!filePath.startsWith(root) || !fs.existsSync(filePath)) {
      response.statusCode = 404;
      response.end("Not found");
      return;
    }

    response.setHeader("content-type", contentType(filePath));
    response.end(fs.readFileSync(filePath));
  });
  server.listen(port, "127.0.0.1", () => {
    console.log(`TzIB dev server running at http://127.0.0.1:${port}`);
  });
}

function buildProject(root: string): ProjectBuild {
  const config = loadProjectConfig(root);
  const contentRoot = path.resolve(root, config.content?.root ?? "./book");
  const files = findFiles(contentRoot, [".tzmd", ".tzmdx"]);
  const compiled = files.map((file, index) => {
    const source = fs.readFileSync(file, "utf8");
    const document = parseTzmd(source, { sourcePath: path.relative(root, file) });
    return compileDocument(document, {
      chapterNumber: index + 1,
      staticAccessMode: "public",
      readAsset: (src, kind) => {
        const resolved = path.resolve(path.dirname(file), src);
        if (!fs.existsSync(resolved)) {
          return undefined;
        }

        if (kind === "graph" && !resolved.endsWith(".tzgraph.yml")) {
          return undefined;
        }

        if (kind === "lab" && !resolved.endsWith(".tzlab.yml")) {
          return undefined;
        }

        return fs.readFileSync(resolved, "utf8");
      }
    });
  });

  return { config, compiled };
}

function loadProjectConfig(root: string): TzibProjectConfig {
  const jsonPath = path.join(root, "tzib.config.json");
  if (fs.existsSync(jsonPath)) {
    return JSON.parse(fs.readFileSync(jsonPath, "utf8")) as TzibProjectConfig;
  }

  return defaultProjectConfig(path.basename(root));
}

function loadTheme(root: string, config: TzibProjectConfig) {
  const themePath = config.theme?.tokens ? path.resolve(root, config.theme.tokens) : path.resolve(root, "theme", "tzib.theme.yml");
  if (fs.existsSync(themePath)) {
    return parseTheme(fs.readFileSync(themePath, "utf8"));
  }

  return defaultTheme;
}

function findFiles(root: string, extensions: string[]): string[] {
  if (!fs.existsSync(root)) {
    return [];
  }

  const results: string[] = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const fullPath = path.join(root, entry.name);
    if (entry.isDirectory()) {
      results.push(...findFiles(fullPath, extensions));
    } else if (extensions.some((extension) => entry.name.endsWith(extension))) {
      results.push(fullPath);
    }
  }

  return results.sort();
}

function reportDiagnostics(diagnostics: readonly { code: string; severity: string; message: string; hint?: string }[]): void {
  for (const diagnostic of diagnostics) {
    const label = diagnostic.severity.toUpperCase();
    console.log(`${label} ${diagnostic.code}: ${diagnostic.message}`);
    if (diagnostic.hint) {
      console.log(`  ${diagnostic.hint}`);
    }
  }
}

function writeTemplate(root: string, template: string): void {
  const config = defaultProjectConfig(template === "algebra" ? "Interactive Algebra" : "My TzIB Book");
  fs.mkdirSync(path.join(root, "book"), { recursive: true });
  fs.mkdirSync(path.join(root, "theme"), { recursive: true });
  fs.writeFileSync(path.join(root, "package.json"), JSON.stringify({ name: path.basename(root), type: "module", private: true }, null, 2));
  fs.writeFileSync(path.join(root, "tzib.config.json"), JSON.stringify(config, null, 2));
  fs.writeFileSync(path.join(root, "tzib.config.ts"), configTsTemplate());
  fs.writeFileSync(path.join(root, "theme", "tzib.theme.yml"), themeTemplate());

  if (template === "algebra") {
    fs.mkdirSync(path.join(root, "book", "01-introduction", "graphs"), { recursive: true });
    fs.mkdirSync(path.join(root, "book", "01-introduction", "labs"), { recursive: true });
    fs.writeFileSync(path.join(root, "book", "index.tzmd"), bookIndexTemplate("Interactive Algebra"));
    fs.writeFileSync(path.join(root, "book", "01-introduction", "index.tzmd"), algebraChapterTemplate());
    fs.writeFileSync(path.join(root, "book", "01-introduction", "graphs", "line-explorer.tzgraph.yml"), algebraGraphTemplate());
    fs.writeFileSync(path.join(root, "book", "01-introduction", "labs", "hello-runtime.tzlab.yml"), labTemplate());
    return;
  }

  fs.writeFileSync(path.join(root, "book", "index.tzmd"), minimalChapterTemplate());
}

function writeFileIfMissing(filePath: string, content: string): void {
  if (fs.existsSync(filePath)) {
    throw new Error(`File already exists: ${filePath}`);
  }

  fs.writeFileSync(filePath, content);
}

function readFlag(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function contentType(filePath: string): string {
  if (filePath.endsWith(".html")) {
    return "text/html; charset=utf-8";
  }

  if (filePath.endsWith(".css")) {
    return "text/css; charset=utf-8";
  }

  if (filePath.endsWith(".json")) {
    return "application/json; charset=utf-8";
  }

  return "application/octet-stream";
}

function printHelp(): void {
  console.log(`TzIB commands:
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
  tzib clean`);
}

function configTsTemplate(): string {
  return `import { defineConfig } from "@tzib/core"

export default defineConfig({
  book: {
    title: "My TzIB Book",
    language: "en"
  },
  content: {
    root: "./book",
    assets: ["./public"]
  }
})
`;
}

function minimalChapterTemplate(): string {
  return `---
title: Welcome
description: A minimal TzIB book.
order: 1
---

# Welcome

This is a TzIB book with inline math $y = mx + b$ and a numbered equation.

$$
y = mx + b
$$ {#eq-linear}

As shown in @eq-linear, equations can be referenced from text.

<Callout type="idea" title="Book first">
TzIB starts with calm reading and adds interactivity where it helps.
</Callout>
`;
}

function bookIndexTemplate(title: string): string {
  return `---
title: ${title}
description: A TzIB example book.
order: 0
---

# ${title}

Start with the introduction chapter to explore math, graphs, and labs.
`;
}

function algebraChapterTemplate(): string {
  return `---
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

When $m > 0$, the line rises from left to right. When $m < 0$, it falls.

<Callout type="idea" title="Main idea">
The slope is a rate of change. It tells you how much $y$ changes when $x$ increases by one unit.
</Callout>

<Lab src="./labs/hello-runtime.tzlab.yml" />
`;
}

function algebraGraphTemplate(): string {
  return `id: line-explorer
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
    style:
      stroke: "var(--tzib-accent)"
      strokeWidth: 3
controls:
  - type: slider
    parameter: m
    label: Slope
    showValue: true
  - type: slider
    parameter: b
    label: Y-intercept
    showValue: true
dynamicText:
  - when: "m > 0"
    text: "The line rises from left to right."
accessibility:
  label: "Interactive Cartesian graph of y equals m x plus b."
  description: "Two sliders control the slope and y-intercept of a line."
  keyboard: true
  dataTable: true
  reducedMotionFallback: true
`;
}

function labTemplate(): string {
  return `id: hello-runtime
title: Hello Runtime
description: Edit the message and run the JavaScript cell.
mode: inline
estimatedTime: 5m
access:
  visibility: public
runtime:
  default: javascript
layout:
  type: split
  instructions: left
  workspace: right
files:
  - path: hello.js
    editable: true
    starter: |
      const message = "Hello from TzIB"
      console.log(message)
tasks:
  - id: run-message
    title: Run the message
    instructions: |
      Run the starter file and inspect the output.
    check:
      type: js-test
      file: hello.js
hints:
  - id: hint-1
    text: The console output appears in the lab output panel.
solution:
  visibility: after-checkpoint
  files:
    - path: hello.js
      content: |
        console.log("Hello from TzIB")
`;
}

function themeTemplate(): string {
  return stringifyTzibData({
    id: "technical-manual",
    typography: {
      body: {
        family: "Source Serif 4, Charter, Georgia, serif",
        size: "18px",
        lineHeight: 1.72,
        weight: 400
      },
      ui: {
        family: "Inter, ui-sans-serif, system-ui, sans-serif",
        size: "15px",
        weight: 500
      },
      heading: {
        family: "Inter, ui-sans-serif, system-ui, sans-serif",
        weight: 750,
        letterSpacing: "0"
      },
      code: {
        family: "JetBrains Mono, ui-monospace, SFMono-Regular, monospace",
        size: "0.92em"
      }
    },
    colors: {
      background: "#FFFDF8",
      text: "#171717",
      muted: "#5F6368",
      accent: "#315C7C",
      calloutBackground: "#F3EFE4",
      codeBackground: "#F6F2EA",
      grid: "rgba(23, 23, 23, 0.16)"
    },
    layout: {
      contentWidth: "760px",
      wideWidth: "1120px",
      marginNotes: true,
      figureRadius: "8px",
      chapterOpening: "editorial"
    }
  });
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
