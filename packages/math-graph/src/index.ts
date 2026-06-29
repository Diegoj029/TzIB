import { createDiagnostic, type TzibDiagnostic } from "@tzib/ast";
import { asBoolean, asNumber, asString, isRecord, parseTzibData } from "@tzib/manifest";

export interface GraphViewport {
  x: [number, number];
  y: [number, number];
  pan: boolean;
  zoom: boolean;
  grid: boolean;
  axes: boolean;
  lockAspectRatio: boolean;
}

export interface GraphParameter {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
}

export interface GraphExpression {
  id: string;
  latex?: string;
  expression: string;
  visible: boolean;
  style?: Record<string, string | number>;
}

export interface GraphControl {
  type:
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
  parameter?: string;
  label?: string;
  showValue?: boolean;
}

export interface GraphDynamicText {
  when: string;
  text: string;
}

export interface GraphAccessibility {
  label?: string;
  description?: string;
  keyboard?: boolean;
  dataTable?: boolean;
  reducedMotionFallback?: boolean;
}

export interface TzibGraphSpec {
  id: string;
  title: string;
  description?: string;
  type: "cartesian-2d";
  viewport: GraphViewport;
  parameters: Record<string, GraphParameter>;
  expressions: GraphExpression[];
  controls: GraphControl[];
  dynamicText: GraphDynamicText[];
  style: Record<string, unknown>;
  accessibility: GraphAccessibility;
  export?: Record<string, unknown>;
}

export interface GraphValidationResult {
  diagnostics: TzibDiagnostic[];
}

export interface GraphPoint {
  x: number;
  y: number;
}

export function parseGraphSpec(source: string): TzibGraphSpec {
  const data = parseTzibData(source);
  const record = isRecord(data) ? data : {};

  return {
    id: asString(record.id, "graph"),
    title: asString(record.title, asString(record.id, "Graph")),
    ...(typeof record.description === "string" ? { description: record.description } : {}),
    type: "cartesian-2d",
    viewport: coerceViewport(record.viewport),
    parameters: coerceParameters(record.parameters),
    expressions: coerceExpressions(record.expressions),
    controls: coerceControls(record.controls),
    dynamicText: coerceDynamicText(record.dynamicText),
    style: isRecord(record.style) ? record.style : {},
    accessibility: coerceAccessibility(record.accessibility),
    ...(isRecord(record.export) ? { export: record.export } : {})
  };
}

export function validateGraphSpec(spec: TzibGraphSpec): GraphValidationResult {
  const diagnostics: TzibDiagnostic[] = [];

  if (!spec.id) {
    diagnostics.push(createDiagnostic("TZIB-GRAPH-001", "error", "Graph is missing an id."));
  }

  if (spec.type !== "cartesian-2d") {
    diagnostics.push(createDiagnostic("TZIB-GRAPH-002", "error", `Unsupported graph type "${spec.type}".`));
  }

  for (const [name, parameter] of Object.entries(spec.parameters)) {
    if (parameter.min > parameter.max) {
      diagnostics.push(
        createDiagnostic("TZIB-GRAPH-003", "error", `Parameter "${name}" has min greater than max.`)
      );
    }

    if (parameter.step <= 0) {
      diagnostics.push(createDiagnostic("TZIB-GRAPH-004", "error", `Parameter "${name}" must have a positive step.`));
    }
  }

  const declared = new Set(["x", "y", ...Object.keys(spec.parameters)]);
  for (const expression of spec.expressions) {
    try {
      const identifiers = getExpressionIdentifiers(expression.expression);
      for (const identifier of identifiers) {
        if (!declared.has(identifier)) {
          diagnostics.push(
            createDiagnostic(
              "TZIB-GRAPH-012",
              "error",
              `Graph "${spec.id}" uses parameter "${identifier}" but it is not declared.`
            )
          );
        }
      }
    } catch (error) {
      diagnostics.push(
        createDiagnostic("TZIB-GRAPH-010", "error", `Expression "${expression.id}" could not be parsed.`, {
          hint: error instanceof Error ? error.message : "Check expression syntax."
        })
      );
    }
  }

  for (const control of spec.controls) {
    if (
      control.parameter &&
      !spec.parameters[control.parameter] &&
      control.type !== "toggle" &&
      control.type !== "reset-button"
    ) {
      diagnostics.push(
        createDiagnostic(
          "TZIB-GRAPH-013",
          "error",
          `Control "${control.label ?? control.type}" targets missing parameter "${control.parameter}".`
        )
      );
    }
  }

  if (!spec.accessibility.description) {
    diagnostics.push(
      createDiagnostic("TZIB-A11Y-021", "warning", `Interactive graph "${spec.id}" has no accessibility.description.`)
    );
  }

  return { diagnostics };
}

