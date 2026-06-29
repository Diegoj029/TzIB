import { collectInlineText, type TzibBlock, type TzibInline } from "@tzib/ast";
import type { CompiledDocument } from "@tzib/compiler";
import { renderMath } from "@tzib/math";
import { renderGraphSvg, type TzibGraphSpec } from "@tzib/math-graph";
import { compileThemeCss, defaultTheme, type TzibTheme } from "@tzib/theme";

export interface RenderHtmlOptions {
  title?: string;
  theme?: TzibTheme;
  includeDocumentShell?: boolean;
  mode?: "reader" | "print";
}

export interface RenderedHtmlDocument {
  html: string;
  css: string;
  searchIndex: Array<{
    title: string;
    href: string;
    text: string;
  }>;
}

export function renderHtmlDocument(compiled: CompiledDocument, options: RenderHtmlOptions = {}): RenderedHtmlDocument {
  const title = options.title ?? String(compiled.document.frontmatter.title ?? "Untitled TzIB Chapter");
  const css = compileThemeCss(options.theme ?? defaultTheme);
  const body = renderDocumentBody(compiled, title);
  const html =
    options.includeDocumentShell === false
      ? body
      : `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="generator" content="TzIB">
  <style>${css}</style>
</head>
<body>
${body}
</body>
</html>`;

  return {
    html,
    css,
    searchIndex: createSearchIndex(compiled)
  };
}

export function renderDocumentBody(compiled: CompiledDocument, title?: string): string {
  const toc = compiled.headings
    .map((heading) => `<li class="tzib-toc-depth-${heading.depth}"><a href="#${escapeAttribute(heading.id)}">${escapeHtml(heading.text)}</a></li>`)
    .join("\n");
  const blocks = compiled.document.blocks.map((block) => renderBlock(block, compiled)).join("\n");

  return `<main class="tzib-reader">
  <div class="tzib-shell">
    <nav class="tzib-toc" aria-label="Table of contents">
      <strong>${escapeHtml(title ?? "Contents")}</strong>
      <ol>${toc}</ol>
    </nav>
    <article class="tzib-chapter">
${blocks}
    </article>
  </div>
</main>`;
}

export function renderBlock(block: TzibBlock, compiled: CompiledDocument): string {
  switch (block.type) {
    case "heading":
      return `<h${block.depth} id="${escapeAttribute(block.id)}">${renderInlines(block.children)}</h${block.depth}>`;
    case "paragraph":
      return `<p>${renderInlines(block.children)}</p>`;
    case "codeBlock":
      return `<figure class="tzib-code-block"><button class="tzib-button" type="button" data-copy-code>Copy</button><pre class="tzib-code"><code${block.language ? ` class="language-${escapeAttribute(block.language)}"` : ""}>${escapeHtml(block.value)}</code></pre></figure>`;
    case "mathBlock":
      return renderMath(block.value, {
        display: true,
        ...(block.number ? { number: block.number } : {}),
        ...(block.label ? { label: block.label } : {})
      }).html;
    case "callout":
      return `<aside class="tzib-callout tzib-callout-${escapeAttribute(block.calloutType)}">${block.title ? `<strong>${escapeHtml(block.title)}</strong>` : ""}${block.children.map((child) => renderBlock(child, compiled)).join("\n")}</aside>`;
    case "figure":
      return `<figure class="tzib-figure"${block.id ? ` id="${escapeAttribute(block.id)}"` : ""}><img src="${escapeAttribute(block.src)}" alt="${escapeAttribute(block.alt ?? "")}">${block.caption ? `<figcaption>${renderInlines(block.caption)}</figcaption>` : ""}</figure>`;
    case "graphEmbed":
      return renderGraphEmbed(block.src, compiled);
    case "labEmbed":
      return renderLabEmbed(block.src, compiled);
    case "checkpoint":
      return `<section class="tzib-checkpoint" id="${escapeAttribute(block.id)}"><strong>Checkpoint</strong>${block.children.map((child) => renderBlock(child, compiled)).join("\n")}</section>`;
    case "component":
      return `<section class="tzib-component" data-component="${escapeAttribute(block.name)}">${block.children.map((child) => renderBlock(child, compiled)).join("\n")}</section>`;
    case "thematicBreak":
      return "<hr>";
  }
}

export function renderInlines(nodes: readonly TzibInline[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case "text":
          return escapeHtml(node.value);
        case "code":
          return `<code>${escapeHtml(node.value)}</code>`;
        case "inlineMath":
          return renderMath(node.value).html;
        case "emphasis":
          return `<em>${renderInlines(node.children)}</em>`;
        case "strong":
          return `<strong>${renderInlines(node.children)}</strong>`;
        case "link":
          return `<a href="${escapeAttribute(node.href)}">${renderInlines(node.children)}</a>`;
        case "image":
          return `<img src="${escapeAttribute(node.src)}" alt="${escapeAttribute(node.alt)}">`;
        case "reference":
          return `<a class="tzib-reference" href="#${escapeAttribute(node.target)}">${escapeHtml(node.resolvedLabel ?? node.raw)}</a>`;
        case "citation":
          return `<span class="tzib-citation" data-citation="${escapeAttribute(node.key)}">${escapeHtml(node.raw)}</span>`;
        case "glossaryTerm":
          return `<dfn data-glossary-term="${escapeAttribute(node.term)}">${escapeHtml(node.label)}</dfn>`;
      }
    })
    .join("");
}

