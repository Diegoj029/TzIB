export interface TzibAccessMetadata {
  visibility: "public" | "registered" | "restricted" | "private";
  requires?: string[];
}

export interface TzibBookMetadata {
  title: string;
  subtitle?: string;
  author?: string;
  language?: string;
  license?: string;
  baseUrl?: string;
}

export interface TzibProjectConfig {
  book: TzibBookMetadata;
  content?: {
    root?: string;
    glossary?: string;
    bibliography?: string;
    macros?: string;
    assets?: string[];
  };
  math?: {
    renderer?: "tzib-math" | string;
    numbering?: {
      equations?: boolean;
      byChapter?: boolean;
    };
    macros?: Record<string, string>;
  };
  graphs?: Record<string, unknown>;
  theme?: {
    tokens?: string;
    allowReaderThemeToggle?: boolean;
    allowPerBookBranding?: boolean;
  };
  labs?: {
    enabled?: boolean;
    defaultMode?: "inline" | "fullscreen";
    persistLocalProgress?: boolean;
    allowReset?: boolean;
  };
  export?: {
    html?: Record<string, unknown>;
    pdf?: Record<string, unknown>;
  };
  access?: TzibAccessMetadata;
}

export interface TzxManifest {
  format: "tzx";
  version: string;
  book: {
    title: string;
    language?: string;
  };
  entry: string;
  assets: string[];
  graphs: string[];
  labs: string[];
  theme?: string;
  createdAt?: string;
}

export function defineConfig<T extends TzibProjectConfig>(config: T): T {
  return config;
}

export function defaultProjectConfig(title = "Untitled TzIB Book"): TzibProjectConfig {
  return {
    book: {
      title,
      language: "en"
    },
    content: {
      root: "./book",
      assets: ["./public"]
    },
    math: {
      renderer: "tzib-math",
      numbering: {
        equations: true,
        byChapter: true
      }
    },
    labs: {
      enabled: true,
      defaultMode: "inline",
      persistLocalProgress: true,
      allowReset: true
    },
    export: {
      html: {
        enabled: true,
        interactive: true,
        seo: true
      },
      pdf: {
        enabled: true
      }
    }
  };
}

export function createTzxManifest(config: TzibProjectConfig, entry = "content/index.tzmd"): TzxManifest {
  return {
    format: "tzx",
    version: "1.0.0",
    book: {
      title: config.book.title,
      ...(config.book.language ? { language: config.book.language } : {})
    },
    entry,
    assets: [],
    graphs: [],
    labs: [],
    ...(config.theme?.tokens ? { theme: config.theme.tokens } : {}),
    createdAt: new Date().toISOString()
  };
}

interface ParsedLine {
  indent: number;
  text: string;
  raw: string;
  number: number;
}

export function parseTzibData(source: string): unknown {
  const trimmed = source.trim();
  if (trimmed.length === 0) {
    return {};
  }

  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return JSON.parse(trimmed) as unknown;
  }

  const lines = source
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((raw, index): ParsedLine | undefined => {
      const withoutRightSpace = raw.replace(/[ \t]+$/g, "");
      const text = withoutRightSpace.trimStart();
      if (text.length === 0 || text.startsWith("#")) {
        return undefined;
      }

      const indent = withoutRightSpace.length - text.length;
      return {
        indent,
        text,
        raw: withoutRightSpace,
        number: index + 1
      };
    })
    .filter((line): line is ParsedLine => Boolean(line));

  let index = 0;

  const parseBlock = (indent: number): unknown => {
    const line = lines[index];
    if (!line || line.indent < indent) {
      return {};
    }

    if (line.text.startsWith("- ")) {
      return parseSequence(line.indent);
    }

    return parseMap(line.indent);
  };

  const parseMap = (indent: number): Record<string, unknown> => {
    const object: Record<string, unknown> = {};

    while (index < lines.length) {
      const line = lines[index];
      if (!line || line.indent < indent) {
        break;
      }

      if (line.indent > indent) {
        break;
      }

      if (line.text.startsWith("- ")) {
        break;
      }

      const pair = splitKeyValue(line.text);
      if (!pair) {
        index += 1;
        continue;
      }

      const [key, rawValue] = pair;
      const value = rawValue.trim();

      if (isBlockScalar(value)) {
        object[key] = collectBlockScalar(line.indent, value.startsWith(">"));
        continue;
      }

      index += 1;

      if (value.length === 0) {
        const next = lines[index];
        object[key] = next && next.indent > line.indent ? parseBlock(next.indent) : {};
      } else {
        object[key] = parseScalar(value);
      }
    }

    return object;
  };

  const parseSequence = (indent: number): unknown[] => {
    const list: unknown[] = [];

    while (index < lines.length) {
      const line = lines[index];
      if (!line || line.indent < indent || line.indent > indent || !line.text.startsWith("- ")) {
        break;
      }

      const rest = line.text.slice(2).trim();
      if (rest.length === 0) {
        index += 1;
        const next = lines[index];
        list.push(next && next.indent > line.indent ? parseBlock(next.indent) : null);
        continue;
      }

      const pair = splitKeyValue(rest);
      if (!pair) {
        list.push(parseScalar(rest));
        index += 1;
        continue;
      }

      const [key, rawValue] = pair;
      const item: Record<string, unknown> = {};
      const value = rawValue.trim();

      if (isBlockScalar(value)) {
        item[key] = collectBlockScalar(line.indent, value.startsWith(">"));
      } else {
        item[key] = value.length === 0 ? {} : parseScalar(value);
        index += 1;
      }

      const next = lines[index];
      if (next && next.indent > line.indent) {
        const extra = parseBlock(next.indent);
        if (isRecord(extra)) {
          Object.assign(item, extra);
        }
      }

      list.push(item);
    }

    return list;
  };

  const collectBlockScalar = (parentIndent: number, folded: boolean): string => {
    index += 1;
    const collected: string[] = [];
    const first = lines[index];
    const contentIndent = first && first.indent > parentIndent ? first.indent : parentIndent + 2;

    while (index < lines.length) {
      const line = lines[index];
      if (!line || line.indent <= parentIndent) {
        break;
      }

      collected.push(line.raw.slice(Math.min(contentIndent, line.raw.length)));
      index += 1;
    }

    return folded ? collected.join(" ").replace(/\s+/g, " ").trim() : collected.join("\n");
  };

  return parseBlock(0);
}

