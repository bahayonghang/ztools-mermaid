export type DiagramType =
  | 'flowchart'
  | 'sequence'
  | 'class'
  | 'state'
  | 'er'
  | 'journey'
  | 'gantt'
  | 'pie'
  | 'quadrant'
  | 'requirement'
  | 'git'
  | 'c4'
  | 'mindmap'
  | 'timeline'
  | 'sankey'
  | 'block'
  | 'radar'
  | 'unknown';

export type LayoutMode = 'horizontal' | 'vertical';
export type PanelMode = 'none' | 'templates' | 'history' | 'guide' | 'ai';
export type ThemeMode = 'light' | 'dark';
export type ExportFormat = 'svg' | 'png';
export type LaunchSource = 'command' | 'clipboard' | 'file' | 'history' | 'template' | 'manual' | 'browser';

export interface TemplateItem {
  id: string;
  name: string;
  type: DiagramType;
  description: string;
  code: string;
}

export interface HistoryEntry {
  id: string;
  title: string;
  code: string;
  diagramType: DiagramType;
  source: LaunchSource;
  updatedAt: number;
  filePath?: string;
}

export interface DraftRecord {
  documentId: string;
  title: string;
  code: string;
  source: LaunchSource;
  filePath?: string;
}

export interface StoredConfig {
  layout: LayoutMode;
  activePanel: PanelMode;
  previewOnly: boolean;
  editorTheme: 'vs' | 'vs-dark';
  lastTemplateQuery: string;
  lastHistoryQuery: string;
}

export interface PreviewViewportState {
  zoom: number;
}

export interface LaunchContext {
  source: LaunchSource;
  title: string;
  code: string;
  filePath?: string;
  existingHistoryId?: string;
}

export interface RenderSuccess {
  ok: true;
  svg: string;
  diagramType: DiagramType;
}

export interface RenderFailure {
  ok: false;
  message: string;
  line?: number;
  column?: number;
}

export type RenderResult = RenderSuccess | RenderFailure;

export interface SaveDialogOptions {
  title?: string;
  defaultPath?: string;
  buttonLabel?: string;
  filters?: Array<{ name: string; extensions: string[] }>;
}

export interface OpenDialogOptions {
  title?: string;
  defaultPath?: string;
  buttonLabel?: string;
  filters?: Array<{ name: string; extensions: string[] }>;
  properties?: string[];
}

export interface SubInputDetails {
  text: string;
}

export interface ZToolsApi {
  onPluginEnter(callback: (action: PluginAction) => void): void;
  onPluginOut?(callback: () => void): void;
  setExpendHeight(height: number): boolean;
  setSubInput(
    onChange: (details: SubInputDetails) => void,
    placeholder?: string,
    isFocus?: boolean
  ): boolean;
  removeSubInput(): boolean;
  showNotification(body: string): void;
  showSaveDialog(options: SaveDialogOptions): string | undefined;
  showOpenDialog(options: OpenDialogOptions): string[] | undefined;
  isDarkColors(): boolean;
  copyText(text: string): void;
  copyImage(imgUrl: string): void;
  openExternal(url: string): void;
  shellOpenPath(path: string): void;
  dbStorage: {
    setItem(key: string, value: string): void;
    getItem(key: string): string | null;
    removeItem(key: string): void;
  };
  getPath(name: 'downloads' | 'documents' | 'desktop'): string;
}

export interface PluginAction {
  code: string;
  type: 'text' | 'img' | 'files' | 'regex' | 'over' | 'window';
  payload: unknown;
  option?: unknown;
}

export interface PluginExport {
  mode: 'ui' | 'none';
  args: {
    enter: (action: PluginAction) => void | Promise<void>;
    search?: (
      action: PluginAction,
      searchWord: string,
      callback: (results: SearchResult[]) => void
    ) => void;
    select?: (
      action: PluginAction,
      item: SearchResult,
      callback: (result: unknown) => void
    ) => void;
    placeholder?: string;
  };
}

export interface SearchResult {
  title: string;
  description?: string;
  icon?: string;
  data?: unknown;
}

export interface MermaidBridge {
  readClipboardText(): Promise<string>;
  readTextFile(filePath: string): Promise<string>;
  writeTextFile(filePath: string, content: string): Promise<void>;
  writeBinaryFile(filePath: string, bytes: ArrayBuffer): Promise<void>;
  writeClipboardPng(dataUrl: string): Promise<void>;
}

declare global {
  interface Window {
    ztools?: ZToolsApi;
    mermaidBridge?: MermaidBridge;
    exports?: Record<string, PluginExport>;
  }
}
