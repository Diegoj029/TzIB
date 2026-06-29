export interface TzibAnimationStep {
  id: string;
  caption?: string;
  at?: number;
  duration?: number;
  show?: string[];
  hide?: string[];
  highlight?: string[];
  move?: Array<{ target: string; x: number; y: number }>;
}

export interface TzibAnimationTimeline {
  id: string;
  steps: TzibAnimationStep[];
  playbackControls: boolean;
  scrubber: boolean;
  reducedMotionFallback?: string;
}

export function createTimeline(id: string, steps: TzibAnimationStep[] = []): TzibAnimationTimeline {
  return {
    id,
    steps,
    playbackControls: true,
    scrubber: true
  };
}
