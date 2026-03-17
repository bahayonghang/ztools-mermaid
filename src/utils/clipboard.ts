import type { LaunchContext } from '../types';
import { deriveTitle, MERMAID_KEYWORDS, normalizeImportedCode } from './helpers';

export function looksLikeMermaid(input: string): boolean {
  const trimmed = input.trim();
  return MERMAID_KEYWORDS.some((pattern) => pattern.test(trimmed));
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
