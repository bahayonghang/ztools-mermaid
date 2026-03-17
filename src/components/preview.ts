import { clamp } from '../utils/helpers';

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 5;

/** 对 Mermaid 渲染输出的 SVG 进行基本安全过滤 */
function sanitizeSvg(raw: string): SVGSVGElement | HTMLElement {
  const doc = new DOMParser().parseFromString(raw, 'image/svg+xml');
  const svg = doc.documentElement;

  // 移除危险元素
  const dangerous = svg.querySelectorAll('script, foreignObject, iframe, object, embed');
  dangerous.forEach((el) => el.remove());

  // 移除所有 on* 事件属性
  const allElements = svg.querySelectorAll('*');
  allElements.forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.startsWith('on')) {
        el.removeAttribute(attr.name);
      }
    }
  });

  return svg;
}

export class PreviewPane {
  readonly root: HTMLElement;
  readonly stage: HTMLElement;
  readonly svgHost: HTMLElement;
  readonly emptyState: HTMLElement;
  readonly errorState: HTMLElement;
  readonly errorMessage: HTMLElement;
  readonly zoomValue: HTMLElement;

  private zoom = 1;
  private panX = 0;
  private panY = 0;

  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private panStartX = 0;
  private panStartY = 0;
  private readonly abortController = new AbortController();

  constructor(container: HTMLElement) {
    container.innerHTML = `
      <div class="preview-pane-root">
        <div class="preview-actions" role="toolbar" aria-label="缩放控制">
          <button type="button" class="icon-button" data-preview-action="zoom-out" title="缩小" aria-label="缩小"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="8" x2="13" y2="8"/></svg></button>
          <button type="button" class="icon-button" data-preview-action="fit" title="适应视口" aria-label="适应视口"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5V3a1 1 0 011-1h2M11 2h2a1 1 0 011 1v2M14 11v2a1 1 0 01-1 1h-2M5 14H3a1 1 0 01-1-1v-2"/></svg></button>
          <button type="button" class="icon-button" data-preview-action="reset" title="重置缩放" aria-label="重置缩放"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="8" cy="8" r="5"/><circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none"/></svg></button>
          <button type="button" class="icon-button" data-preview-action="zoom-in" title="放大" aria-label="放大"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="8" x2="13" y2="8"/><line x1="8" y1="3" x2="8" y2="13"/></svg></button>
          <span class="zoom-value" aria-live="polite">100%</span>
        </div>
        <div class="preview-stage">
          <div class="preview-empty-state">输入 Mermaid 代码后即可实时预览。</div>
          <div class="preview-error-state hidden">
            <h3>渲染失败</h3>
            <p></p>
          </div>
          <div class="preview-svg-host"></div>
        </div>
      </div>
    `;

    this.root = container.querySelector('.preview-pane-root') as HTMLElement;
    this.stage = container.querySelector('.preview-stage') as HTMLElement;
    this.svgHost = container.querySelector('.preview-svg-host') as HTMLElement;
    this.emptyState = container.querySelector('.preview-empty-state') as HTMLElement;
    this.errorState = container.querySelector('.preview-error-state') as HTMLElement;
    this.errorMessage = this.errorState.querySelector('p') as HTMLElement;
    this.zoomValue = container.querySelector('.zoom-value') as HTMLElement;

    // Button controls
    container.querySelectorAll<HTMLButtonElement>('[data-preview-action]').forEach((button) => {
      button.addEventListener('click', () => {
        const action = button.dataset.previewAction;
        if (action === 'zoom-in') this.zoomByStep(0.15);
        if (action === 'zoom-out') this.zoomByStep(-0.15);
        if (action === 'fit') this.fitToViewport();
        if (action === 'reset') this.resetView();
      });
    });

    this.initInteraction();
  }

  /* ── Pointer / wheel interaction ── */

  private initInteraction(): void {
    this.stage.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    this.stage.addEventListener('pointerdown', (e) => this.onDragStart(e));
    window.addEventListener('pointermove', (e) => this.onDragMove(e), { signal: this.abortController.signal });
    window.addEventListener('pointerup', () => this.onDragEnd(), { signal: this.abortController.signal });
  }

  destroy(): void {
    this.abortController.abort();
  }

  /** Zoom toward cursor position */
  private onWheel(e: WheelEvent): void {
    e.preventDefault();

    const rect = this.stage.getBoundingClientRect();
    const cursorX = e.clientX - rect.left;
    const cursorY = e.clientY - rect.top;

    const delta = clamp(-e.deltaY * 0.001, -0.3, 0.3);
    const oldZoom = this.zoom;
    const newZoom = clamp(oldZoom * (1 + delta), MIN_ZOOM, MAX_ZOOM);

    // Keep the point under cursor stationary
    this.panX = cursorX - ((cursorX - this.panX) / oldZoom) * newZoom;
    this.panY = cursorY - ((cursorY - this.panY) / oldZoom) * newZoom;
    this.zoom = newZoom;

    this.applyTransform(false);
  }

