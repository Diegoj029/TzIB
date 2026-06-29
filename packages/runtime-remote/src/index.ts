import type { TzibRuntimeAdapter, TzibRuntimeRequest, TzibRuntimeResult } from "@tzib/runtime-core";

export interface RemoteRuntimeAdapterOptions {
  endpoint: string;
  readonly?: boolean;
}

export class RemoteRuntimeAdapter implements TzibRuntimeAdapter {
  id = "tzib-runtime-remote";
  language = "remote";

  constructor(readonly options: RemoteRuntimeAdapterOptions) {}

  async execute(request: TzibRuntimeRequest): Promise<TzibRuntimeResult> {
    throw new Error(`Remote runtime adapter is not connected: ${this.options.endpoint}. Request ${request.id} was not executed.`);
  }
}