function renderGraphEmbed(src: string, compiled: CompiledDocument): string {
  const graph = compiled.graphs.find((candidate) => candidate.src === src);
  if (!graph?.spec) {
    return `<aside class="tzib-graph tzib-graph-fallback"><strong>Interactive graph unavailable.</strong><p class="tzib-muted">${escapeHtml(src)}</p></aside>`;
  }

  const spec = graph.spec;
  const controls = spec.controls.map((control) => renderGraphControl(control, spec)).join("\n");
  const dynamicText = spec.dynamicText.map((item) => `<p class="tzib-muted" data-when="${escapeAttribute(item.when)}">${escapeHtml(item.text)}</p>`).join("\n");

  return `<section class="tzib-graph" id="${escapeAttribute(spec.id)}" data-tzib-graph="${escapeAttribute(spec.id)}">
  <header>
    <strong>${escapeHtml(spec.title)}</strong>
    ${spec.description ? `<p class="tzib-muted">${escapeHtml(spec.description)}</p>` : ""}
  </header>
  ${renderGraphSvg(spec)}
  <div class="tzib-graph-controls">${controls}</div>
  <div class="tzib-graph-dynamic-text">${dynamicText}</div>
  <noscript><p>Interactive controls require JavaScript. The static graph snapshot is shown above.</p></noscript>
</section>`;
}

function renderGraphControl(control: TzibGraphSpec["controls"][number], spec: TzibGraphSpec): string {
  const parameter = control.parameter ? spec.parameters[control.parameter] : undefined;
  const label = control.label ?? parameter?.label ?? control.parameter ?? control.type;

  if (control.type === "slider" && control.parameter && parameter) {
    return `<label class="tzib-control"><span>${escapeHtml(label)}</span><input type="range" min="${parameter.min}" max="${parameter.max}" step="${parameter.step}" value="${parameter.value}" data-parameter="${escapeAttribute(control.parameter)}"><output>${parameter.value}</output></label>`;
  }

  if (control.type === "toggle") {
    return `<label class="tzib-control"><span>${escapeHtml(label)}</span><input type="checkbox" data-parameter="${escapeAttribute(control.parameter ?? label)}"><output>off</output></label>`;
  }

  return `<div class="tzib-control"><span>${escapeHtml(label)}</span><span class="tzib-muted">${escapeHtml(control.type)}</span></div>`;
}

function renderLabEmbed(src: string, compiled: CompiledDocument): string {
  const lab = compiled.labs.find((candidate) => candidate.src === src);
  if (!lab?.spec) {
    return `<aside class="tzib-lab"><strong>Lab unavailable.</strong><p class="tzib-muted">${escapeHtml(src)}</p></aside>`;
  }

  const spec = lab.spec;
  const editable = spec.files.filter((file) => file.editable && !file.hidden);
  const fileTabs = editable.map((file) => `<option value="${escapeAttribute(file.path)}">${escapeHtml(file.path)}</option>`).join("");
  const first = editable[0];
  const tasks = spec.tasks
    .map((task) => `<li><strong>${escapeHtml(task.title)}</strong><p>${escapeHtml(task.instructions)}</p></li>`)
    .join("");
  const hints = spec.hints.map((hint) => `<details><summary>Hint</summary><p>${escapeHtml(hint.text)}</p></details>`).join("");

  return `<section class="tzib-lab" id="${escapeAttribute(spec.id)}" data-tzib-lab="${escapeAttribute(spec.id)}">
  <header>
    <strong>${escapeHtml(spec.title)}</strong>
    ${spec.description ? `<p class="tzib-muted">${escapeHtml(spec.description)}</p>` : ""}
  </header>
  <ol>${tasks}</ol>
  <label>File<select>${fileTabs}</select></label>
  <textarea spellcheck="false">${escapeHtml(first?.starter ?? first?.content ?? "")}</textarea>
  <div>
    <button class="tzib-button" type="button" data-run-lab>Run</button>
    <button class="tzib-button" type="button" data-check-lab>Check</button>
    <button class="tzib-button" type="button" data-reset-lab>Reset</button>
  </div>
  <output class="tzib-lab-output" aria-live="polite"></output>
  ${hints}
  <noscript><p>Lab execution requires JavaScript. Instructions and starter files are available above.</p></noscript>
</section>`;
}

function createSearchIndex(compiled: CompiledDocument): RenderedHtmlDocument["searchIndex"] {
  return compiled.headings.map((heading) => ({
    title: heading.text,
    href: `#${heading.id}`,
    text: compiled.searchText
  }));
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttribute(value: string): string {
  return escapeHtml(value).replace(/'/g, "&#39;");
}
