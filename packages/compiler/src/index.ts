import {
  collectInlineText,
  createDiagnostic,
  visitBlocks,
  type GraphEmbedBlock,
  type LabEmbedBlock,
  type MathBlock,
  type TzibBlock,
  type TzibDiagnostic,
  type TzibDocument,
  type TzibInline
} from "@tzib/ast";
import { parseGraphSpec, validateGraphSpec, type TzibGraphSpec } from "@tzib/math-graph";
import { parseLabSpec, validateLabSpec, type TzibLabSpec } from "@tzib/lab";

export interface CompileDocumentOptions {
  chapterNumber?: number;
  readAsset?: (src: string, kind: "graph" | "lab" | "asset") => string | undefined;
  staticAccessMode?: "public" | "private";
}

export interface CompiledHeading {
  id: string;
  depth: number;
  text: string;
}

export interface CompiledEquation {
  label?: string;
  number: string;
  value: string;
}

export interface CompiledGraph {
  src: string;
  embed: GraphEmbedBlock;
  spec?: TzibGraphSpec;
}

export interface CompiledLab {
  src: string;
  embed: LabEmbedBlock;
  spec?: TzibLabSpec;
}

export interface CompiledDocument {
  document: TzibDocument;
  headings: CompiledHeading[];
  equations: CompiledEquation[];
  graphs: CompiledGraph[];
  labs: CompiledLab[];
  diagnostics: TzibDiagnostic[];
  searchText: string;
}

export interface CompileBookOptions extends CompileDocumentOptions {
  title?: string;
}

export interface CompiledBook {
  title: string;
  chapters: CompiledDocument[];
  diagnostics: TzibDiagnostic[];
}

export function compileDocument(document: TzibDocument, options: CompileDocumentOptions = {}): CompiledDocument {
  const diagnostics = [...document.diagnostics];
  const numbered = cloneAndNumberBlocks(document.blocks, options.chapterNumber);
  const compiledDocument: TzibDocument = {
    ...document,
    blocks: numbered.blocks,
    diagnostics
  };

  const headings: CompiledHeading[] = [];
  const equations: CompiledEquation[] = numbered.equations;
  const references = new Map<string, string>();
  const graphs: CompiledGraph[] = [];
  const labs: CompiledLab[] = [];

  visitBlocks(compiledDocument.blocks, (block) => {
    if (block.type === "heading") {
      headings.push({
        id: block.id,
        depth: block.depth,
        text: block.text
      });
      references.set(block.id, block.text);
    }

    if (block.type === "mathBlock" && block.label && block.number) {
      references.set(block.label, `Equation ${block.number}`);
    }
  });

  visitInlines(compiledDocument.blocks, (inline) => {
    if (inline.type !== "reference") {
      return;
    }

    const label = references.get(inline.target);
    if (label) {
      inline.resolvedLabel = label;
      return;
    }

    diagnostics.push(
      createDiagnostic("TZIB-REF-001", "warning", `Reference "${inline.raw}" could not be resolved.`, {
        hint: "Check that the referenced heading, figure, graph, lab, or equation label exists."
      })
    );
  });

  visitBlocks(compiledDocument.blocks, (block) => {
    if (block.type === "graphEmbed") {
      graphs.push(resolveGraph(block, diagnostics, options));
    }

    if (block.type === "labEmbed") {
      labs.push(resolveLab(block, diagnostics, options));
    }
  });

  return {
    document: compiledDocument,
    headings,
    equations,
    graphs,
    labs,
    diagnostics,
    searchText: collectSearchText(compiledDocument.blocks)
  };
}

export function compileBook(documents: TzibDocument[], options: CompileBookOptions = {}): CompiledBook {
  const chapters = documents.map((document, index) =>
    compileDocument(document, {
      ...options,
      chapterNumber: options.chapterNumber ?? index + 1
    })
  );

  return {
    title: options.title ?? "Untitled TzIB Book",
    chapters,
    diagnostics: chapters.flatMap((chapter) => chapter.diagnostics)
  };
}

