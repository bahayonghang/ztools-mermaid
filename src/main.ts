import './styles/main.css';
import type {
  DraftRecord,
  HistoryEntry,
  LaunchContext,
  LayoutMode,
  PanelMode,
  PluginAction,
  PluginExport,
  RenderResult,
  StoredConfig,
  ThemeMode,
} from './types';
import { AppShell } from './components/app-shell';
import { MermaidEditor } from './components/editor';
import { PreviewPane } from './components/preview';
import { MermaidEngine } from './core/mermaid-engine';
import { StorageManager } from './core/storage';
import { applyDocumentTheme, resolveEditorTheme, resolveThemeMode } from './core/theme';
import { BUILTIN_TEMPLATES } from './templates';
import { readClipboardLaunchContext } from './utils/clipboard';
import {
  APP_TITLE,
  APP_VERSION,
  DEFAULT_MERMAID_CODE,
  basename,
  blobToArrayBuffer,
  blobToDataUrl,
  createId,
  debounce,
  deriveTitle,
  formatTimestamp,
  normalizeImportedCode,
  toDraftRecord,
  toHistoryEntry,
  withLoading,
} from './utils/helpers';

class MermaidWorkbench {
  private readonly storage = new StorageManager();
  private readonly shell: AppShell;
  private readonly preview: PreviewPane;
  private readonly editor: MermaidEditor;
  private readonly engine: MermaidEngine;
  private currentTheme: ThemeMode;
  private config: StoredConfig;
  private currentDraft: DraftRecord;
  private suspendEditorChange = false;

  private readonly renderDebounced = debounce(() => {
    void this.render();
  }, 180);

  private readonly persistDebounced = debounce(() => {
    this.persistDraft();
  }, 240);

  constructor(root: HTMLElement) {
    this.currentTheme = resolveThemeMode(window.ztools);
    this.config = this.storage.getConfig();
    if (!window.ztools) {
      this.config.editorTheme = resolveEditorTheme(this.currentTheme);
    }

    this.shell = new AppShell(root);
    this.preview = new PreviewPane(this.shell.refs.previewHost);
    this.editor = new MermaidEditor(
      this.shell.refs.editorHost,
      BUILTIN_TEMPLATES,
      this.config.editorTheme
    );
    this.engine = new MermaidEngine(this.currentTheme);
    this.currentDraft = {
      documentId: createId(),
      title: APP_TITLE,
      code: DEFAULT_MERMAID_CODE,
      source: window.ztools ? 'manual' : 'browser',
    };
  }

  async init(): Promise<void> {
    this.applyTheme(this.currentTheme);
    this.applyConfig();
    this.bindUiEvents();
    this.registerPluginHooks();

    const restoredDraft = this.storage.getDraft();
    if (restoredDraft?.code) {
      this.loadDraft(restoredDraft);
    } else {
      this.loadContext({
        source: window.ztools ? 'manual' : 'browser',
        title: APP_TITLE,
        code: DEFAULT_MERMAID_CODE,
      });
    }

    if (window.ztools) {
      window.ztools.setExpendHeight(760);
    }

    await this.render();
  }

