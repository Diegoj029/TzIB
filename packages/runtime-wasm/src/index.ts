export interface WasmRuntimeModule {
  id: string;
  source: string | Uint8Array;
  imports?: Record<string, unknown>;
}

export interface WasmRuntimeManifest {
  modules: WasmRuntimeModule[];
  memoryLimitMb?: number;
}

export function defineWasmRuntime(manifest: WasmRuntimeManifest): WasmRuntimeManifest {
  return manifest;
}
