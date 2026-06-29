import { isRecord, parseTzibData } from "@tzib/manifest";

export interface TzibTheme {
  id: string;
  typography: Record<string, Record<string, string | number | boolean>>;
  colors: Record<string, string>;
  layout: Record<string, string | number | boolean>;
  components?: Record<string, Record<string, string | number | boolean>>;
}

export const defaultTheme: TzibTheme = {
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
    background: "#fffdf8",
    surface: "#ffffff",
    text: "#171717",
    muted: "#5f6368",
    accent: "#315c7c",
    accentContrast: "#ffffff",
    calloutBackground: "#f3efe4",
    codeBackground: "#f6f2ea",
    border: "rgba(23, 23, 23, 0.16)",
    grid: "rgba(23, 23, 23, 0.16)"
  },
  layout: {
    contentWidth: "760px",
    wideWidth: "1120px",
    marginNotes: true,
    figureRadius: "8px",
    chapterOpening: "editorial"
  },
  components: {
    callout: {
      borderRadius: "8px",
      borderWidth: "1px"
    },
    figure: {
      captionSize: "0.92rem"
    },
    graph: {
      fontSize: 14,
      axisStrokeWidth: 1.25,
      gridOpacity: 0.2
    }
  }
};

export function parseTheme(source: string): TzibTheme {
  return mergeTheme(defaultTheme, coerceTheme(parseTzibData(source)));
}

export function mergeTheme(base: TzibTheme, override: Partial<TzibTheme>): TzibTheme {
  return {
    id: override.id ?? base.id,
    typography: mergeRecordOfRecords(base.typography, override.typography),
    colors: {
      ...base.colors,
      ...override.colors
    },
    layout: {
      ...base.layout,
      ...override.layout
    },
    components: mergeRecordOfRecords(base.components ?? {}, override.components)
  };
}

export function compileThemeCss(theme: TzibTheme = defaultTheme): string {
  const variables = flattenTheme(theme)
    .map(([name, value]) => `  --tzib-${name}: ${value};`)
    .join("\n");

  return `:root {\n${variables}\n}\n\n${baseReaderCss()}\n\n${printCss()}\n`;
}

export function flattenTheme(theme: TzibTheme): Array<[string, string]> {
  const values: Array<[string, string]> = [];

  for (const [key, value] of Object.entries(theme.colors)) {
    values.push([kebab(key), String(value)]);
  }

  for (const [group, tokens] of Object.entries(theme.typography)) {
    for (const [key, value] of Object.entries(tokens)) {
      values.push([`${kebab(group)}-${kebab(key)}`, String(value)]);
    }
  }

  for (const [key, value] of Object.entries(theme.layout)) {
    values.push([`layout-${kebab(key)}`, String(value)]);
  }

  for (const [component, tokens] of Object.entries(theme.components ?? {})) {
    for (const [key, value] of Object.entries(tokens)) {
      values.push([`${kebab(component)}-${kebab(key)}`, String(value)]);
    }
  }

  return values;
}

function coerceTheme(value: unknown): Partial<TzibTheme> {
  if (!isRecord(value)) {
    return {};
  }

  return {
    ...(typeof value.id === "string" ? { id: value.id } : {}),
    ...(isRecord(value.typography) ? { typography: coerceRecordOfRecords(value.typography) } : {}),
    ...(isRecord(value.colors) ? { colors: coerceStringRecord(value.colors) } : {}),
    ...(isRecord(value.layout) ? { layout: coercePrimitiveRecord(value.layout) } : {}),
    ...(isRecord(value.components) ? { components: coerceRecordOfRecords(value.components) } : {})
  };
}

function coerceRecordOfRecords(value: Record<string, unknown>): Record<string, Record<string, string | number | boolean>> {
  return Object.fromEntries(
    Object.entries(value)
      .filter((entry): entry is [string, Record<string, unknown>] => isRecord(entry[1]))
      .map(([key, child]) => [key, coercePrimitiveRecord(child)])
  );
}

function coerceStringRecord(value: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, child]) => typeof child === "string")
      .map(([key, child]) => [key, String(child)])
  );
}

function coercePrimitiveRecord(value: Record<string, unknown>): Record<string, string | number | boolean> {
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string | number | boolean] =>
        typeof entry[1] === "string" || typeof entry[1] === "number" || typeof entry[1] === "boolean"
    )
  );
}

