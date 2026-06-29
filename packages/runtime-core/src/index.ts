export interface TzibColumn {
  key: string;
  label: string;
  type?: "string" | "number" | "boolean" | "date" | "json";
}

export type TzibRow = Record<string, unknown>;

export type TzibRuntimeOutput =
  | { type: "text"; value: string }
  | { type: "stderr"; value: string }
  | { type: "html"; value: string; trusted: boolean }
  | { type: "markdown"; value: string }
  | { type: "json"; value: unknown }
  | { type: "table"; columns: TzibColumn[]; rows: TzibRow[] }
  | { type: "figure"; mime: "image/svg+xml" | "image/png"; data: string }
  | { type: "plot"; spec: unknown }
  | { type: "file"; name: string; mime: string; blobRef: string }
  | { type: "checkpoint"; passed: boolean; details?: string };

export type TzibExecutionMode = "isolated" | "chapter-session" | "lab-session" | "replayable" | "server";

export interface TzibRuntimeRequest {
  id: string;
  source: string;
  language: string;
  mode: TzibExecutionMode;
  files?: Record<string, string>;
}

export interface TzibRuntimeResult {
  id: string;
  ok: boolean;
  outputs: TzibRuntimeOutput[];
  durationMs: number;
}

export interface TzibRuntimeAdapter {
  id: string;
  language: string;
  execute(request: TzibRuntimeRequest): Promise<TzibRuntimeResult>;
}

export function textOutput(value: string): TzibRuntimeOutput {
  return { type: "text", value };
}

export function stderrOutput(value: string): TzibRuntimeOutput {
  return { type: "stderr", value };
}

export function checkpointOutput(passed: boolean, details?: string): TzibRuntimeOutput {
  return {
    type: "checkpoint",
    passed,
    ...(details ? { details } : {})
  };
}

export function normalizeRuntimeError(error: unknown): TzibRuntimeOutput {
  return stderrOutput(error instanceof Error ? error.message : String(error));
}