export function evaluateExpression(source: string, variables: Record<string, number>): number {
  const ast = parseExpressionAst(expressionBody(source));
  return evaluateAst(ast, variables);
}

export function sampleExpression(
  source: string,
  variables: Record<string, number>,
  viewport: GraphViewport,
  maxSegments = 180
): GraphPoint[] {
  const ast = parseExpressionAst(expressionBody(source));
  const [minX, maxX] = viewport.x;
  const step = (maxX - minX) / maxSegments;
  const points: GraphPoint[] = [];

  for (let i = 0; i <= maxSegments; i += 1) {
    const x = minX + step * i;
    const y = evaluateAst(ast, { ...variables, x });
    if (Number.isFinite(y) && y >= viewport.y[0] * 4 && y <= viewport.y[1] * 4) {
      points.push({ x, y });
    }
  }

  return refineSamples(ast, variables, viewport, points);
}

export function derivativeAt(source: string, x: number, variables: Record<string, number>, h = 1e-4): number {
  const ast = parseExpressionAst(expressionBody(source));
  const left = evaluateAst(ast, { ...variables, x: x - h });
  const right = evaluateAst(ast, { ...variables, x: x + h });
  return (right - left) / (2 * h);
}

export function findRoots(
  source: string,
  variables: Record<string, number>,
  viewport: GraphViewport,
  samples = 240
): number[] {
  const ast = parseExpressionAst(expressionBody(source));
  const [minX, maxX] = viewport.x;
  const step = (maxX - minX) / samples;
  const roots: number[] = [];
  let previousX = minX;
  let previousY = evaluateAst(ast, { ...variables, x: previousX });

  for (let i = 1; i <= samples; i += 1) {
    const x = minX + step * i;
    const y = evaluateAst(ast, { ...variables, x });
    if (Number.isFinite(previousY) && Number.isFinite(y) && previousY * y <= 0) {
      const root = previousX + ((0 - previousY) * (x - previousX)) / (y - previousY || 1);
      if (!roots.some((existing) => Math.abs(existing - root) < step)) {
        roots.push(root);
      }
    }

    previousX = x;
    previousY = y;
  }

  return roots;
}

export function findIntersections(
  first: string,
  second: string,
  variables: Record<string, number>,
  viewport: GraphViewport,
  samples = 240
): GraphPoint[] {
  const firstAst = parseExpressionAst(expressionBody(first));
  const secondAst = parseExpressionAst(expressionBody(second));
  const [minX, maxX] = viewport.x;
  const step = (maxX - minX) / samples;
  const intersections: GraphPoint[] = [];
  let previousX = minX;
  let previousDelta =
    evaluateAst(firstAst, { ...variables, x: previousX }) - evaluateAst(secondAst, { ...variables, x: previousX });

  for (let i = 1; i <= samples; i += 1) {
    const x = minX + step * i;
    const delta = evaluateAst(firstAst, { ...variables, x }) - evaluateAst(secondAst, { ...variables, x });
    if (Number.isFinite(previousDelta) && Number.isFinite(delta) && previousDelta * delta <= 0) {
      const ix = previousX + ((0 - previousDelta) * (x - previousX)) / (delta - previousDelta || 1);
      const iy = evaluateAst(firstAst, { ...variables, x: ix });
      intersections.push({ x: ix, y: iy });
    }

    previousX = x;
    previousDelta = delta;
  }

  return intersections;
}

