export interface TzibMathRenderOptions {
  display?: boolean;
  number?: string;
  label?: string;
  macros?: Record<string, string>;
  accessibleText?: string;
}

export interface TzibMathRenderResult {
  html: string;
  text: string;
  fallback: string;
}

export function renderMath(source: string, options: TzibMathRenderOptions = {}): TzibMathRenderResult {
  const expanded = applyMacros(source, options.macros ?? {});
  const escaped = escapeHtml(expanded);
  const text = options.accessibleText ?? texToPlainText(expanded);
  const number = options.number ? `<span class="tzib-equation-number">(${escapeHtml(options.number)})</span>` : "";
  const label = options.label ? ` data-equation-label="${escapeHtml(options.label)}"` : "";

  if (options.display) {
    return {
      html: `<figure class="tzib-equation"${label}><math aria-label="${escapeHtml(text)}"><mtext>${escaped}</mtext></math>${number}</figure>`,
      text,
      fallback: expanded
    };
  }

  return {
    html: `<math class="tzib-inline-math" aria-label="${escapeHtml(text)}"><mtext>${escaped}</mtext></math>`,
    text,
    fallback: expanded
  };
}

export function applyMacros(source: string, macros: Record<string, string>): string {
  let output = source;
  for (const [macro, replacement] of Object.entries(macros)) {
    output = output.split(macro).join(replacement);
  }

  return output;
}

export function normalizeEquationReference(raw: string): string {
  const texRef = raw.match(/^\\ref\{([^}]+)\}$/);
  if (texRef?.[1]) {
    return texRef[1].replace(/^eq:/, "eq-");
  }

  return raw.replace(/^@/, "");
}

export function texToPlainText(source: string): string {
  return source
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "($1) divided by ($2)")
    .replace(/\\sqrt\{([^}]+)\}/g, "square root of $1")
    .replace(/\\mathbb\{R\}/g, "real numbers")
    .replace(/\\[a-zA-Z]+/g, "")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
