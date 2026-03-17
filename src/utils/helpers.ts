import type {
  DiagramType,
  DraftRecord,
  HistoryEntry,
  PluginAction,
  LaunchContext,
  LaunchSource,
} from '../types';

export const APP_TITLE = '超级Mermaid';
export const APP_VERSION = 'v1.0.0';

export const DEFAULT_MERMAID_CODE = `graph TD
    A[获取约束表 - 含 magnitude/history_ref] --> B[计算历史反馈范围]
    B --> C[计算历史决策范围]
    C --> D{两个范围相交?}
    D -->|是| E[策略 1: 取交集]
    E --> K[更新约束表]
    D -->|否| F[计算信任度]
    F --> G[feedback_trust]
    F --> H[decision_trust]
    G --> I[策略 2: 加权凸组合]
    H --> I
    I --> J{组合结果合理?}
    J -->|是| K
    J -->|否| L[策略 3: 最小距离桥接]
    L --> K
    K --> M[输出结果]`;

const DIAGRAM_PATTERNS: Array<[DiagramType, RegExp]> = [
  ['flowchart', /^(graph|flowchart)\b/i],
  ['sequence', /^sequenceDiagram\b/i],
  ['class', /^classDiagram\b/i],
  ['state', /^stateDiagram(?:-v2)?\b/i],
  ['er', /^erDiagram\b/i],
  ['journey', /^journey\b/i],
  ['gantt', /^gantt\b/i],
  ['pie', /^pie\b/i],
  ['quadrant', /^quadrantChart\b/i],
  ['requirement', /^requirementDiagram\b/i],
  ['git', /^gitGraph\b/i],
  ['c4', /^C4(?:Context|Container|Component|Dynamic|Deployment)\b/i],
  ['mindmap', /^mindmap\b/i],
  ['timeline', /^timeline\b/i],
  ['sankey', /^sankey-beta\b/i],
  ['block', /^block-beta\b/i],
  ['radar', /^radar\b/i],
];

export function inferDiagramType(code: string): DiagramType {
  const content = code.trim();
  for (const [type, pattern] of DIAGRAM_PATTERNS) {
    if (pattern.test(content)) {
      return type;
    }
  }
  return 'unknown';
}

export function looksLikeMarkdown(path: string | undefined): boolean {
  return Boolean(path && /\.md$/i.test(path));
}

export function extractMermaidFromMarkdown(input: string): string {
  const match = input.match(/```mermaid\s*([\s\S]*?)```/i);
  return match ? match[1].trim() : input.trim();
}

export function normalizeImportedCode(input: string, filePath?: string): string {
  const normalized = input.replace(/\r\n/g, '\n').trim();
  if (looksLikeMarkdown(filePath)) {
    return extractMermaidFromMarkdown(normalized);
  }
  return normalized;
}

export function createId(prefix = 'doc'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function deriveTitle(code: string, fallback = '未命名图表'): string {
  const firstContentLine = code
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith('%%'));

  if (!firstContentLine) {
    return fallback;
  }

  return firstContentLine.replace(/^[A-Za-z-]+\s*/, '').slice(0, 42) || fallback;
}

export function formatTimestamp(value: number): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(value);
}

export function debounce<TArgs extends unknown[]>(
  fn: (...args: TArgs) => void,
  wait: number
): (...args: TArgs) => void {
  let handle: number | undefined;
  return (...args: TArgs) => {
    if (handle) {
      window.clearTimeout(handle);
    }
    handle = window.setTimeout(() => fn(...args), wait);
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export async function blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  return blob.arrayBuffer();
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('无法读取 Blob'));
    reader.readAsDataURL(blob);
  });
}

export function basename(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/');
  return normalized.split('/').pop() || filePath;
}

export function toLaunchContext(
  action: PluginAction,
  importedCode: string,
  filePath?: string
): LaunchContext {
  const sourceMap: Record<PluginAction['type'], LaunchSource> = {
    text: 'command',
    img: 'manual',
    files: 'file',
    regex: 'clipboard',
    over: 'manual',
    window: 'manual',
  };

  return {
    source: sourceMap[action.type] ?? 'manual',
    title: filePath ? basename(filePath) : deriveTitle(importedCode),
    code: importedCode,
    filePath,
  };
}

export function toDraftRecord(context: LaunchContext, documentId: string): DraftRecord {
  return {
    documentId,
    title: context.title,
    code: context.code,
    source: context.source,
    filePath: context.filePath,
  };
}

export function toHistoryEntry(draft: DraftRecord): HistoryEntry {
  return {
    id: draft.documentId,
    title: draft.title,
    code: draft.code,
    diagramType: inferDiagramType(draft.code),
    source: draft.source,
    updatedAt: Date.now(),
    filePath: draft.filePath,
  };
}
