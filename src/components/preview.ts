import { clamp } from '../utils/helpers';

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 5;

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

  constructor(container: HTMLElement) {
    container.innerHTML = `
      <div class="preview-pane-root">
        <div class="preview-actions">
          <button type="button" class="icon-button" data-preview-action="zoom-out" title="缩小">-</button>
          <button type="button" class="icon-button" data-preview-action="fit" title="适应视口">口</button>
          <button type="button" class="icon-button" data-preview-action="reset" title="重置缩放">◎</button>
          <button type="button" class="icon-button" data-preview-action="zoom-in" title="放大">+</button>
          <span class="zoom-value">100%</span>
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

  /* ── Mouse / wheel interaction ── */

  private initInteraction(): void {
    this.stage.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    this.stage.addEventListener('mousedown', (e) => this.onDragStart(e));
    window.addEventListener('mousemove', (e) => this.onDragMove(e));
    window.addEventListener('mouseup', () => this.onDragEnd());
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

  private onDragStart(e: MouseEvent): void {
    if (e.button !== 0 || (e.target as HTMLElement).closest('.preview-actions')) return;
    this.isDragging = true;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.panStartX = this.panX;
    this.panStartY = this.panY;
    this.stage.classList.add('is-grabbing');
  }

  private onDragMove(e: MouseEvent): void {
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
    this.svgHost.innerHTML = svg;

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
    this.svgHost.style.transition = animate ? 'transform 0.18s ease' : 'none';
    this.svgHost.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoom})`;
    this.zoomValue.textContent = `${Math.round(this.zoom * 100)}%`;
  }
}
