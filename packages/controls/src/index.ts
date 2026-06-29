export type TzibControlType =
  | "slider"
  | "range-slider"
  | "number-input"
  | "toggle"
  | "select"
  | "radio-group"
  | "segmented-control"
  | "stepper"
  | "scrubber"
  | "play-pause"
  | "point-dragger"
  | "vector-dragger"
  | "reset-button";

export interface TzibControlSpec {
  id: string;
  type: TzibControlType;
  label: string;
  value?: unknown;
  min?: number;
  max?: number;
  step?: number;
  options?: Array<{ label: string; value: string }>;
  resetValue?: unknown;
  keyboard: boolean;
}

export function createControl(spec: Omit<TzibControlSpec, "keyboard"> & { keyboard?: boolean }): TzibControlSpec {
  return {
    ...spec,
    keyboard: spec.keyboard ?? true
  };
}

export function validateControlAccessibility(control: TzibControlSpec): string[] {
  const issues: string[] = [];
  if (!control.label) {
    issues.push(`Control "${control.id}" is missing a label.`);
  }

  if (!control.keyboard) {
    issues.push(`Control "${control.id}" must be keyboard accessible.`);
  }

  return issues;
}
