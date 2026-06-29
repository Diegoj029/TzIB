import vm from "node:vm";
import {
  normalizeRuntimeError,
  textOutput,
  type TzibRuntimeAdapter,
  type TzibRuntimeOutput,
  type TzibRuntimeRequest,
  type TzibRuntimeResult
} from "@tzib/runtime-core";

export interface JavaScriptRuntimeOptions {
  timeoutMs?: number;
}

const blockedPatterns = [
  /\bimport\s*(?:\(|["'{])/,
  /\brequire\s*\(/,
  /\bfetch\s*\(/,
  /\blocalStorage\b/,
  /\bdocument\b/,
  /\bwindow\b/,
  /\bprocess\b/,
  /\bFunction\s*\(/,
  /\beval\s*\(/
];

export class JavaScriptRuntimeAdapter implements TzibRuntimeAdapter {
  id = "tzib-runtime-js";
  language = "javascript";

  constructor(private readonly options: JavaScriptRuntimeOptions = {}) {}

  async execute(request: TzibRuntimeRequest): Promise<TzibRuntimeResult> {
    const start = performance.now();
    const outputs: TzibRuntimeOutput[] = [];

    try {
      const result = runJavaScriptCell(request.source, {
        ...(this.options.timeoutMs === undefined ? {} : { timeoutMs: this.options.timeoutMs }),
        ...(request.files === undefined ? {} : { files: request.files }),
        outputs
      });

      if (result !== undefined) {
        outputs.push(textOutput(String(result)));
      }

      return {
        id: request.id,
        ok: true,
        outputs,
        durationMs: performance.now() - start
      };
    } catch (error) {
      outputs.push(normalizeRuntimeError(error));
      return {
        id: request.id,
        ok: false,
        outputs,
        durationMs: performance.now() - start
      };
    }
  }
}

export function runJavaScriptCell(
  source: string,
  options: JavaScriptRuntimeOptions & { files?: Record<string, string>; outputs?: TzibRuntimeOutput[] } = {}
): unknown {
  for (const pattern of blockedPatterns) {
    if (pattern.test(source)) {
      throw new Error("JavaScript cell uses a blocked global, import, or dynamic execution feature.");
    }
  }

  const outputs = options.outputs ?? [];
  const sandboxConsole = {
    log: (...values: unknown[]) => outputs.push(textOutput(values.map(formatValue).join(" "))),
    info: (...values: unknown[]) => outputs.push(textOutput(values.map(formatValue).join(" "))),
    warn: (...values: unknown[]) => outputs.push({ type: "stderr", value: values.map(formatValue).join(" ") }),
    error: (...values: unknown[]) => outputs.push({ type: "stderr", value: values.map(formatValue).join(" ") })
  };
  const context = vm.createContext({
    console: sandboxConsole,
    Math,
    JSON,
    Array,
    Object,
    Number,
    String,
    Boolean,
    Date,
    Set,
    Map,
    files: Object.freeze({ ...(options.files ?? {}) })
  });
  const script = new vm.Script(source, {
    filename: "tzib-cell.js"
  });

  return script.runInContext(context, {
    timeout: options.timeoutMs ?? 1000,
    displayErrors: true
  });
}

export function createJavaScriptRuntime(options: JavaScriptRuntimeOptions = {}): JavaScriptRuntimeAdapter {
  return new JavaScriptRuntimeAdapter(options);
}

function formatValue(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }

  return JSON.stringify(value);
}
