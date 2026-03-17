import type { DraftRecord, HistoryEntry, PanelMode, StoredConfig } from '../types';

const CONFIG_KEY = 'mermaid-config';
const DRAFT_KEY = 'mermaid-draft';
const HISTORY_KEY = 'mermaid-history';
const HISTORY_LIMIT = 50;

const DEFAULT_CONFIG: StoredConfig = {
  layout: 'horizontal',
  activePanel: 'none',
  previewOnly: false,
  editorTheme: 'vs-dark',
  lastTemplateQuery: '',
  lastHistoryQuery: '',
};

interface BasicStorage {
  setItem(key: string, value: string): void;
  getItem(key: string): string | null;
  removeItem(key: string): void;
}

function createStorage(): BasicStorage {
  if (window.ztools?.dbStorage) {
    return window.ztools.dbStorage;
  }

  return {
    setItem: (key, value) => window.localStorage.setItem(key, value),
    getItem: (key) => window.localStorage.getItem(key),
    removeItem: (key) => window.localStorage.removeItem(key),
  };
}

function safeRead<T>(storage: BasicStorage, key: string, fallback: T): T {
  const raw = storage.getItem(key);
  if (!raw) {
    return fallback;
  }

  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export class StorageManager {
  private readonly storage = createStorage();
  private historyCache: HistoryEntry[] | null = null;

  getConfig(): StoredConfig {
    return { ...DEFAULT_CONFIG, ...safeRead(this.storage, CONFIG_KEY, DEFAULT_CONFIG) };
  }

  saveConfig(config: StoredConfig): void {
    this.storage.setItem(CONFIG_KEY, JSON.stringify(config));
  }

  getDraft(): DraftRecord | null {
    return safeRead<DraftRecord | null>(this.storage, DRAFT_KEY, null);
  }

  saveDraft(draft: DraftRecord): void {
    this.storage.setItem(DRAFT_KEY, JSON.stringify(draft));
  }

  clearDraft(): void {
    this.storage.removeItem(DRAFT_KEY);
  }

  listHistory(): HistoryEntry[] {
    if (this.historyCache) {
      return this.historyCache;
    }

    this.historyCache = safeRead<HistoryEntry[]>(this.storage, HISTORY_KEY, []).sort(
      (left, right) => right.updatedAt - left.updatedAt
    );
    return this.historyCache;
  }

  upsertHistory(entry: HistoryEntry): void {
    const history = this.listHistory().filter((item) => item.id !== entry.id);
    history.unshift(entry);
    const trimmed = history.slice(0, HISTORY_LIMIT);
    this.storage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
    this.historyCache = trimmed;
  }

  findHistoryByFilePath(filePath: string): HistoryEntry | undefined {
    return this.listHistory().find((entry) => entry.filePath === filePath);
  }

  deleteHistory(id: string): void {
    const nextHistory = this.listHistory().filter((entry) => entry.id !== id);
    this.storage.setItem(HISTORY_KEY, JSON.stringify(nextHistory));
    this.historyCache = nextHistory;
  }

  clearHistory(): void {
    this.storage.removeItem(HISTORY_KEY);
    this.historyCache = null;
  }

  setPanelQuery(mode: Extract<PanelMode, 'templates' | 'history'>, query: string): StoredConfig {
    const nextConfig = this.getConfig();
    if (mode === 'templates') {
      nextConfig.lastTemplateQuery = query;
    } else {
      nextConfig.lastHistoryQuery = query;
    }
    this.saveConfig(nextConfig);
    return nextConfig;
  }
}
