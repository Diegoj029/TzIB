import type { CompiledDocument } from "@tzib/compiler";
import { renderHtmlDocument } from "@tzib/renderer-html";

export interface StaticSitePage {
  path: string;
  html: string;
}

export function renderStaticSite(documents: CompiledDocument[]): StaticSitePage[] {
  return documents.map((document, index) => ({
    path: index === 0 ? "index.html" : `chapter-${index + 1}.html`,
    html: renderHtmlDocument(document).html
  }));
}

export * from "@tzib/renderer-html";