export function renderGraphSvg(spec: TzibGraphSpec, width = 720, height = 420): string {
  const variables = Object.fromEntries(Object.entries(spec.parameters).map(([key, parameter]) => [key, parameter.value]));
  const viewport = spec.viewport;
  const toScreenX = (x: number): number => ((x - viewport.x[0]) / (viewport.x[1] - viewport.x[0])) * width;
  const toScreenY = (y: number): number => height - ((y - viewport.y[0]) / (viewport.y[1] - viewport.y[0])) * height;
  const grid = renderGrid(viewport, width, height, toScreenX, toScreenY);
  const axes = viewport.axes ? renderAxes(viewport, width, height, toScreenX, toScreenY) : "";
  const paths = spec.expressions
    .filter((expression) => expression.visible)
    .map((expression) => {
      const points = sampleExpression(expression.expression, variables, viewport);
      const path = points
        .map((point, index) => `${index === 0 ? "M" : "L"} ${round(toScreenX(point.x))} ${round(toScreenY(point.y))}`)
        .join(" ");
      const stroke = String(expression.style?.stroke ?? "var(--tzib-accent)");
      const strokeWidth = Number(expression.style?.strokeWidth ?? 3);
      return `<path d="${path}" fill="none" stroke="${escapeHtml(stroke)}" stroke-width="${strokeWidth}" vector-effect="non-scaling-stroke" />`;
    })
    .join("\n");
  const title = spec.accessibility.label ?? spec.title;
  const description = spec.accessibility.description ?? spec.description ?? "Cartesian graph.";

  return `<svg role="img" aria-labelledby="${spec.id}-title ${spec.id}-desc" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <title id="${spec.id}-title">${escapeHtml(title)}</title>
  <desc id="${spec.id}-desc">${escapeHtml(description)}</desc>
  <rect width="${width}" height="${height}" fill="transparent" />
  ${viewport.grid ? grid : ""}
  ${axes}
  ${paths}
</svg>`;
}

export function graphParameterValues(spec: TzibGraphSpec): Record<string, number> {
  return Object.fromEntries(Object.entries(spec.parameters).map(([key, value]) => [key, value.value]));
}

export function getExpressionIdentifiers(source: string): string[] {
  const tokens = tokenize(expressionBody(source));
  const identifiers = new Set<string>();
  for (const token of tokens) {
    if (token.type === "identifier" && !allowedFunctions.has(token.value) && !allowedConstants.has(token.value)) {
      identifiers.add(token.value);
    }
  }

  return [...identifiers];
}

function coerceViewport(value: unknown): GraphViewport {
  const record = isRecord(value) ? value : {};
  return {
    x: coerceNumberTuple(record.x, [-10, 10]),
    y: coerceNumberTuple(record.y, [-10, 10]),
    pan: asBoolean(record.pan, true),
    zoom: asBoolean(record.zoom, true),
    grid: asBoolean(record.grid, true),
    axes: asBoolean(record.axes, true),
    lockAspectRatio: asBoolean(record.lockAspectRatio, true)
  };
}

function coerceParameters(value: unknown): Record<string, GraphParameter> {
  if (!isRecord(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value)
      .filter((entry): entry is [string, Record<string, unknown>] => isRecord(entry[1]))
      .map(([key, record]) => [
        key,
        {
          label: asString(record.label, key),
          value: asNumber(record.value, 0),
          min: asNumber(record.min, -10),
          max: asNumber(record.max, 10),
          step: asNumber(record.step, 1)
        }
      ])
  );
}

function coerceExpressions(value: unknown): GraphExpression[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(isRecord).map((record, index) => ({
    id: asString(record.id, `expression-${index + 1}`),
    ...(typeof record.latex === "string" ? { latex: record.latex } : {}),
    expression: asString(record.expression, "y = 0"),
    visible: asBoolean(record.visible, true),
    ...(isRecord(record.style) ? { style: coerceStyle(record.style) } : {})
  }));
}

function coerceControls(value: unknown): GraphControl[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(isRecord).map((record) => ({
    type: coerceControlType(record.type),
    ...(typeof record.parameter === "string" ? { parameter: record.parameter } : {}),
    ...(typeof record.label === "string" ? { label: record.label } : {}),
    ...(typeof record.showValue === "boolean" ? { showValue: record.showValue } : {})
  }));
}

function coerceDynamicText(value: unknown): GraphDynamicText[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(isRecord).map((record) => ({
    when: asString(record.when, "true"),
    text: asString(record.text, "")
  }));
}

