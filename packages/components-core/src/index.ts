export interface TzibComponentDefinition {
  name: string;
  category: "editorial" | "math" | "assessment" | "reference";
  requiresFallback: boolean;
}

export const builtInComponents: TzibComponentDefinition[] = [
  { name: "Callout", category: "editorial", requiresFallback: false },
  { name: "Figure", category: "editorial", requiresFallback: true },
  { name: "MarginNote", category: "editorial", requiresFallback: false },
  { name: "Sidenote", category: "editorial", requiresFallback: false },
  { name: "Footnote", category: "reference", requiresFallback: false },
  { name: "Citation", category: "reference", requiresFallback: false },
  { name: "GlossaryTerm", category: "reference", requiresFallback: false },
  { name: "Equation", category: "math", requiresFallback: true },
  { name: "Timeline", category: "editorial", requiresFallback: true },
  { name: "Table", category: "editorial", requiresFallback: false },
  { name: "Definition", category: "math", requiresFallback: false },
  { name: "Theorem", category: "math", requiresFallback: false },
  { name: "Proof", category: "math", requiresFallback: false },
  { name: "Exercise", category: "assessment", requiresFallback: false },
  { name: "Quiz", category: "assessment", requiresFallback: false },
  { name: "Checkpoint", category: "assessment", requiresFallback: false },
  { name: "ReferenceCard", category: "reference", requiresFallback: false }
];

export function getComponentDefinition(name: string): TzibComponentDefinition | undefined {
  return builtInComponents.find((component) => component.name === name);
}
