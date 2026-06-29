import {
  createDiagnostic,
  slugify,
  text,
  type CalloutBlock,
  type CheckpointBlock,
  type ComponentBlock,
  type FigureBlock,
  type Frontmatter,
  type FrontmatterValue,
  type GraphEmbedBlock,
  type HeadingBlock,
  type LabEmbedBlock,
  type MathBlock,
  type ParagraphBlock,
  type SourceRange,
  type TzibBlock,
  type TzibDiagnostic,
  type TzibDocument,
  type TzibInline
} from "@tzib/ast";

export interface ParseTzmdOptions {
  sourcePath?: string;
}

export function parseTzmd(source: string, options: ParseTzmdOptions = {}): TzibDocument {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const diagnostics: TzibDiagnostic[] = [];
  const frontmatter: Frontmatter = {};
  const blocks: TzibBlock[] = [];
  let index = 0;

  if (lines[0]?.trim() === "---") {
    index = 1;
    const frontmatterLines: string[] = [];
    while (index < lines.length && lines[index]?.trim() !== "---") {
      frontmatterLines.push(lines[index] ?? "");
      index += 1;
    }

    if (lines[index]?.trim() === "---") {
      Object.assign(frontmatter, parseFrontmatter(frontmatterLines.join("\n")));
      index += 1;
    } else {
      diagnostics.push(
        createDiagnostic("TZIB-PARSE-001", "error", "Frontmatter starts with --- but does not close.", {
          range: lineRange(options.sourcePath, 1)
        })
      );
    }
  }

  while (index < lines.length) {
    const line = lines[index] ?? "";
    const trimmed = line.trim();
    const lineNumber = index + 1;

    if (trimmed.length === 0) {
      index += 1;
      continue;
    }

    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      const depth = heading[1]?.length as HeadingBlock["depth"];
      const rawText = (heading[2] ?? "").trim();
      blocks.push({
        type: "heading",
        depth,
        text: rawText.replace(/\s+\{#[^}]+\}\s*$/, ""),
        id: explicitId(rawText) ?? slugify(rawText),
        children: parseInline(rawText.replace(/\s+\{#[^}]+\}\s*$/, "")),
        range: lineRange(options.sourcePath, lineNumber)
      });
      index += 1;
      continue;
    }

    if (isThematicBreak(trimmed)) {
      blocks.push({
        type: "thematicBreak",
        range: lineRange(options.sourcePath, lineNumber)
      });
      index += 1;
      continue;
    }

    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      const fence = trimmed.slice(0, 3);
      const info = trimmed.slice(3).trim();
      const [language, ...meta] = info.split(/\s+/).filter(Boolean);
      index += 1;
      const value: string[] = [];
      while (index < lines.length && !(lines[index] ?? "").trim().startsWith(fence)) {
        value.push(lines[index] ?? "");
        index += 1;
      }

      if (index >= lines.length) {
        diagnostics.push(
          createDiagnostic("TZIB-PARSE-002", "error", "Code fence is not closed.", {
            range: lineRange(options.sourcePath, lineNumber)
          })
        );
      } else {
        index += 1;
      }

      blocks.push({
        type: "codeBlock",
        ...(language ? { language } : {}),
        ...(meta.length > 0 ? { meta: meta.join(" ") } : {}),
        value: value.join("\n"),
        range: lineRange(options.sourcePath, lineNumber)
      });
      continue;
    }

    if (trimmed === "$$") {
      blocks.push(parseMathBlock(lines, index, options, diagnostics));
      index = advancePastMathBlock(lines, index);
      continue;
    }

    const selfClosing = /^<([A-Z][A-Za-z0-9]*)\s*([^>]*)\/>\s*$/.exec(trimmed);
    if (selfClosing) {
      blocks.push(parseSelfClosingComponent(selfClosing[1] ?? "Component", parseProps(selfClosing[2] ?? ""), lineNumber, options));
      index += 1;
      continue;
    }

    const opening = /^<([A-Z][A-Za-z0-9]*)\s*([^>]*)>\s*$/.exec(trimmed);
    if (opening) {
      const name = opening[1] ?? "Component";
      const props = parseProps(opening[2] ?? "");
      const body: string[] = [];
      index += 1;
      while (index < lines.length && (lines[index] ?? "").trim() !== `</${name}>`) {
        body.push(lines[index] ?? "");
        index += 1;
      }

      if (index >= lines.length) {
        diagnostics.push(
          createDiagnostic("TZIB-PARSE-003", "error", `Component <${name}> is not closed.`, {
            range: lineRange(options.sourcePath, lineNumber)
          })
        );
      } else {
        index += 1;
      }

      const childDocument = parseTzmd(body.join("\n"), options);
      diagnostics.push(...childDocument.diagnostics);
      blocks.push(parseBlockComponent(name, props, childDocument.blocks, lineNumber, options));
      continue;
    }

    const paragraphLines = [trimmed];
    index += 1;
    while (index < lines.length && !isBlockStart(lines[index] ?? "")) {
      const next = (lines[index] ?? "").trim();
      if (next.length === 0) {
        break;
      }

      paragraphLines.push(next);
      index += 1;
    }

    blocks.push({
      type: "paragraph",
      children: parseInline(paragraphLines.join(" ")),
      range: lineRange(options.sourcePath, lineNumber)
    } satisfies ParagraphBlock);
  }

  return {
    type: "document",
    ...(options.sourcePath ? { sourcePath: options.sourcePath } : {}),
    frontmatter,
    blocks,
    diagnostics
  };
}

export function parseInline(source: string): TzibInline[] {
  const nodes: TzibInline[] = [];
  let index = 0;

  const pushText = (value: string): void => {
    if (value.length > 0) {
      const previous = nodes[nodes.length - 1];
      if (previous?.type === "text") {
        previous.value += value;
      } else {
        nodes.push(text(value));
      }
    }
  };

  while (index < source.length) {
    const rest = source.slice(index);

    if (rest.startsWith("![") && rest.includes("](")) {
      const parsed = parseImage(rest);
      if (parsed) {
        nodes.push(parsed.node);
        index += parsed.length;
        continue;
      }
    }

    if (rest.startsWith("[[") && rest.includes("]]")) {
      const end = rest.indexOf("]]");
      const body = rest.slice(2, end);
      const parts = body.split("|");
      const term = parts[0] ?? "";
      const label = parts[1] ?? term;
      nodes.push({
        type: "glossaryTerm",
        term: term.trim(),
        label: label.trim()
      });
      index += end + 2;
      continue;
    }

    if (rest.startsWith("[") && rest.includes("](")) {
      const parsed = parseLink(rest);
      if (parsed) {
        nodes.push(parsed.node);
        index += parsed.length;
        continue;
      }
    }

    if (rest.startsWith("`")) {
      const end = rest.indexOf("`", 1);
      if (end > 0) {
        nodes.push({
          type: "code",
          value: rest.slice(1, end)
        });
        index += end + 1;
        continue;
      }
    }

    if (rest.startsWith("**")) {
      const end = rest.indexOf("**", 2);
      if (end > 1) {
        nodes.push({
          type: "strong",
          children: parseInline(rest.slice(2, end))
        });
        index += end + 2;
        continue;
      }
    }

    if (rest.startsWith("*")) {
      const end = rest.indexOf("*", 1);
      if (end > 0) {
        nodes.push({
          type: "emphasis",
          children: parseInline(rest.slice(1, end))
        });
        index += end + 1;
        continue;
      }
    }

    if (rest.startsWith("$") && !rest.startsWith("$$")) {
      const end = rest.indexOf("$", 1);
      if (end > 0) {
        nodes.push({
          type: "inlineMath",
          value: rest.slice(1, end)
        });
        index += end + 1;
        continue;
      }
    }

    const texReference = /^\\ref\{([^}]+)\}/.exec(rest);
    if (texReference?.[1]) {
      nodes.push({
        type: "reference",
        target: texReference[1].replace(/^eq:/, "eq-"),
        raw: texReference[0]
      });
      index += texReference[0].length;
      continue;
    }

    const atToken = /^@([A-Za-z0-9_:.:-]+)/.exec(rest);
    if (atToken?.[1]) {
      const raw = atToken[0];
      const key = atToken[1];
      if (/^(eq|fig|figure|tbl|table|sec|chapter|ch|lab|graph)[-:]/.test(key)) {
        nodes.push({
          type: "reference",
          target: key.replace(/^eq:/, "eq-"),
          raw
        });
      } else {
        nodes.push({
          type: "citation",
          key,
          raw
        });
      }

      index += raw.length;
      continue;
    }

    const next = findNextInlineSpecial(source, index + 1);
    pushText(source.slice(index, next));
    index = next;
  }

  return nodes;
}

function parseMathBlock(
  lines: string[],
  startIndex: number,
  options: ParseTzmdOptions,
  diagnostics: TzibDiagnostic[]
): MathBlock {
  const startLine = startIndex + 1;
  let index = startIndex + 1;
  const value: string[] = [];
  let label: string | undefined;

  while (index < lines.length) {
    const line = lines[index] ?? "";
    if (line.trim().startsWith("$$")) {
      label = explicitId(line.trim());
      break;
    }

    value.push(line);
    index += 1;
  }

  if (index >= lines.length) {
    diagnostics.push(
      createDiagnostic("TZIB-PARSE-004", "error", "Math block is not closed.", {
        range: lineRange(options.sourcePath, startLine)
      })
    );
  }

  return {
    type: "mathBlock",
    value: value.join("\n").trim(),
    ...(label ? { label } : {}),
    range: lineRange(options.sourcePath, startLine)
  };
}

function advancePastMathBlock(lines: string[], startIndex: number): number {
  let index = startIndex + 1;
  while (index < lines.length && !(lines[index] ?? "").trim().startsWith("$$")) {
    index += 1;
  }

  return Math.min(index + 1, lines.length);
}

function parseSelfClosingComponent(
  name: string,
  props: Record<string, string | number | boolean>,
  lineNumber: number,
  options: ParseTzmdOptions
): TzibBlock {
  if (name === "MathGraph") {
    return {
      type: "graphEmbed",
      src: String(props.src ?? ""),
      ...(typeof props.id === "string" ? { id: props.id } : {}),
      ...(typeof props.title === "string" ? { title: props.title } : {}),
      range: lineRange(options.sourcePath, lineNumber)
    } satisfies GraphEmbedBlock;
  }

  if (name === "Lab") {
    return {
      type: "labEmbed",
      src: String(props.src ?? ""),
      ...(typeof props.id === "string" ? { id: props.id } : {}),
      ...(typeof props.title === "string" ? { title: props.title } : {}),
      range: lineRange(options.sourcePath, lineNumber)
    } satisfies LabEmbedBlock;
  }

  if (name === "Figure") {
    return {
      type: "figure",
      src: String(props.src ?? ""),
      ...(typeof props.alt === "string" ? { alt: props.alt } : {}),
      ...(typeof props.id === "string" ? { id: props.id } : {}),
      ...(typeof props.caption === "string" ? { caption: parseInline(props.caption) } : {}),
      range: lineRange(options.sourcePath, lineNumber)
    } satisfies FigureBlock;
  }

  return {
    type: "component",
    name,
    props,
    children: [],
    range: lineRange(options.sourcePath, lineNumber)
  } satisfies ComponentBlock;
}

function parseBlockComponent(
  name: string,
  props: Record<string, string | number | boolean>,
  children: TzibBlock[],
  lineNumber: number,
  options: ParseTzmdOptions
): TzibBlock {
  if (name === "Callout") {
    return {
      type: "callout",
      calloutType: String(props.type ?? "note"),
      ...(typeof props.title === "string" ? { title: props.title } : {}),
      children,
      range: lineRange(options.sourcePath, lineNumber)
    } satisfies CalloutBlock;
  }

  if (name === "Checkpoint") {
    return {
      type: "checkpoint",
      id: String(props.id ?? `checkpoint-${lineNumber}`),
      children,
      range: lineRange(options.sourcePath, lineNumber)
    } satisfies CheckpointBlock;
  }

  return {
    type: "component",
    name,
    props,
    children,
    range: lineRange(options.sourcePath, lineNumber)
  } satisfies ComponentBlock;
}

function parseFrontmatter(source: string): Frontmatter {
  const data: Frontmatter = {};
  for (const line of source.split("\n")) {
    const match = /^([A-Za-z0-9_.-]+):\s*(.*)$/.exec(line.trim());
    if (!match?.[1]) {
      continue;
    }

    data[match[1]] = parseFrontmatterValue(match[2] ?? "");
  }

  return data;
}

function parseFrontmatterValue(value: string): FrontmatterValue {
  const trimmed = value.trim();
  if (trimmed === "true") {
    return true;
  }

  if (trimmed === "false") {
    return false;
  }

  if (trimmed === "null") {
    return null;
  }

  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }

  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    const body = trimmed.slice(1, -1).trim();
    return body.length === 0 ? [] : body.split(",").map((item) => parseFrontmatterValue(item.trim()));
  }

  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1);
  }

  return trimmed;
}