function coerceAccessibility(value: unknown): GraphAccessibility {
  const record = isRecord(value) ? value : {};
  return {
    ...(typeof record.label === "string" ? { label: record.label } : {}),
    ...(typeof record.description === "string" ? { description: record.description } : {}),
    ...(typeof record.keyboard === "boolean" ? { keyboard: record.keyboard } : {}),
    ...(typeof record.dataTable === "boolean" ? { dataTable: record.dataTable } : {}),
    ...(typeof record.reducedMotionFallback === "boolean" ? { reducedMotionFallback: record.reducedMotionFallback } : {})
  };
}

function coerceNumberTuple(value: unknown, fallback: [number, number]): [number, number] {
  if (!Array.isArray(value) || value.length !== 2) {
    return fallback;
  }

  const first = Number(value[0]);
  const second = Number(value[1]);
  return Number.isFinite(first) && Number.isFinite(second) ? [first, second] : fallback;
}

function coerceStyle(value: Record<string, unknown>): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string | number] => typeof entry[1] === "string" || typeof entry[1] === "number"
    )
  );
}

function coerceControlType(value: unknown): GraphControl["type"] {
  const allowed: GraphControl["type"][] = [
    "slider",
    "range-slider",
    "number-input",
    "toggle",
    "select",
    "radio-group",
    "segmented-control",
    "stepper",
    "scrubber",
    "play-pause",
    "point-dragger",
    "vector-dragger",
    "reset-button"
  ];
  return allowed.includes(value as GraphControl["type"]) ? (value as GraphControl["type"]) : "slider";
}

type Token =
  | { type: "number"; value: number }
  | { type: "identifier"; value: string }
  | { type: "operator"; value: "+" | "-" | "*" | "/" | "^" }
  | { type: "paren"; value: "(" | ")" }
  | { type: "comma"; value: "," };

type ExpressionAst =
  | { type: "number"; value: number }
  | { type: "variable"; name: string }
  | { type: "unary"; operator: "+" | "-"; argument: ExpressionAst }
  | { type: "binary"; operator: "+" | "-" | "*" | "/" | "^"; left: ExpressionAst; right: ExpressionAst }
  | { type: "call"; name: string; args: ExpressionAst[] };

const allowedFunctions = new Set([
  "sin",
  "cos",
  "tan",
  "asin",
  "acos",
  "atan",
  "sqrt",
  "abs",
  "log",
  "ln",
  "exp",
  "floor",
  "ceil",
  "round",
  "min",
  "max"
]);

const allowedConstants = new Set(["pi", "e"]);

function expressionBody(source: string): string {
  const equals = source.indexOf("=");
  return equals >= 0 ? source.slice(equals + 1).trim() : source.trim();
}

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;

  while (index < source.length) {
    const char = source[index] ?? "";
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }

    if (/[0-9.]/.test(char)) {
      const match = /^\d*\.?\d+(?:e[-+]?\d+)?/i.exec(source.slice(index));
      if (!match) {
        throw new Error(`Invalid number near "${source.slice(index)}".`);
      }

      tokens.push({ type: "number", value: Number(match[0]) });
      index += match[0].length;
      continue;
    }

    if (/[A-Za-z_]/.test(char)) {
      const match = /^[A-Za-z_][A-Za-z0-9_]*/.exec(source.slice(index));
      if (!match) {
        throw new Error(`Invalid identifier near "${source.slice(index)}".`);
      }

      tokens.push({ type: "identifier", value: match[0] });
      index += match[0].length;
      continue;
    }

    if (char === "+" || char === "-" || char === "*" || char === "/" || char === "^") {
      tokens.push({ type: "operator", value: char });
      index += 1;
      continue;
    }

    if (char === "(" || char === ")") {
      tokens.push({ type: "paren", value: char });
      index += 1;
      continue;
    }

    if (char === ",") {
      tokens.push({ type: "comma", value: "," });
      index += 1;
      continue;
    }

    throw new Error(`Unsupported character "${char}" in expression.`);
  }

  return tokens;
}

function parseExpressionAst(source: string): ExpressionAst {
  const parser = new ExpressionParser(tokenize(source));
  return parser.parse();
}

class ExpressionParser {
  private current = 0;

  constructor(private readonly tokens: Token[]) {}

  parse(): ExpressionAst {
    const expression = this.parseAdditive();
    if (this.peek()) {
      throw new Error(`Unexpected token "${this.peekText()}".`);
    }

    return expression;
  }

