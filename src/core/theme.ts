import type { ThemeMode, ZToolsApi } from '../types';

export function resolveThemeMode(ztools?: ZToolsApi): ThemeMode {
  return ztools?.isDarkColors() ? 'dark' : 'light';
}

export function resolveEditorTheme(themeMode: ThemeMode): 'vs' | 'vs-dark' {
  return themeMode === 'dark' ? 'vs-dark' : 'vs';
}

export function resolveMermaidTheme(themeMode: ThemeMode): 'default' | 'dark' {
  return themeMode === 'dark' ? 'dark' : 'default';
}

export function applyDocumentTheme(themeMode: ThemeMode): void {
  document.documentElement.dataset.theme = themeMode;
}
