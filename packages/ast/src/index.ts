export type TzibNodeKind =
  | "document"
  | "heading"
  | "paragraph"
  | "codeBlock"
  | "mathBlock"
  | "component"
  | "callout"
  | "figure"
  | "graphEmbed"
  | "labEmbed"
  | "checkpoint"
  | "thematicBreak";

export type DiagnosticSeverity = "error" | "warning" | "info";

export interface SourcePosition {
  file?: string;
  line: number;
  column: number;
}

export interface SourceRange {
  start: SourcePosition;
  end?: SourcePosition;
}

export interface TzibDiagnostic {
  code: string;
  severity: DiagnosticSeverity;
  message: string;
  range?: SourceRange;
  hint?: string;
  details?: Record<string, unknown>;
}

export type FrontmatterValue =
  | string
  | number
  | boolean
  | null
  | FrontmatterValue[]
  | { [key: string]: FrontmatterValue };

export type Frontmatter = Record<string, FrontmatterValue>;

export interface TzibDocument {
  type: "document";
  sourcePath?: string;
  frontmatter: Frontmatter;
  blocks: TzibBlock[];
  diagnostics: TzibDiagnostic[];
}

export type TzibBlock =
  | HeadingBlock
  | ParagraphBlock
  | CodeBlock
  | MathBlock
  | ComponentBlock
  | CalloutBlock
  | FigureBlock
  | GraphEmbedBlock
  | LabEmbedBlock
  | CheckpointBlock
  | ThematicBreakBlock;

export interface BaseBlock {
  type: TzibNodeKind;
  range?: SourceRange;
}

export interface HeadingBlock extends BaseBlock {
  type: "heading";
  depth: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
  id: string;
  children: TzibInline[];
}

export interface ParagraphBlock extends BaseBlock {
  type: "paragraph";
  children: TzibInline[];
}

export interface CodeBlock extends BaseBlock {
  type: "codeBlock";
  language?: string;
  meta?: string;
  value: string;
}

export interface MathBlock extends BaseBlock {
  type: "mathBlock";
  value: string;
  label?: string;
  number?: string;
  accessibleText?: string;
}

export interface ComponentBlock extends BaseBlock {
  type: "component";
  name: string;
  props: Record<string, string | number | boolean>;
  children: TzibBlock[];
}

export interface CalloutBlock extends BaseBlock {
  type: "callout";
  calloutType: string;
  title?: string;
  children: TzibBlock[];
}

export interface FigureBlock extends BaseBlock {
  type: "figure";
  src: string;
  alt?: string;
  caption?: TzibInline[];
  id?: string;
}

export interface GraphEmbedBlock extends BaseBlock {
  type: "graphEmbed";
  src: string;
  id?: string;
  title?: string;
}

export interface LabEmbedBlock extends BaseBlock {
  type: "labEmbed";
  src: string;
  id?: string;
  title?: string;
}

export interface CheckpointBlock extends BaseBlock {
  type: "checkpoint";
  id: string;
  children: TzibBlock[];
}

export interface ThematicBreakBlock extends BaseBlock {
  type: "thematicBreak";
}

export type TzibInline =
  | TextInline
  | EmphasisInline
  | StrongInline
  | CodeInline
  | LinkInline
  | ImageInline
  | MathInline
  | ReferenceInline
  | CitationInline
  | GlossaryTermInline;

export interface TextInline {
  type: "text";
  value: string;
}

export interface EmphasisInline {
  type: "emphasis";
  children: TzibInline[];
}

export interface StrongInline {
  type: "strong";
  children: TzibInline[];
}

export interface CodeInline {
  type: "code";
  value: string;
}

export interface LinkInline {
  type: "link";
  href: string;
  children: TzibInline[];
}

export interface ImageInline {
  type: "image";
  src: string;
  alt: string;
}

export interface MathInline {
  type: "inlineMath";
  value: string;
  accessibleText?: string;
}

export interface ReferenceInline {
  type: "reference";
  target: string;
  raw: string;
  resolvedLabel?: string;
}

export interface CitationInline {
  type: "citation";
  key: string;
  raw: string;
}

export interface GlossaryTermInline {
  type: "glossaryTerm";
  term: string;
  label: string;
}

export interface TzibAccessMetadata {
  visibility: "public" | "registered" | "restricted" | "private";
  requires?: string[];
}

export function createDiagnostic(
  code: string,
  severity: DiagnosticSeverity,
  message: string,
  options: Omit<TzibDiagnostic, "code" | "severity" | "message"> = {}
): TzibDiagnostic {
  return {
    code,
    severity,
    message,
    ...options
  };
}

export function text(value: string): TextInline {
  return { type: "text", value };
}

export function collectInlineText(nodes: readonly TzibInline[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case "text":
        case "code":
        case "inlineMath":
          return node.value;
        case "reference":
          return node.resolvedLabel ?? node.raw;
        case "citation":
          return node.raw;
        case "glossaryTerm":
          return node.label;
        case "image":
          return node.alt;
        case "emphasis":
        case "strong":
        case "link":
          return collectInlineText(node.children);
      }
    })
    .join("");
}

export function slugify(value: string): string {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug.length > 0 ? slug : "section";
}

export function visitBlocks(
  blocks: readonly TzibBlock[],
  visitor: (block: TzibBlock) => void
): void {
  for (const block of blocks) {
    visitor(block);
    if (block.type === "component" || block.type === "callout" || block.type === "checkpoint") {
      visitBlocks(block.children, visitor);
    }
  }
}

export function visitInlines(
  blocks: readonly TzibBlock[],
  visitor: (inline: TzibInline) => void
): void {
  const visitInlineChildren = (inline: TzibInline): void => {
    visitor(inline);
    if ("children" in inline) {
      for (const child of inline.children) {
        visitInlineChildren(child);
      }
    }
  };

  visitBlocks(blocks, (block) => {
    if (block.type === "heading" || block.type === "paragraph") {
      for (const child of block.children) {
        visitInlineChildren(child);
      }
    }

    if (block.type === "figure" && block.caption) {
      for (const child of block.caption) {
        visitInlineChildren(child);
      }
    }
  });
}
