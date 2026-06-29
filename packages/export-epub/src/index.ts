import type { CompiledDocument } from "@tzib/compiler";

export interface EpubExportManifest {
  title: string;
  chapters: Array<{ title: string; href: string }>;
  status: "adapter-required";
}

export function createEpubManifest(title: string, chapters: CompiledDocument[]): EpubExportManifest {
  return {
    title,
    chapters: chapters.map((chapter, index) => ({
      title: String(chapter.document.frontmatter.title ?? `Chapter ${index + 1}`),
      href: index === 0 ? "index.xhtml" : `chapter-${index + 1}.xhtml`
    })),
    status: "adapter-required"
  };
}
