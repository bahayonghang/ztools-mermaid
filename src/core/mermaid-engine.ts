import mermaid from 'mermaid';
import type { RenderResult, ThemeMode } from '../types';
import { inferDiagramType } from '../utils/helpers';
import { resolveMermaidTheme } from './theme';

function parseErrorLocation(message: string): { line?: number; column?: number } {
  const lineMatch = message.match(/line\s+(\d+)/i);
  const columnMatch = message.match(/column\s+(\d+)/i);
  return {
    line: lineMatch ? Number(lineMatch[1]) : undefined,
    column: columnMatch ? Number(columnMatch[1]) : undefined,
  };
}

function extractSvgSize(svg: string): { width: number; height: number } {
  const viewBoxMatch = svg.match(/viewBox="([\d.\s-]+)"/i);
  if (viewBoxMatch) {
    const values = viewBoxMatch[1].trim().split(/\s+/).map(Number);
    if (values.length === 4) {
      return {
        width: values[2] || 1200,
        height: values[3] || 800,
      };
    }
  }

  const widthMatch = svg.match(/width="([\d.]+)"/i);
  const heightMatch = svg.match(/height="([\d.]+)"/i);
  return {
    width: widthMatch ? Number(widthMatch[1]) : 1200,
    height: heightMatch ? Number(heightMatch[1]) : 800,
  };
}

export class MermaidEngine {
  private renderSequence = 0;
  private themeMode: ThemeMode;
  private configDirty = true;

  constructor(themeMode: ThemeMode) {
    this.themeMode = themeMode;
  }

  setTheme(themeMode: ThemeMode): void {
    if (this.themeMode !== themeMode) {
      this.themeMode = themeMode;
      this.configDirty = true;
    }
  }

  private configure(): void {
    if (!this.configDirty) {
      return;
    }

    mermaid.initialize({
      startOnLoad: false,
      theme: resolveMermaidTheme(this.themeMode),
      securityLevel: 'strict',
      flowchart: {
        useMaxWidth: true,
        htmlLabels: true,
      },
      sequence: {
        useMaxWidth: true,
        showSequenceNumbers: true,
      },
      gantt: {
        useMaxWidth: true,
      },
    });
    this.configDirty = false;
  }

  async render(code: string): Promise<RenderResult> {
    try {
      this.configure();
      const { svg } = await mermaid.render(`mermaid-${this.renderSequence += 1}`, code);
      return {
        ok: true,
        svg,
        diagramType: inferDiagramType(code),
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Mermaid 渲染失败';
      return {
        ok: false,
        message,
        ...parseErrorLocation(message),
      };
    }
  }

  async exportSvg(code: string): Promise<string> {
    const result = await this.render(code);
    if (!result.ok) {
      throw new Error(result.message);
    }
    return result.svg;
  }

  async exportPng(code: string, scale = 2): Promise<Blob> {
    const svg = await this.exportSvg(code);
    const { width, height } = extractSvgSize(svg);

    return new Promise<Blob>((resolve, reject) => {
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const image = new Image();

      image.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(width * scale);
        canvas.height = Math.ceil(height * scale);
        const context = canvas.getContext('2d');
        if (!context) {
          URL.revokeObjectURL(url);
          reject(new Error('无法初始化 Canvas'));
          return;
        }

        context.fillStyle = getComputedStyle(document.documentElement)
          .getPropertyValue('--bg-canvas')
          .trim() || (this.themeMode === 'dark' ? '#111827' : '#ffffff');
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.scale(scale, scale);
        context.drawImage(image, 0, 0, width, height);

        canvas.toBlob((pngBlob) => {
          URL.revokeObjectURL(url);
          if (!pngBlob) {
            reject(new Error('无法生成 PNG'));
            return;
          }
          resolve(pngBlob);
        }, 'image/png');
      };

      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('无法加载 SVG 图像'));
      };

      image.src = url;
    });
  }
}
