import type { LaunchContext } from '../types';
import { deriveTitle, normalizeImportedCode } from './helpers';

const MERMAID_PATTERNS = [
  /^(graph|flowchart)\b/i,
  /^sequenceDiagram\b/i,
  /^classDiagram\b/i,
  /^stateDiagram(?:-v2)?\b/i,
  /^erDiagram\b/i,
  /^journey\b/i,
  /^gantt\b/i,
  /^pie\b/i,
  /^quadrantChart\b/i,
  /^requirementDiagram\b/i,
  /^gitGraph\b/i,
  /^C4(?:Context|Container|Component|Dynamic|Deployment)\b/i,
  /^mindmap\b/i,
  /^timeline\b/i,
  /^sankey-beta\b/i,
  /^block-beta\b/i,
  /^radar\b/i,
];

export function looksLikeMermaid(input: string): boolean {
  const trimmed = input.trim();
  return MERMAID_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export async function readClipboardLaunchContext(): Promise<LaunchContext | null> {
  const content = (await window.mermaidBridge?.readClipboardText?.())?.trim();
  if (!content) {
    return null;
  }

  const code = normalizeImportedCode(content);
  if (!looksLikeMermaid(code)) {
    return null;
  }

  return {
    source: 'clipboard',
    title: deriveTitle(code, '剪贴板 Mermaid'),
    code,
  };
}