function mergeRecordOfRecords<T extends string | number | boolean>(
  base: Record<string, Record<string, T>>,
  override: Record<string, Record<string, T>> | undefined
): Record<string, Record<string, T>> {
  const result: Record<string, Record<string, T>> = { ...base };
  for (const [key, value] of Object.entries(override ?? {})) {
    result[key] = {
      ...(result[key] ?? {}),
      ...value
    };
  }

  return result;
}

function kebab(value: string): string {
  return value.replace(/[A-Z]/g, (match) => `-${match.toLowerCase()}`).replace(/[^a-z0-9]+/gi, "-").toLowerCase();
}

function baseReaderCss(): string {
  return `html {
  color-scheme: light;
  background: var(--tzib-background);
  color: var(--tzib-text);
  font-family: var(--tzib-body-family);
  font-size: var(--tzib-body-size);
  line-height: var(--tzib-body-line-height);
}

body {
  margin: 0;
  background: var(--tzib-background);
}

.tzib-reader {
  min-height: 100vh;
}

.tzib-shell {
  display: grid;
  grid-template-columns: minmax(0, 18rem) minmax(0, var(--tzib-layout-content-width)) minmax(0, 1fr);
  gap: 2rem;
  max-width: var(--tzib-layout-wide-width);
  margin: 0 auto;
  padding: 2rem;
}

.tzib-toc {
  position: sticky;
  top: 1rem;
  align-self: start;
  font-family: var(--tzib-ui-family);
  font-size: 0.9rem;
}

.tzib-chapter {
  min-width: 0;
}

.tzib-chapter h1,
.tzib-chapter h2,
.tzib-chapter h3,
.tzib-chapter h4 {
  font-family: var(--tzib-heading-family);
  font-weight: var(--tzib-heading-weight);
  letter-spacing: var(--tzib-heading-letter-spacing);
  line-height: 1.12;
}

.tzib-chapter p {
  margin: 1.2rem 0;
}

.tzib-code,
.tzib-lab textarea {
  font-family: var(--tzib-code-family);
  font-size: var(--tzib-code-size);
}

.tzib-code {
  overflow-x: auto;
  padding: 1rem;
  border: 1px solid var(--tzib-border);
  border-radius: 8px;
  background: var(--tzib-code-background);
}

.tzib-callout,
.tzib-lab,
.tzib-graph {
  border: 1px solid var(--tzib-border);
  border-radius: 8px;
  background: var(--tzib-callout-background);
  padding: 1rem;
  margin: 1.5rem 0;
}

.tzib-equation {
  overflow-x: auto;
  margin: 1.5rem 0;
  padding: 0.75rem 1rem;
  border-inline-start: 3px solid var(--tzib-accent);
}

.tzib-equation-number {
  float: right;
  font-family: var(--tzib-ui-family);
  color: var(--tzib-muted);
}

.tzib-graph svg {
  display: block;
  width: 100%;
  height: auto;
}

.tzib-control {
  display: grid;
  grid-template-columns: minmax(8rem, 1fr) minmax(12rem, 2fr) 4rem;
  gap: 0.75rem;
  align-items: center;
  font-family: var(--tzib-ui-family);
  margin-top: 0.75rem;
}

.tzib-control input {
  width: 100%;
}

.tzib-lab {
  display: grid;
  gap: 1rem;
}

.tzib-lab textarea {
  width: 100%;
  min-height: 12rem;
  box-sizing: border-box;
}

.tzib-button {
  min-height: 2.5rem;
  border: 1px solid var(--tzib-accent);
  border-radius: 6px;
  color: var(--tzib-accent-contrast);
  background: var(--tzib-accent);
  font-family: var(--tzib-ui-family);
  cursor: pointer;
}

.tzib-muted {
  color: var(--tzib-muted);
}

@media (max-width: 860px) {
  .tzib-shell {
    display: block;
    padding: 1rem;
  }

  .tzib-toc {
    position: static;
    margin-bottom: 1rem;
  }

  .tzib-control {
    grid-template-columns: 1fr;
  }
}`;
}

function printCss(): string {
  return `@media print {
  @page {
    size: Letter;
    margin: 22mm 18mm 24mm 24mm;
  }

  .tzib-shell {
    display: block;
    max-width: none;
    padding: 0;
  }

  .tzib-toc {
    position: static;
  }

  .tzib-chapter h1 {
    break-before: page;
  }

  .tzib-figure,
  .tzib-graph,
  .tzib-equation,
  .tzib-lab {
    break-inside: avoid;
  }

  .tzib-button,
  .tzib-control input {
    display: none;
  }
}`;
}