  private onDragStart(e: PointerEvent): void {
    if (e.button !== 0 || (e.target as HTMLElement).closest('.preview-actions')) return;
    this.isDragging = true;
    this.stage.setPointerCapture(e.pointerId);
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.panStartX = this.panX;
    this.panStartY = this.panY;
    this.stage.classList.add('is-grabbing');
  }

  private onDragMove(e: PointerEvent): void {
    if (!this.isDragging) return;
    e.preventDefault();
    this.panX = this.panStartX + (e.clientX - this.dragStartX);
    this.panY = this.panStartY + (e.clientY - this.dragStartY);
    this.applyTransform(false);
  }

  private onDragEnd(): void {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.stage.classList.remove('is-grabbing');
  }

  /* ── Public API ── */

  showPlaceholder(message: string): void {
    this.emptyState.textContent = message;
    this.emptyState.classList.remove('hidden');
    this.errorState.classList.add('hidden');
    this.svgHost.innerHTML = '';
    this.resetView();
  }

  showError(message: string): void {
    this.emptyState.classList.add('hidden');
    this.errorState.classList.remove('hidden');
    this.errorMessage.textContent = message;
    this.svgHost.innerHTML = '';
    this.resetView();
  }

  renderSvg(svg: string): void {
    this.emptyState.classList.add('hidden');
    this.errorState.classList.add('hidden');
    this.svgHost.innerHTML = '';
    this.svgHost.appendChild(sanitizeSvg(svg));

    // Normalize SVG to its intrinsic size for transform-based viewport
    const svgEl = this.getCurrentSvg();
    if (svgEl) {
      const vb = svgEl.viewBox?.baseVal;
      if (vb && vb.width > 0 && vb.height > 0) {
        svgEl.setAttribute('width', String(vb.width));
        svgEl.setAttribute('height', String(vb.height));
      }
      svgEl.style.maxWidth = 'none';
    }

    requestAnimationFrame(() => this.fitToViewport());
  }

  getCurrentSvg(): SVGSVGElement | null {
    return this.svgHost.querySelector('svg');
  }

  resetZoom(): void {
    this.resetView();
  }

  /* ── Internal ── */

  private resetView(): void {
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.applyTransform(true);
  }

  /** Fit SVG content into the visible stage area with padding */
  private fitToViewport(): void {
    const svg = this.getCurrentSvg();
    if (!svg) {
      this.resetView();
      return;
    }

    const stageRect = this.stage.getBoundingClientRect();
    const padding = 40;
    const availW = stageRect.width - padding * 2;
    const availH = stageRect.height - padding * 2;

    let svgW: number;
    let svgH: number;

    try {
      const bbox = svg.getBBox();
      svgW = bbox.width;
      svgH = bbox.height;
    } catch {
      svgW = svg.clientWidth || 1;
      svgH = svg.clientHeight || 1;
    }

    if (svgW <= 0 || svgH <= 0) {
      this.resetView();
      return;
    }

    const fitZoom = clamp(Math.min(availW / svgW, availH / svgH), MIN_ZOOM, MAX_ZOOM);
    const scaledW = svgW * fitZoom;
    const scaledH = svgH * fitZoom;

    this.zoom = fitZoom;
    this.panX = (stageRect.width - scaledW) / 2;
    this.panY = (stageRect.height - scaledH) / 2;

    this.applyTransform(true);
  }

  /** Zoom in/out around stage center (for button controls) */
  private zoomByStep(step: number): void {
    const oldZoom = this.zoom;
    const newZoom = clamp(+(oldZoom + step).toFixed(2), MIN_ZOOM, MAX_ZOOM);

    const stageRect = this.stage.getBoundingClientRect();
    const cx = stageRect.width / 2;
    const cy = stageRect.height / 2;

    this.panX = cx - ((cx - this.panX) / oldZoom) * newZoom;
    this.panY = cy - ((cy - this.panY) / oldZoom) * newZoom;
    this.zoom = newZoom;

    this.applyTransform(true);
  }

  private applyTransform(animate: boolean): void {
    this.svgHost.style.transition = animate ? 'transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
    this.svgHost.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoom})`;
    this.zoomValue.textContent = `${Math.round(this.zoom * 100)}%`;
  }
}