function cloneAndNumberBlocks(blocks: readonly TzibBlock[], chapterNumber: number | undefined): {
  blocks: TzibBlock[];
  equations: CompiledEquation[];
} {
  const equations: CompiledEquation[] = [];
  let equationIndex = 0;

  const cloneBlock = (block: TzibBlock): TzibBlock => {
    if (block.type === "mathBlock") {
      equationIndex += 1;
      const number = chapterNumber ? `${chapterNumber}.${equationIndex}` : `${equationIndex}`;
      const cloned: MathBlock = {
        ...block,
        number
      };
      equations.push({
        ...(cloned.label ? { label: cloned.label } : {}),
        number,
        value: cloned.value
      });
      return cloned;
    }

    if (block.type === "callout" || block.type === "component" || block.type === "checkpoint") {
      return {
        ...block,
        children: block.children.map(cloneBlock)
      } as TzibBlock;
    }

    if (block.type === "heading" || block.type === "paragraph") {
      return {
        ...block,
        children: cloneInline(block.children)
      };
    }

    if (block.type === "figure") {
      return {
        ...block,
        ...(block.caption ? { caption: cloneInline(block.caption) } : {})
      };
    }

    return { ...block };
  };

  return {
    blocks: blocks.map(cloneBlock),
    equations
  };
}

function cloneInline(nodes: readonly TzibInline[]): TzibInline[] {
  return nodes.map((node): TzibInline => {
    if ("children" in node) {
      return {
        ...node,
        children: cloneInline(node.children)
      } as TzibInline;
    }

    return { ...node };
  });
}

function resolveGraph(
  embed: GraphEmbedBlock,
  diagnostics: TzibDiagnostic[],
  options: CompileDocumentOptions
): CompiledGraph {
  if (!embed.src) {
    diagnostics.push(createDiagnostic("TZIB-GRAPH-001", "error", "MathGraph embed is missing a src attribute."));
    return { src: "", embed };
  }

  const source = options.readAsset?.(embed.src, "graph");
  if (source === undefined) {
    diagnostics.push(
      createDiagnostic("TZIB-ASSET-002", "error", `Graph "${embed.src}" does not exist or could not be read.`, {
        hint: "Graph embeds must point to a .tzgraph.yml file included in the book."
      })
    );
    return { src: embed.src, embed };
  }

  const spec = parseGraphSpec(source);
  diagnostics.push(...validateGraphSpec(spec).diagnostics);
  return { src: embed.src, embed, spec };
}

function resolveLab(embed: LabEmbedBlock, diagnostics: TzibDiagnostic[], options: CompileDocumentOptions): CompiledLab {
  if (!embed.src) {
    diagnostics.push(createDiagnostic("TZIB-LAB-001", "error", "Lab embed is missing a src attribute."));
    return { src: "", embed };
  }

  const source = options.readAsset?.(embed.src, "lab");
  if (source === undefined) {
    diagnostics.push(
      createDiagnostic("TZIB-ASSET-003", "error", `Lab "${embed.src}" does not exist or could not be read.`, {
        hint: "Lab embeds must point to a .tzlab.yml file included in the book."
      })
    );
    return { src: embed.src, embed };
  }

  const spec = parseLabSpec(source);
  const validation = validateLabSpec(spec);
  diagnostics.push(...validation.diagnostics);

  if (options.staticAccessMode !== "private" && spec.access?.visibility === "restricted") {
    diagnostics.push(
      createDiagnostic(
        "TZIB-ACCESS-001",
        "error",
        `Restricted lab "${spec.id}" cannot be bundled into a public static build without an access adapter.`,
        {
          hint: "Exclude restricted content from static output or configure a backend access adapter."
        }
      )
    );
  }

  return { src: embed.src, embed, spec };
}

function visitInlines(blocks: readonly TzibBlock[], visitor: (inline: TzibInline) => void): void {
  const visitInline = (inline: TzibInline): void => {
    visitor(inline);
    if ("children" in inline) {
      for (const child of inline.children) {
        visitInline(child);
      }
    }
  };

  visitBlocks(blocks, (block) => {
    if (block.type === "heading" || block.type === "paragraph") {
      for (const child of block.children) {
        visitInline(child);
      }
    }

    if (block.type === "figure" && block.caption) {
      for (const child of block.caption) {
        visitInline(child);
      }
    }
  });
}

function collectSearchText(blocks: readonly TzibBlock[]): string {
  const values: string[] = [];
  visitBlocks(blocks, (block) => {
    if (block.type === "heading") {
      values.push(block.text);
    }

    if (block.type === "paragraph") {
      values.push(collectInlineText(block.children));
    }

    if (block.type === "mathBlock") {
      values.push(block.value);
    }
  });

  return values.join("\n");
}
