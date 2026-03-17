import type { LayoutMode, PanelMode, ThemeMode } from '../types';
import { APP_TITLE, APP_VERSION } from '../utils/helpers';

export interface AppShellRefs {
  title: HTMLElement;
  subtitle: HTMLElement;
  workspace: HTMLElement;
  previewHost: HTMLElement;
  editorHost: HTMLElement;
  divider: HTMLElement;
  statusText: HTMLElement;
  versionText: HTMLElement;
  panelDrawer: HTMLElement;
  panelTitle: HTMLElement;
  panelBody: HTMLElement;
  panelMeta: HTMLElement;
  newButton: HTMLButtonElement;
  openButton: HTMLButtonElement;
  clipboardButton: HTMLButtonElement;
  copySourceButton: HTMLButtonElement;
  copyPngButton: HTMLButtonElement;
  saveSourceButton: HTMLButtonElement;
  exportSvgButton: HTMLButtonElement;
  exportPngButton: HTMLButtonElement;
  templatesButton: HTMLButtonElement;
  historyButton: HTMLButtonElement;
  layoutButton: HTMLButtonElement;
  previewButton: HTMLButtonElement;
  guideButton: HTMLButtonElement;
  aiButton: HTMLButtonElement;
  panelCloseButton: HTMLButtonElement;
}

export class AppShell {
  readonly refs: AppShellRefs;
  private readonly root: HTMLElement;
  private readonly abortController = new AbortController();

  constructor(container: HTMLElement) {
    container.innerHTML = `
      <div class="app-shell" data-layout="horizontal" data-theme="dark">
        <header class="app-header" role="banner">
          <div class="brand">
            <div class="brand-logo" aria-hidden="true">M</div>
            <div>
              <div class="brand-title">${APP_TITLE}</div>
              <div class="brand-subtitle">实时编辑、预览、导出与恢复历史</div>
            </div>
          </div>
          <div class="toolbar" role="toolbar" aria-label="图表操作">
            <button type="button" data-action="new">新建</button>
            <button type="button" data-action="open">打开</button>
            <button type="button" data-action="clipboard">剪贴板导入</button>
            <button type="button" data-action="copy-source">复制源码</button>
            <button type="button" data-action="copy-png" class="toolbar-accent">复制 PNG</button>
            <button type="button" data-action="save-source" class="toolbar-accent">保存源码</button>
            <button type="button" data-action="export-svg">导出 SVG</button>
            <button type="button" data-action="export-png">导出 PNG</button>
          </div>
        </header>

        <main class="workspace" role="main">
          <div class="pane pane-preview">
            <div class="pane-heading">
              <span>Mermaid 预览</span>
            </div>
            <div class="pane-content preview-host"></div>
          </div>
          <div class="workspace-divider" role="separator" aria-orientation="vertical" aria-label="调整面板大小" tabindex="0"></div>
          <div class="pane pane-editor">
            <div class="pane-heading">
              <span>代码编辑器</span>
            </div>
            <div class="pane-content editor-host"></div>
          </div>
        </main>

        <aside class="panel-drawer hidden" role="complementary" aria-label="面板抽屉">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">面板</h2>
              <p class="panel-meta">-</p>
            </div>
            <button type="button" class="icon-button" data-action="close-panel" title="关闭" aria-label="关闭面板"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="4" x2="12" y2="12"/><line x1="12" y1="4" x2="4" y2="12"/></svg></button>
          </div>
          <div class="panel-body"></div>
        </aside>

        <footer class="status-bar" role="contentinfo">
          <div class="status-left">
            <span class="version-pill">${APP_VERSION}</span>
            <span class="status-text" role="status" aria-live="polite">准备就绪</span>
          </div>
          <div class="status-right">
            <button type="button" class="status-button" data-action="templates">模板</button>
            <button type="button" class="status-button" data-action="history">历史</button>
            <button type="button" class="status-button" data-action="layout">布局: 水平</button>
            <button type="button" class="status-button" data-action="preview-toggle">预览</button>
            <button type="button" class="status-button" data-action="guide">指南</button>
            <button type="button" class="status-button" data-action="ai">AI</button>
          </div>
        </footer>
      </div>
    `;

    this.root = container.querySelector('.app-shell') as HTMLElement;
    this.refs = {
      title: container.querySelector('.brand-title') as HTMLElement,
      subtitle: container.querySelector('.brand-subtitle') as HTMLElement,
      workspace: container.querySelector('.workspace') as HTMLElement,
      previewHost: container.querySelector('.preview-host') as HTMLElement,
      editorHost: container.querySelector('.editor-host') as HTMLElement,
      divider: container.querySelector('.workspace-divider') as HTMLElement,
      statusText: container.querySelector('.status-text') as HTMLElement,
      versionText: container.querySelector('.version-pill') as HTMLElement,
      panelDrawer: container.querySelector('.panel-drawer') as HTMLElement,
      panelTitle: container.querySelector('.panel-title') as HTMLElement,
      panelBody: container.querySelector('.panel-body') as HTMLElement,
      panelMeta: container.querySelector('.panel-meta') as HTMLElement,
      newButton: container.querySelector('[data-action="new"]') as HTMLButtonElement,
      openButton: container.querySelector('[data-action="open"]') as HTMLButtonElement,
      clipboardButton: container.querySelector('[data-action="clipboard"]') as HTMLButtonElement,
      copySourceButton: container.querySelector('[data-action="copy-source"]') as HTMLButtonElement,
      copyPngButton: container.querySelector('[data-action="copy-png"]') as HTMLButtonElement,
      saveSourceButton: container.querySelector('[data-action="save-source"]') as HTMLButtonElement,
      exportSvgButton: container.querySelector('[data-action="export-svg"]') as HTMLButtonElement,
      exportPngButton: container.querySelector('[data-action="export-png"]') as HTMLButtonElement,
      templatesButton: container.querySelector('[data-action="templates"]') as HTMLButtonElement,
      historyButton: container.querySelector('[data-action="history"]') as HTMLButtonElement,
      layoutButton: container.querySelector('[data-action="layout"]') as HTMLButtonElement,
      previewButton: container.querySelector('[data-action="preview-toggle"]') as HTMLButtonElement,
      guideButton: container.querySelector('[data-action="guide"]') as HTMLButtonElement,
      aiButton: container.querySelector('[data-action="ai"]') as HTMLButtonElement,
      panelCloseButton: container.querySelector('[data-action="close-panel"]') as HTMLButtonElement,
    };

    this.bindResizer();
  }

