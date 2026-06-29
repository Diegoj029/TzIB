import type { TzibDocument } from "@tzib/ast";

export interface TzibPluginContext {
  rootDir: string;
  emitFile(path: string, content: string | Uint8Array): void;
  warn(code: string, message: string): void;
}

export interface TzibPlugin {
  name: string;
  setup?(context: TzibPluginContext): void | Promise<void>;
  transformDocument?(document: TzibDocument, context: TzibPluginContext): TzibDocument | Promise<TzibDocument>;
}

export function definePlugin(plugin: TzibPlugin): TzibPlugin {
  return plugin;
}