  private parseAdditive(): ExpressionAst {
    let left = this.parseMultiplicative();
    while (this.matchOperator("+") || this.matchOperator("-")) {
      const operator = this.previous().value as "+" | "-";
      const right = this.parseMultiplicative();
      left = { type: "binary", operator, left, right };
    }

    return left;
  }

  private parseMultiplicative(): ExpressionAst {
    let left = this.parsePower();
    while (this.matchOperator("*") || this.matchOperator("/")) {
      const operator = this.previous().value as "*" | "/";
      const right = this.parsePower();
      left = { type: "binary", operator, left, right };
    }

    return left;
  }

  private parsePower(): ExpressionAst {
    let left = this.parseUnary();
    if (this.matchOperator("^")) {
      const right = this.parsePower();
      left = { type: "binary", operator: "^", left, right };
    }

    return left;
  }

  private parseUnary(): ExpressionAst {
    if (this.matchOperator("+") || this.matchOperator("-")) {
      const operator = this.previous().value as "+" | "-";
      return {
        type: "unary",
        operator,
        argument: this.parseUnary()
      };
    }

    return this.parsePrimary();
  }

  private parsePrimary(): ExpressionAst {
    const token = this.advance();
    if (!token) {
      throw new Error("Expected expression.");
    }

    if (token.type === "number") {
      return { type: "number", value: token.value };
    }

    if (token.type === "identifier") {
      if (this.matchParen("(")) {
        const args: ExpressionAst[] = [];
        if (!this.checkParen(")")) {
          do {
            args.push(this.parseAdditive());
          } while (this.matchComma());
        }

        this.consumeParen(")", `Expected ")" after function call "${token.value}".`);
        return { type: "call", name: token.value, args };
      }

      return { type: "variable", name: token.value };
    }

    if (token.type === "paren" && token.value === "(") {
      const expression = this.parseAdditive();
      this.consumeParen(")", "Expected closing parenthesis.");
      return expression;
    }

    throw new Error(`Unexpected token "${this.tokenText(token)}".`);
  }

  private matchOperator(operator: Extract<Token, { type: "operator" }>["value"]): boolean {
    const token = this.peek();
    if (token?.type === "operator" && token.value === operator) {
      this.current += 1;
      return true;
    }

    return false;
  }

  private matchParen(paren: "(" | ")"): boolean {
    const token = this.peek();
    if (token?.type === "paren" && token.value === paren) {
      this.current += 1;
      return true;
    }

    return false;
  }

  private checkParen(paren: "(" | ")"): boolean {
    const token = this.peek();
    return token?.type === "paren" && token.value === paren;
  }

  private consumeParen(paren: "(" | ")", message: string): void {
    if (!this.matchParen(paren)) {
      throw new Error(message);
    }
  }

  private matchComma(): boolean {
    const token = this.peek();
    if (token?.type === "comma") {
      this.current += 1;
      return true;
    }

    return false;
  }

  private advance(): Token | undefined {
    const token = this.peek();
    if (token) {
      this.current += 1;
    }

    return token;
  }

  private previous(): Token {
    const token = this.tokens[this.current - 1];
    if (!token) {
      throw new Error("Parser internal error.");
    }

    return token;
  }

  private peek(): Token | undefined {
    return this.tokens[this.current];
  }

  private peekText(): string {
    const token = this.peek();
    return token ? this.tokenText(token) : "";
  }

  private tokenText(token: Token): string {
    return String(token.value);
  }
}

function evaluateAst(ast: ExpressionAst, variables: Record<string, number>): number {
  switch (ast.type) {
    case "number":
      return ast.value;
    case "variable":
      if (ast.name === "pi") {
        return Math.PI;
      }

      if (ast.name === "e") {
        return Math.E;
      }

      if (Object.hasOwn(variables, ast.name)) {
        return variables[ast.name] ?? Number.NaN;
      }

      throw new Error(`Unknown variable "${ast.name}".`);
    case "unary": {
      const value = evaluateAst(ast.argument, variables);
      return ast.operator === "-" ? -value : value;
    }
    case "binary": {
      const left = evaluateAst(ast.left, variables);
      const right = evaluateAst(ast.right, variables);
      switch (ast.operator) {
        case "+":
          return left + right;
        case "-":
          return left - right;
        case "*":
          return left * right;
        case "/":
          return left / right;
        case "^":
          return left ** right;
      }
    }
    case "call": {
      if (!allowedFunctions.has(ast.name)) {
        throw new Error(`Function "${ast.name}" is not allowed.`);
      }

      const args = ast.args.map((arg) => evaluateAst(arg, variables));
      return callAllowedFunction(ast.name, args);
    }
  }
}

