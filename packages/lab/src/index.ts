import { createDiagnostic, type TzibDiagnostic } from "@tzib/ast";
import { asString, isRecord, parseTzibData, type TzibAccessMetadata } from "@tzib/manifest";

export interface TzibLabFile {
  path: string;
  editable: boolean;
  hidden: boolean;
  starter?: string;
  content?: string;
}

export interface TzibLabTask {
  id: string;
  title: string;
  instructions: string;
  check?: {
    type: "js-test" | "manual" | string;
    file?: string;
  };
}

export interface TzibLabHint {
  id: string;
  text: string;
}

export interface TzibLabSolution {
  visibility: "hidden" | "after-checkpoint" | "always";
  files: Array<{
    path: string;
    content: string;
  }>;
}

export interface TzibLabSpec {
  id: string;
  title: string;
  description?: string;
  mode: "inline" | "fullscreen";
  estimatedTime?: string;
  access: TzibAccessMetadata;
  runtime: {
    default: "javascript" | "python" | "sql" | string;
  };
  layout: {
    type: "single" | "split" | string;
    instructions?: "left" | "right" | "top";
    workspace?: "left" | "right" | "bottom";
  };
  files: TzibLabFile[];
  tasks: TzibLabTask[];
  hints: TzibLabHint[];
  solution?: TzibLabSolution;
}

export interface LabValidationResult {
  diagnostics: TzibDiagnostic[];
}

export function parseLabSpec(source: string): TzibLabSpec {
  const data = parseTzibData(source);
  const record = isRecord(data) ? data : {};

  return {
    id: asString(record.id, "lab"),
    title: asString(record.title, asString(record.id, "Lab")),
    ...(typeof record.description === "string" ? { description: record.description } : {}),
    mode: record.mode === "fullscreen" ? "fullscreen" : "inline",
    ...(typeof record.estimatedTime === "string" ? { estimatedTime: record.estimatedTime } : {}),
    access: coerceAccess(record.access),
    runtime: coerceRuntime(record.runtime),
    layout: coerceLayout(record.layout),
    files: coerceFiles(record.files),
    tasks: coerceTasks(record.tasks),
    hints: coerceHints(record.hints),
    ...(isRecord(record.solution) ? { solution: coerceSolution(record.solution) } : {})
  };
}

export function validateLabSpec(spec: TzibLabSpec): LabValidationResult {
  const diagnostics: TzibDiagnostic[] = [];

  if (!spec.id) {
    diagnostics.push(createDiagnostic("TZIB-LAB-002", "error", "Lab is missing an id."));
  }

  if (!spec.title) {
    diagnostics.push(createDiagnostic("TZIB-LAB-003", "error", `Lab "${spec.id}" is missing a title.`));
  }

  if (spec.files.length === 0) {
    diagnostics.push(createDiagnostic("TZIB-LAB-004", "warning", `Lab "${spec.id}" has no files.`));
  }

  const filePaths = new Set(spec.files.map((file) => file.path));
  for (const file of spec.files) {
    if (!file.path) {
      diagnostics.push(createDiagnostic("TZIB-LAB-005", "error", `Lab "${spec.id}" contains a file without a path.`));
    }

    if (file.hidden && file.editable) {
      diagnostics.push(
        createDiagnostic("TZIB-LAB-006", "warning", `Hidden lab file "${file.path}" is also editable.`)
      );
    }
  }

  for (const task of spec.tasks) {
    if (!task.id) {
      diagnostics.push(createDiagnostic("TZIB-LAB-007", "error", `Lab "${spec.id}" contains a task without an id.`));
    }

    if (task.check?.file && !filePaths.has(task.check.file)) {
      diagnostics.push(
        createDiagnostic(
          "TZIB-LAB-008",
          "error",
          `Task "${task.id}" checks missing file "${task.check.file}".`
        )
      );
    }
  }

  if (spec.runtime.default !== "javascript") {
    diagnostics.push(
      createDiagnostic(
        "TZIB-RUNTIME-001",
        "info",
        `Runtime "${spec.runtime.default}" is declared as an adapter interface in v1.`
      )
    );
  }

  return { diagnostics };
}

export function starterFiles(spec: TzibLabSpec): Record<string, string> {
  return Object.fromEntries(spec.files.map((file) => [file.path, file.starter ?? file.content ?? ""]));
}

function coerceAccess(value: unknown): TzibAccessMetadata {
  const record = isRecord(value) ? value : {};
  const visibility = record.visibility;
  return {
    visibility:
      visibility === "registered" || visibility === "restricted" || visibility === "private" ? visibility : "public",
    ...(Array.isArray(record.requires)
      ? { requires: record.requires.filter((item): item is string => typeof item === "string") }
      : {})
  };
}

function coerceRuntime(value: unknown): TzibLabSpec["runtime"] {
  const record = isRecord(value) ? value : {};
  return {
    default: asString(record.default, "javascript")
  };
}

function coerceLayout(value: unknown): TzibLabSpec["layout"] {
  const record = isRecord(value) ? value : {};
  return {
    type: asString(record.type, "single"),
    ...(typeof record.instructions === "string" ? { instructions: record.instructions as "left" | "right" | "top" } : {}),
    ...(typeof record.workspace === "string" ? { workspace: record.workspace as "left" | "right" | "bottom" } : {})
  };
}

function coerceFiles(value: unknown): TzibLabFile[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(isRecord).map((record) => ({
    path: asString(record.path),
    editable: typeof record.editable === "boolean" ? record.editable : true,
    hidden: typeof record.hidden === "boolean" ? record.hidden : false,
    ...(typeof record.starter === "string" ? { starter: record.starter } : {}),
    ...(typeof record.content === "string" ? { content: record.content } : {})
  }));
}

function coerceTasks(value: unknown): TzibLabTask[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(isRecord).map((record, index) => ({
    id: asString(record.id, `task-${index + 1}`),
    title: asString(record.title, `Task ${index + 1}`),
    instructions: asString(record.instructions),
    ...withOptional("check", isRecord(record.check) ? coerceCheck(record.check) : undefined)
  }));
}

function coerceCheck(record: Record<string, unknown>): TzibLabTask["check"] {
  return {
    type: asString(record.type, "manual"),
    ...(typeof record.file === "string" ? { file: record.file } : {})
  };
}

function coerceHints(value: unknown): TzibLabHint[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(isRecord).map((record, index) => ({
    id: asString(record.id, `hint-${index + 1}`),
    text: asString(record.text)
  }));
}

function coerceSolution(record: Record<string, unknown>): TzibLabSolution {
  return {
    visibility:
      record.visibility === "always" || record.visibility === "hidden" || record.visibility === "after-checkpoint"
        ? record.visibility
        : "hidden",
    files: Array.isArray(record.files)
      ? record.files.filter(isRecord).map((file) => ({
          path: asString(file.path),
          content: asString(file.content)
        }))
      : []
  };
}

function withOptional<K extends string, V>(key: K, value: V | undefined): { [P in K]?: V } {
  return value === undefined ? {} : { [key]: value } as { [P in K]?: V };
}
