import type { CompiledDocument } from "@tzib/compiler";
import { renderDocumentBody } from "@tzib/renderer-html";
import { compileThemeCss, defaultTheme, type TzibTheme } from "@tzib/theme";

export interface PdfExportOptions {
  title?: string;
  theme?: TzibTheme;
  page?: {
    size?: string;
    margin?: {
      top?: string;
      bottom?: string;
      inner?: string;
      outer?: string;
    };
  };
  header?: {
    left?: string;
    right?: string;
  };
  footer?: {
    center?: string;
  };
}

export interface PrintHtmlExport {
  html: string;
  css: string;
  notes: string[];
}

export function renderPrintHtml(compiled: CompiledDocument, options: PdfExportOptions = {}): PrintHtmlExport {
  const title = options.title ?? String(compiled.document.frontmatter.title ?? "Untitled TzIB Chapter");
  const pageCss = compilePageCss(options);
  const css = `${compileThemeCss(options.theme ?? defaultTheme)}\n${pageCss}`;
  const notes = [
    "PDF export currently emits print-ready HTML/CSS. A PDF engine adapter can render this artifact to a binary PDF.",
    "Interactive components include static snapshots and fallback notes."
  ];

  return {
    css,
    notes,
    html: `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} - Print</title>
  <style>${css}</style>
</head>
<body class="tzib-print">
  <section class="tzib-title-page">
    <h1>${escapeHtml(title)}</h1>
  </section>
${renderDocumentBody(compiled, title)}
</body>
</html>`
  };
}

export function compilePageCss(options: PdfExportOptions = {}): string {
  const size = options.page?.size ?? "Letter";
  const margin = options.page?.margin ?? {};
  const top = margin.top ?? "22mm";
  const outer = margin.outer ?? "18mm";
  const bottom = margin.bottom ?? "24mm";
  const inner = margin.inner ?? "24mm";

  return `@page {
  size: ${size};
  margin: ${top} ${outer} ${bottom} ${inner};
}

.tzib-title-page {
  min-height: 80vh;
  display: grid;
  align-content: center;
}

.tzib-title-page h1 {
  font-size: 2.8rem;
}

.tzib-print .tzib-chapter h1 {
  break-before: page;
}

.tzib-print .tzib-figure,
.tzib-print .tzib-graph,
.tzib-print .tzib-equation,
.tzib-print .tzib-lab {
  break-inside: avoid;
}

.tzib-print .tzib-graph::after,
.tzib-print .tzib-lab::after {
  content: " Interactive version available in HTML output.";
  display: block;
  color: var(--tzib-muted);
  font-family: var(--tzib-ui-family);
  font-size: 0.88rem;
}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
