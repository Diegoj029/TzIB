import type { TzibRuntimeAdapter, TzibRuntimeRequest, TzibRuntimeResult } from "@tzib/runtime-core";
import { normalizeRuntimeError } from "@tzib/runtime-core";

export interface PythonRuntimeAdapterOptions {
  provider: "pyodide" | "remote" | string;
}

export class PythonRuntimeAdapter implements TzibRuntimeAdapter {
  id = "tzib-runtime-python";
  language = "python";

  constructor(readonly options: PythonRuntimeAdapterOptions) {}

  async execute(request: TzibRuntimeRequest): Promise<TzibRuntimeResult> {
    return {
      id: request.id,
      ok: false,
      outputs: [normalizeRuntimeError(new Error("Python execution is an optional adapter interface in v1."))],
      durationMs: 0
    };
  }
}