export function stringifyTzibData(value: unknown, indent = 0): string {
  const pad = " ".repeat(indent);

  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (isRecord(item)) {
          const entries = Object.entries(item);
          const [firstKey, firstValue] = entries[0] ?? ["", ""];
          const firstLine = `${pad}- ${firstKey}: ${formatScalarOrEmpty(firstValue)}`;
          const rest = Object.fromEntries(entries.slice(1));
          const restText = entries.length > 1 ? `\n${stringifyTzibData(rest, indent + 2)}` : "";
          return `${firstLine}${restText}`;
        }

        return `${pad}- ${formatScalar(item)}`;
      })
      .join("\n");
  }

  if (isRecord(value)) {
    return Object.entries(value)
      .map(([key, child]) => {
        if (Array.isArray(child) || isRecord(child)) {
          return `${pad}${key}:\n${stringifyTzibData(child, indent + 2)}`;
        }

        return `${pad}${key}: ${formatScalar(child)}`;
      })
      .join("\n");
  }

  return `${pad}${formatScalar(value)}`;
}

function formatScalarOrEmpty(value: unknown): string {
  return Array.isArray(value) || isRecord(value) ? "" : formatScalar(value);
}

function formatScalar(value: unknown): string {
  if (typeof value === "string") {
    if (value.includes("\n")) {
      return `|\n${value
        .split("\n")
        .map((line) => `  ${line}`)
        .join("\n")}`;
    }

    return /^[a-zA-Z0-9_./:-]+$/.test(value) ? value : JSON.stringify(value);
  }

  if (value === null || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return JSON.stringify(value);
}

function splitKeyValue(text: string): [string, string] | undefined {
  let quote: "'" | '"' | undefined;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if ((char === "'" || char === '"') && text[i - 1] !== "\\") {
      quote = quote === char ? undefined : quote ?? char;
    }

    if (char === ":" && !quote) {
      const key = text.slice(0, i).trim();
      const value = text.slice(i + 1);
      return key.length > 0 ? [key, value] : undefined;
    }
  }

  return undefined;
}

function parseScalar(value: string): unknown {
  const trimmed = value.trim();
  if (trimmed === "true") {
    return true;
  }

  if (trimmed === "false") {
    return false;
  }

  if (trimmed === "null" || trimmed === "~") {
    return null;
  }

  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }

  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    const body = trimmed.slice(1, -1).trim();
    return body.length === 0 ? [] : splitInlineList(body).map(parseScalar);
  }

  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1);
  }

  return trimmed;
}

function splitInlineList(value: string): string[] {
  const items: string[] = [];
  let quote: "'" | '"' | undefined;
  let start = 0;

  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if ((char === "'" || char === '"') && value[i - 1] !== "\\") {
      quote = quote === char ? undefined : quote ?? char;
    }

    if (char === "," && !quote) {
      items.push(value.slice(start, i).trim());
      start = i + 1;
    }
  }

  items.push(value.slice(start).trim());
  return items;
}

function isBlockScalar(value: string): boolean {
  return value === "|" || value === "|-" || value === "|+" || value === ">" || value === ">-" || value === ">+";
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
