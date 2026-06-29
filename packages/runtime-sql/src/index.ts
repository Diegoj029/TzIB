import type { TzibRuntimeAdapter, TzibRuntimeRequest, TzibRuntimeResult } from "@tzib/runtime-core";
import { normalizeRuntimeError } from "@tzib/runtime-core";

export interface SqlRuntimeAdapterOptions {
  provider: "duckdb-wasm" | "sqlite-wasm" | "remote" | string;
}

export class SqlRuntimeAdapter implements TzibRuntimeAdapter {
  id = "tzib-runtime-sql";
  language = "sql";

  constructor(readonly options: SqlRuntimeAdapterOptions) {}

  async execute(request: TzibRuntimeRequest): Promise<TzibRuntimeResult> {
    return {
      id: request.id,
      ok: false,
      outputs: [normalizeRuntimeError(new Error("SQL execution is an optional adapter interface in v1."))],
      durationMs: 0
    };
  }
}
