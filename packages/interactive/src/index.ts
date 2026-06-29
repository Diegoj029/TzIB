export * from "@tzib/animation";
export * from "@tzib/controls";
export * from "@tzib/svg";

export interface TzibInteractiveIsland {
  id: string;
  kind: "graph" | "lab" | "svg" | "component";
  manifest: unknown;
  staticFallback: string;
  reducedMotionFallback?: string;
}