function parseProps(source: string): Record<string, string | number | boolean> {
  const props: Record<string, string | number | boolean> = {};
  const pattern = /([A-Za-z_:][-A-Za-z0-9_:]*)=(?:"([^"]*)"|'([^']*)'|\{([^}]+)\})/g;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(source)) !== null) {
    const key = match[1];
    const value = match[2] ?? match[3] ?? match[4] ?? "";
    if (key) {
      props[key] = coerceProp(value);
    }
  }

  for (const bare of source.replace(pattern, "").trim().split(/\s+/).filter(Boolean)) {
    props[bare] = true;
  }

  return props;
}

function coerceProp(value: string): string | number | boolean {
  const trimmed = value.trim();
  if (trimmed === "true") {
    return true;
  }

  if (trimmed === "false") {
    return false;
  }

  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }

  return trimmed;
}

function parseImage(source: string): { node: TzibInline; length: number } | undefined {
  const match = /^!\[([^\]]*)\]\(([^)]+)\)/.exec(source);
  if (!match?.[2]) {
    return undefined;
  }

  return {
    node: {
      type: "image",
      alt: match[1] ?? "",
      src: match[2]
    },
    length: match[0].length
  };
}

function parseLink(source: string): { node: TzibInline; length: number } | undefined {
  const match = /^\[([^\]]+)\]\(([^)]+)\)/.exec(source);
  if (!match?.[2]) {
    return undefined;
  }

  return {
    node: {
      type: "link",
      href: match[2],
      children: parseInline(match[1] ?? "")
    },
    length: match[0].length
  };
}

function isBlockStart(line: string): boolean {
  const trimmed = line.trim();
  return (
    trimmed.length === 0 ||
    trimmed === "$$" ||
    trimmed.startsWith("```") ||
    trimmed.startsWith("~~~") ||
    /^#{1,6}\s+/.test(line) ||
    /^<([A-Z][A-Za-z0-9]*)\b/.test(trimmed) ||
    isThematicBreak(trimmed)
  );
}

function isThematicBreak(trimmed: string): boolean {
  return trimmed === "---" || trimmed === "***" || trimmed === "___";
}

function explicitId(value: string): string | undefined {
  const match = /\{#([^}]+)\}\s*$/.exec(value);
  return match?.[1];
}

function findNextInlineSpecial(source: string, start: number): number {
  const candidates = ["![", "[[", "[", "`", "**", "*", "$", "\\ref{", "@"]
    .map((needle) => source.indexOf(needle, start))
    .filter((position) => position >= 0);
  return candidates.length === 0 ? source.length : Math.min(...candidates);
}

function lineRange(file: string | undefined, line: number): SourceRange {
  const start = {
    ...(file ? { file } : {}),
    line,
    column: 1
  };

  return { start };
}