  private bindUiEvents(): void {
    this.editor.onChange((value) => {
      if (this.suspendEditorChange) {
        return;
      }

      this.currentDraft = {
        ...this.currentDraft,
        code: value,
        title: deriveTitle(value, this.currentDraft.title || '未命名图表'),
      };

      this.shell.setTitle(this.currentDraft.title, this.describeDraft());
      this.shell.setStatus('正在渲染...');
      this.persistDebounced();
      this.renderDebounced();
    });

    this.shell.refs.newButton.addEventListener('click', () => this.createNewDocument());
    this.shell.refs.openButton.addEventListener('click', () => {
      void withLoading(this.shell.refs.openButton, () => this.openSourceFile());
    });
    this.shell.refs.clipboardButton.addEventListener('click', () => {
      void withLoading(this.shell.refs.clipboardButton, () => this.importFromClipboard());
    });
    this.shell.refs.copySourceButton.addEventListener('click', () => {
      void this.copySource();
    });
    this.shell.refs.copyPngButton.addEventListener('click', () => {
      void withLoading(this.shell.refs.copyPngButton, () => this.copyPng());
    });
    this.shell.refs.saveSourceButton.addEventListener('click', () => {
      void withLoading(this.shell.refs.saveSourceButton, () => this.saveSourceFile());
    });
    this.shell.refs.exportSvgButton.addEventListener('click', () => {
      void withLoading(this.shell.refs.exportSvgButton, () => this.exportDiagram('svg'));
    });
    this.shell.refs.exportPngButton.addEventListener('click', () => {
      void withLoading(this.shell.refs.exportPngButton, () => this.exportDiagram('png'));
    });

    this.shell.refs.templatesButton.addEventListener('click', () => this.togglePanel('templates'));
    this.shell.refs.historyButton.addEventListener('click', () => this.togglePanel('history'));
    this.shell.refs.guideButton.addEventListener('click', () => this.togglePanel('guide'));
    this.shell.refs.aiButton.addEventListener('click', () => this.togglePanel('ai'));
    this.shell.refs.previewButton.addEventListener('click', () => this.togglePreviewOnly());
    this.shell.refs.layoutButton.addEventListener('click', () => this.toggleLayout());
    this.shell.refs.panelCloseButton.addEventListener('click', () => this.setPanel('none'));

    // M-8: Escape 键关闭面板
    window.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.config.activePanel !== 'none') {
        this.setPanel('none');
      }
    });
  }

  private registerPluginHooks(): void {
    const onEnter = async (action: PluginAction): Promise<void> => {
      const context = await this.resolveLaunchContext(action);
      if (context) {
        this.loadContext(context);
        await this.render();
      }
    };

    if (window.ztools?.onPluginEnter) {
      window.ztools.onPluginEnter((action) => {
        void onEnter(action);
      });
    }

    const exportsMap: Record<string, PluginExport> = {
      'mermaid-editor': {
        mode: 'none',
        args: { enter: onEnter, placeholder: '输入 Mermaid 代码或关键词' },
      },
      'mermaid-clipboard': {
        mode: 'none',
        args: { enter: onEnter, placeholder: '导入剪贴板 Mermaid' },
      },
      'mermaid-file': {
        mode: 'none',
        args: { enter: onEnter, placeholder: '打开 Mermaid 文件' },
      },
    };

    window.exports = exportsMap;
  }

  private async resolveLaunchContext(action: PluginAction): Promise<LaunchContext | null> {
    if (action.type === 'regex' || action.type === 'text') {
      const payload = typeof action.payload === 'string' ? action.payload : '';
      const code = normalizeImportedCode(payload);
      if (!code) {
        return null;
      }
      return {
        source: action.type === 'regex' ? 'clipboard' : 'command',
        title: deriveTitle(code, action.type === 'regex' ? '剪贴板 Mermaid' : '命令启动'),
        code,
      };
    }

    if (action.type === 'files') {
      const filePath = this.extractFilePath(action.payload);
      if (!filePath) {
        return null;
      }
      const raw = await window.mermaidBridge?.readTextFile(filePath);
      if (!raw) {
        return null;
      }
      const code = normalizeImportedCode(raw, filePath);
      const existing = this.storage.findHistoryByFilePath(filePath);
      return {
        source: 'file',
        title: basename(filePath),
        code,
        filePath,
        existingHistoryId: existing?.id,
      };
    }

    return null;
  }

  private extractFilePath(payload: unknown): string | undefined {
    if (typeof payload === 'string') {
      return payload;
    }

    if (Array.isArray(payload) && typeof payload[0] === 'string') {
      return payload[0];
    }

    if (payload && typeof payload === 'object') {
      const record = payload as Record<string, unknown>;
      if (typeof record.path === 'string') {
        return record.path;
      }
      if (Array.isArray(record.files) && typeof record.files[0] === 'string') {
        return record.files[0];
      }
    }

    return undefined;
  }

  private applyConfig(): void {
    this.shell.refs.versionText.textContent = APP_VERSION;
    this.shell.setLayout(this.config.layout);
    this.shell.setPreviewOnly(this.config.previewOnly);
  }

  private applyTheme(themeMode: ThemeMode): void {
    this.currentTheme = themeMode;
    applyDocumentTheme(themeMode);
    this.shell.setTheme(themeMode);
    this.editor.setTheme(resolveEditorTheme(themeMode));
    this.engine.setTheme(themeMode);
  }

  private loadDraft(draft: DraftRecord): void {
    this.currentDraft = draft;
    this.shell.setTitle(draft.title, this.describeDraft());
    this.suspendEditorChange = true;
    this.editor.setValue(draft.code);
    this.suspendEditorChange = false;
  }

  private loadContext(context: LaunchContext): void {
    let documentId = context.existingHistoryId;
    if (!documentId && context.filePath) {
      documentId = this.storage.findHistoryByFilePath(context.filePath)?.id;
    }

    this.currentDraft = toDraftRecord(context, documentId ?? createId());
    this.loadDraft(this.currentDraft);
    this.persistDraft();
  }

  private persistDraft(): void {
    this.storage.saveDraft(this.currentDraft);
  }

  private persistHistory(): void {
    const code = this.currentDraft.code.trim();
    if (!code) {
      return;
    }

    this.storage.upsertHistory(toHistoryEntry(this.currentDraft));
    if (this.config.activePanel === 'history') {
      this.renderHistoryPanel();
    }
  }

  private async render(): Promise<void> {
    const code = this.currentDraft.code.trim();
    if (!code) {
      this.preview.showPlaceholder('输入 Mermaid 代码后即可实时预览。');
      this.editor.clearError();
      this.shell.setStatus('等待输入');
      return;
    }

    const result = await this.engine.render(code);
    this.handleRenderResult(result);
  }

  private handleRenderResult(result: RenderResult): void {
    if (result.ok) {
      this.preview.renderSvg(result.svg);
      this.editor.clearError();
      this.shell.setStatus(`已渲染 · ${result.diagramType}`);
      this.persistHistory();
      return;
    }

    this.preview.showError(result.message);
    this.editor.setError(result.message, result.line, result.column);
    this.shell.setStatus('渲染失败');
  }

  private async openSourceFile(): Promise<void> {
    const filePath = window.ztools?.showOpenDialog({
      title: '打开 Mermaid 文件',
      filters: [{ name: 'Mermaid / Markdown', extensions: ['mmd', 'mermaid', 'md', 'txt'] }],
      properties: ['openFile'],
    })?.[0];

    if (!filePath) {
      return;
    }

    const raw = await window.mermaidBridge?.readTextFile(filePath);
    if (!raw) {
      this.notify('无法读取文件内容');
      return;
    }

    const existing = this.storage.findHistoryByFilePath(filePath);
    this.loadContext({
      source: 'file',
      title: basename(filePath),
      code: normalizeImportedCode(raw, filePath),
      filePath,
      existingHistoryId: existing?.id,
    });
    await this.render();
  }

  private async importFromClipboard(): Promise<void> {
    const context = await readClipboardLaunchContext();
    if (!context) {
      this.notify('剪贴板中未检测到 Mermaid 代码');
      return;
    }

    this.loadContext(context);
    await this.render();
    this.notify('已从剪贴板导入 Mermaid 代码');
  }

  private async saveSourceFile(): Promise<void> {
    const basePath = window.ztools?.getPath('documents') ?? '';
    const savePath = window.ztools?.showSaveDialog({
      title: '保存 Mermaid 源码',
      defaultPath: `${basePath}/${this.currentDraft.title || 'diagram'}.mmd`,
      filters: [{ name: 'Mermaid', extensions: ['mmd'] }],
    });

    if (!savePath) {
      return;
    }

    await window.mermaidBridge?.writeTextFile(savePath, this.currentDraft.code);
    this.notify(`源码已保存到 ${basename(savePath)}`);
  }

  private async copySource(): Promise<void> {
    const content = this.currentDraft.code.trim();
    if (!content) {
      this.notify('当前没有可复制的源码');
      return;
    }

    if (window.ztools?.copyText) {
      window.ztools.copyText(content);
      this.notify('已复制 Mermaid 源码');
      return;
    }

    await navigator.clipboard.writeText(content);
    this.notify('已复制 Mermaid 源码');
  }

  private async copyPng(): Promise<void> {
    try {
      const blob = await this.engine.exportPng(this.currentDraft.code);

      if (window.mermaidBridge?.writeClipboardPng) {
        const dataUrl = await blobToDataUrl(blob);
        await window.mermaidBridge.writeClipboardPng(dataUrl);
        this.notify('已复制 PNG 图片');
        return;
      }

      if ('ClipboardItem' in window && navigator.clipboard?.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            'image/png': blob,
          }),
        ]);
        this.notify('已复制 PNG 图片');
        return;
      }

      this.notify('当前环境不支持复制图片');
    } catch (error) {
      const message = error instanceof Error ? error.message : '复制 PNG 失败';
      this.notify(message);
    }
  }

  private async exportDiagram(format: 'svg' | 'png'): Promise<void> {
    try {
      const extension = format === 'svg' ? 'svg' : 'png';
      const basePath = window.ztools?.getPath('downloads') ?? '';
      const savePath = window.ztools?.showSaveDialog({
        title: `导出 ${format.toUpperCase()}`,
        defaultPath: `${basePath}/${this.currentDraft.title || 'diagram'}.${extension}`,
        filters: [{ name: format.toUpperCase(), extensions: [extension] }],
      });

      if (!savePath) {
        return;
      }

      if (format === 'svg') {
        const svg = await this.engine.exportSvg(this.currentDraft.code);
        await window.mermaidBridge?.writeTextFile(savePath, svg);
      } else {
        const blob = await this.engine.exportPng(this.currentDraft.code);
        const bytes = await blobToArrayBuffer(blob);
        await window.mermaidBridge?.writeBinaryFile(savePath, bytes);
      }

      this.notify(`已导出 ${format.toUpperCase()} 到 ${basename(savePath)}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : '导出失败';
      this.notify(message);
    }
  }

  private createNewDocument(): void {
    this.loadContext({
      source: 'manual',
      title: '新建图表',
      code: DEFAULT_MERMAID_CODE,
    });
    void this.render();
  }

  private togglePanel(mode: Extract<PanelMode, 'templates' | 'history' | 'guide' | 'ai'>): void {
    this.setPanel(this.config.activePanel === mode ? 'none' : mode);
  }

  private setPanel(mode: PanelMode): void {
    this.config = { ...this.config, activePanel: mode };
    this.storage.saveConfig(this.config);

    if (mode === 'none') {
      this.shell.setPanel('none', '', '');
      window.ztools?.removeSubInput();
      return;
    }

    if (mode === 'templates') {
      this.shell.setPanel(mode, '模板', '内置 Mermaid 模板，支持子输入框搜索');
      this.renderTemplatePanel();
      const debouncedTemplateSearch = debounce((text: string) => {
        this.config = this.storage.setPanelQuery('templates', text);
        this.renderTemplatePanel();
      }, 120);
      this.attachSubInput('搜索模板...', this.config.lastTemplateQuery, debouncedTemplateSearch);
      return;
    }

    if (mode === 'history') {
      this.shell.setPanel(mode, '历史', '最近图表记录，支持恢复、删除、清空');
      this.renderHistoryPanel();
      const debouncedHistorySearch = debounce((text: string) => {
        this.config = this.storage.setPanelQuery('history', text);
        this.renderHistoryPanel();
      }, 120);
      this.attachSubInput('搜索历史...', this.config.lastHistoryQuery, debouncedHistorySearch);
      return;
    }

    window.ztools?.removeSubInput();
    if (mode === 'guide') {
      this.shell.setPanel(mode, '指南', '常用 Mermaid 语法与官方文档入口');
      this.renderGuidePanel();
      return;
    }

    this.shell.setPanel(mode, 'AI', '预留扩展点，本次版本不接模型能力');
    this.renderAiPanel();
  }

  private attachSubInput(
    placeholder: string,
    initialValue: string,
    handler: (text: string) => void
  ): void {
    if (!window.ztools?.setSubInput) {
      return;
    }

    window.ztools.setSubInput(({ text }) => handler(text), placeholder, false);
    if (initialValue) {
      handler(initialValue);
    }
  }

  private renderTemplatePanel(): void {
    const query = this.config.lastTemplateQuery.trim().toLowerCase();
    const panel = document.createElement('div');
    panel.className = 'panel-list';

    BUILTIN_TEMPLATES.filter((template) => {
      if (!query) {
        return true;
      }
      return `${template.name} ${template.description} ${template.type}`.toLowerCase().includes(query);
    }).forEach((template) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'panel-card';

      const nameEl = document.createElement('strong');
      nameEl.textContent = template.name;
      const typeEl = document.createElement('span');
      typeEl.textContent = template.type;
      const descEl = document.createElement('p');
      descEl.textContent = template.description;
      button.append(nameEl, typeEl, descEl);
      button.addEventListener('click', () => {
        this.loadContext({
          source: 'template',
          title: template.name,
          code: template.code,
        });
        void this.render();
      });
      panel.appendChild(button);
    });

    if (!panel.childElementCount) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'panel-empty';
      emptyEl.textContent = '没有匹配的模板。';
      panel.appendChild(emptyEl);
    }

    this.shell.setPanelBody(panel);
  }

  private renderHistoryPanel(): void {
    const query = this.config.lastHistoryQuery.trim().toLowerCase();
    const history = this.storage
      .listHistory()
      .filter((entry) =>
        !query
          ? true
          : `${entry.title} ${entry.diagramType} ${entry.filePath ?? ''}`
              .toLowerCase()
              .includes(query)
      );

    const wrapper = document.createElement('div');
    wrapper.className = 'panel-stack';

    const actions = document.createElement('div');
    actions.className = 'panel-inline-actions';
    const clearButton = document.createElement('button');
    clearButton.type = 'button';
    clearButton.className = 'secondary-button';
    clearButton.textContent = '清空历史';
    clearButton.addEventListener('click', () => {
      this.storage.clearHistory();
      this.renderHistoryPanel();
    });
    actions.appendChild(clearButton);
    wrapper.appendChild(actions);

    if (!history.length) {
      const empty = document.createElement('div');
      empty.className = 'panel-empty';
      empty.textContent = '还没有历史记录。';
      wrapper.appendChild(empty);
      this.shell.setPanelBody(wrapper);
      return;
    }

    history.forEach((entry) => {
      wrapper.appendChild(this.createHistoryCard(entry));
    });

    this.shell.setPanelBody(wrapper);
  }

  private createHistoryCard(entry: HistoryEntry): HTMLElement {
    const card = document.createElement('div');
    card.className = 'panel-card panel-card-history';

    const header = document.createElement('div');
    header.className = 'panel-card-header';
    const titleEl = document.createElement('strong');
    titleEl.textContent = entry.title;
    const typeEl = document.createElement('span');
    typeEl.textContent = entry.diagramType;
    header.append(titleEl, typeEl);

    const sourceEl = document.createElement('p');
    sourceEl.textContent = entry.filePath ?? `来源: ${entry.source}`;
    const timeEl = document.createElement('small');
    timeEl.textContent = formatTimestamp(entry.updatedAt);

    card.append(header, sourceEl, timeEl);

    const footer = document.createElement('div');
    footer.className = 'panel-inline-actions';

    const restoreButton = document.createElement('button');
    restoreButton.type = 'button';
    restoreButton.className = 'secondary-button';
    restoreButton.textContent = '恢复';
    restoreButton.addEventListener('click', () => {
      this.loadContext({
        source: 'history',
        title: entry.title,
        code: entry.code,
        filePath: entry.filePath,
        existingHistoryId: entry.id,
      });
      void this.render();
    });

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'secondary-button danger';
    deleteButton.textContent = '删除';
    deleteButton.addEventListener('click', () => {
      this.storage.deleteHistory(entry.id);
      this.renderHistoryPanel();
    });

    footer.append(restoreButton, deleteButton);
    card.appendChild(footer);
    return card;
  }

  private renderGuidePanel(): void {
    const panel = document.createElement('div');
    panel.className = 'panel-guide';
    panel.innerHTML = `
      <div class="guide-block">
        <strong>常用起手式</strong>
        <p><code>graph TD</code>, <code>sequenceDiagram</code>, <code>classDiagram</code>, <code>erDiagram</code></p>
      </div>
      <div class="guide-block">
        <strong>推荐操作</strong>
        <p>用模板起稿，边写边看预览；渲染失败时看编辑区红色错误标记。</p>
      </div>
    `;

    const docsButton = document.createElement('button');
    docsButton.type = 'button';
    docsButton.className = 'secondary-button';
    docsButton.textContent = '打开 Mermaid 官方文档';
    docsButton.addEventListener('click', () => {
      window.ztools?.openExternal('https://mermaid.js.org/config/usage.html');
    });
    panel.appendChild(docsButton);
    this.shell.setPanelBody(panel);
  }

  private renderAiPanel(): void {
    const panel = document.createElement('div');
    panel.className = 'panel-guide';
    panel.innerHTML = `
      <div class="guide-block">
        <strong>AI 能力预留</strong>
        <p>本次版本保留入口，但不接模型。后续可扩展 Mermaid 生成、纠错、结构解释等能力。</p>
      </div>
    `;
    this.shell.setPanelBody(panel);
  }

  private togglePreviewOnly(): void {
    this.config = { ...this.config, previewOnly: !this.config.previewOnly };
    this.storage.saveConfig(this.config);
    this.shell.setPreviewOnly(this.config.previewOnly);
  }

  private toggleLayout(): void {
    const nextLayout: LayoutMode = this.config.layout === 'horizontal' ? 'vertical' : 'horizontal';
    this.config = { ...this.config, layout: nextLayout };
    this.storage.saveConfig(this.config);
    this.shell.setLayout(nextLayout);
  }

  private describeDraft(): string {
    if (!window.ztools) {
      return '浏览器模式';
    }

    if (this.currentDraft.filePath) {
      return `文件 · ${basename(this.currentDraft.filePath)}`;
    }

    return `来源 · ${this.currentDraft.source}`;
  }

  private notify(message: string): void {
    window.ztools?.showNotification(message);
    this.shell.setStatus(message);
  }
}

async function bootstrap(): Promise<void> {
  const root = document.querySelector('#app');
  if (!root) {
    throw new Error('未找到应用挂载点');
  }

  const app = new MermaidWorkbench(root as HTMLElement);
  await app.init();
}

void bootstrap();
