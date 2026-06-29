import type { TzibBlock, TzibDocument } from "@tzib/ast";

export interface ReactRendererAdapter {
  renderDocument(document: TzibDocument): unknown;
  renderBlock(block: TzibBlock): unknown;
}

export function createReactRendererAdapter(adapter: ReactRendererAdapter): ReactRendererAdapter {
  return adapter;
}