function callAllowedFunction(name: string, args: number[]): number {
  switch (name) {
    case "sin":
      return Math.sin(args[0] ?? 0);
    case "cos":
      return Math.cos(args[0] ?? 0);
    case "tan":
      return Math.tan(args[0] ?? 0);
    case "asin":
      return Math.asin(args[0] ?? 0);
    case "acos":
      return Math.acos(args[0] ?? 0);
    case "atan":
      return Math.atan(args[0] ?? 0);
    case "sqrt":
      return Math.sqrt(args[0] ?? 0);
    case "abs":
      return Math.abs(args[0] ?? 0);
    case "log":
    case "ln":
      return Math.log(args[0] ?? 0);
    case "exp":
      return Math.exp(args[0] ?? 0);
    case "floor":
      return Math.floor(args[0] ?? 0);
    case "ceil":
      return Math.ceil(args[0] ?? 0);
    case "round":
      return Math.round(args[0] ?? 0);
    case "min":
      return Math.min(...args);
    case "max":
      return Math.max(...args);
    default:
      throw new Error(`Function "${name}" is not allowed.`);
  }
}

function refineSamples(
  ast: ExpressionAst,
  variables: Record<string, number>,
  viewport: GraphViewport,
  points: GraphPoint[]
): GraphPoint[] {
  const refined: GraphPoint[] = [];
  const tolerance = (viewport.y[1] - viewport.y[0]) / 50;

  for (let i = 0; i < points.length - 1; i += 1) {
    const first = points[i];
    const second = points[i + 1];
    if (!first || !second) {
      continue;
    }

    refined.push(first);
    const midX = (first.x + second.x) / 2;
    const midY = evaluateAst(ast, { ...variables, x: midX });
    const linearMidY = (first.y + second.y) / 2;
    if (Number.isFinite(midY) && Math.abs(midY - linearMidY) > tolerance) {
      refined.push({ x: midX, y: midY });
    }
  }

  const last = points[points.length - 1];
  if (last) {
    refined.push(last);
  }

  return refined;
}

function renderGrid(
  viewport: GraphViewport,
  width: number,
  height: number,
  toScreenX: (x: number) => number,
  toScreenY: (y: number) => number
): string {
  const lines: string[] = [];
  const xStart = Math.ceil(viewport.x[0]);
  const xEnd = Math.floor(viewport.x[1]);
  const yStart = Math.ceil(viewport.y[0]);
  const yEnd = Math.floor(viewport.y[1]);

  for (let x = xStart; x <= xEnd; x += 1) {
    const screenX = round(toScreenX(x));
    lines.push(`<line x1="${screenX}" y1="0" x2="${screenX}" y2="${height}" stroke="var(--tzib-grid)" stroke-width="1" />`);
  }

  for (let y = yStart; y <= yEnd; y += 1) {
    const screenY = round(toScreenY(y));
    lines.push(`<line x1="0" y1="${screenY}" x2="${width}" y2="${screenY}" stroke="var(--tzib-grid)" stroke-width="1" />`);
  }

  return `<g class="tzib-graph-grid">${lines.join("\n")}</g>`;
}

function renderAxes(
  viewport: GraphViewport,
  width: number,
  height: number,
  toScreenX: (x: number) => number,
  toScreenY: (y: number) => number
): string {
  const lines: string[] = [];
  if (viewport.x[0] <= 0 && viewport.x[1] >= 0) {
    const x = round(toScreenX(0));
    lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="var(--tzib-text)" stroke-width="1.25" />`);
  }

  if (viewport.y[0] <= 0 && viewport.y[1] >= 0) {
    const y = round(toScreenY(0));
    lines.push(`<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="var(--tzib-text)" stroke-width="1.25" />`);
  }

  return `<g class="tzib-graph-axes">${lines.join("\n")}</g>`;
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