  setLayout(layout: LayoutMode): void {
    this.root.dataset.layout = layout;
    this.refs.layoutButton.textContent = `布局: ${layout === 'horizontal' ? '水平' : '垂直'}`;
    this.refs.divider.setAttribute(
      'aria-orientation',
      layout === 'horizontal' ? 'vertical' : 'horizontal'
    );
  }

  setTheme(theme: ThemeMode): void {
    this.root.dataset.theme = theme;
  }

  setPreviewOnly(enabled: boolean): void {
    this.root.classList.toggle('preview-only', enabled);
    this.refs.previewButton.classList.toggle('active', enabled);
  }

  setPanel(mode: PanelMode, title: string, meta: string): void {
    const buttons: Array<[PanelMode, HTMLButtonElement]> = [
      ['templates', this.refs.templatesButton],
      ['history', this.refs.historyButton],
      ['guide', this.refs.guideButton],
      ['ai', this.refs.aiButton],
    ];

    buttons.forEach(([panelMode, button]) => button.classList.toggle('active', panelMode === mode));

    const hidden = mode === 'none';
    this.refs.panelDrawer.classList.toggle('hidden', hidden);
    if (!hidden) {
      this.refs.panelTitle.textContent = title;
      this.refs.panelMeta.textContent = meta;
    }
  }

  setPanelBody(content: HTMLElement): void {
    this.refs.panelBody.replaceChildren(content);
  }

  setTitle(title: string, subtitle: string): void {
    this.refs.title.textContent = title;
    this.refs.subtitle.textContent = subtitle;
  }

  setStatus(text: string): void {
    this.refs.statusText.textContent = text;
  }

  private bindResizer(): void {
    let dragging = false;
    const STEP = 40;

    const resize = (delta: number) => {
      const rect = this.refs.workspace.getBoundingClientRect();
      const layout = this.root.dataset.layout as LayoutMode;
      const current = parseFloat(
        getComputedStyle(this.root).getPropertyValue('--preview-size')
      ) || (layout === 'horizontal' ? rect.width / 2 : rect.height / 2);

      if (layout === 'horizontal') {
        const width = Math.min(Math.max(current + delta, 280), rect.width - 280);
        this.root.style.setProperty('--preview-size', `${width}px`);
      } else {
        const height = Math.min(Math.max(current + delta, 180), rect.height - 180);
        this.root.style.setProperty('--preview-size', `${height}px`);
      }
    };

    const onMove = (event: PointerEvent) => {
      if (!dragging) {
        return;
      }

      const rect = this.refs.workspace.getBoundingClientRect();
      const layout = this.root.dataset.layout as LayoutMode;
      if (layout === 'horizontal') {
        const width = Math.min(Math.max(event.clientX - rect.left, 280), rect.width - 280);
        this.root.style.setProperty('--preview-size', `${width}px`);
      } else {
        const height = Math.min(Math.max(event.clientY - rect.top, 180), rect.height - 180);
        this.root.style.setProperty('--preview-size', `${height}px`);
      }
    };

    this.refs.divider.addEventListener('pointerdown', (e: PointerEvent) => {
      dragging = true;
      this.refs.divider.setPointerCapture(e.pointerId);
      document.body.classList.add('is-resizing');
    });

    this.refs.divider.addEventListener('keydown', (e: KeyboardEvent) => {
      const layout = this.root.dataset.layout as LayoutMode;
      if (layout === 'horizontal') {
        if (e.key === 'ArrowLeft') { e.preventDefault(); resize(-STEP); }
        if (e.key === 'ArrowRight') { e.preventDefault(); resize(STEP); }
      } else {
        if (e.key === 'ArrowUp') { e.preventDefault(); resize(-STEP); }
        if (e.key === 'ArrowDown') { e.preventDefault(); resize(STEP); }
      }
    });

    window.addEventListener('pointermove', onMove, { signal: this.abortController.signal });
    window.addEventListener('pointerup', () => {
      dragging = false;
      document.body.classList.remove('is-resizing');
    }, { signal: this.abortController.signal });
  }

  destroy(): void {
    this.abortController.abort();
  }
}
