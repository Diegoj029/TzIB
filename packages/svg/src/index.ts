export interface SvgPoint {
  x: number;
  y: number;
}

export interface SvgSceneNode {
  id: string;
  type: "group" | "line" | "path" | "circle" | "text" | "arrow" | "label";
  props: Record<string, string | number | boolean>;
  children?: SvgSceneNode[];
}

export interface SvgScene {
  id: string;
  width: number;
  height: number;
  viewBox?: [number, number, number, number];
  nodes: SvgSceneNode[];
  label?: string;
  description?: string;
}

export function createSvgScene(id: string, width = 720, height = 420): SvgScene {
  return {
    id,
    width,
    height,
    nodes: []
  };
}

export function renderSvgScene(scene: SvgScene): string {
  const viewBox = scene.viewBox ?? [0, 0, scene.width, scene.height];
  const title = scene.label ? `<title>${escapeHtml(scene.label)}</title>` : "";
  const desc = scene.description ? `<desc>${escapeHtml(scene.description)}</desc>` : "";
  return `<svg role="img" viewBox="${viewBox.join(" ")}" width="${scene.width}" height="${scene.height}" xmlns="http://www.w3.org/2000/svg">${title}${desc}${scene.nodes.map(renderNode).join("")}</svg>`;
}

function renderNode(node: SvgSceneNode): string {
  const attrs = Object.entries(node.props)
    .map(([key, value]) => `${key}="${escapeHtml(String(value))}"`)
    .join(" ");
  const children = node.children?.map(renderNode).join("") ?? "";

  if (node.type === "group") {
    return `<g id="${escapeHtml(node.id)}" ${attrs}>${children}</g>`;
  }

  if (node.type === "text" || node.type === "label") {
    return `<text id="${escapeHtml(node.id)}" ${attrs}>${escapeHtml(String(node.props.text ?? ""))}</text>`;
  }

  return `<${node.type} id="${escapeHtml(node.id)}" ${attrs}>${children}</${node.type}>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
