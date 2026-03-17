import 'monaco-editor/min/vs/editor/editor.main.css';
import type { TemplateItem } from '../types';
import { monaco } from '../core/monaco';

let languageRegistered = false;

function registerMermaidLanguage(templates: TemplateItem[]): void {
  if (languageRegistered) {
    return;
  }

  monaco.languages.register({ id: 'mermaid' });
  monaco.languages.setMonarchTokensProvider('mermaid', {
    tokenizer: {
      root: [
        [/%%.*$/, 'comment'],
        [/\b(graph|flowchart|sequenceDiagram|classDiagram|stateDiagram(?:-v2)?|erDiagram|journey|gantt|pie|quadrantChart|requirementDiagram|gitGraph|C4Context|C4Container|C4Component|C4Dynamic|C4Deployment|mindmap|timeline|sankey-beta|block-beta|radar)\b/, 'keyword'],
        [/\b(subgraph|section|participant|class|state|title|dateFormat|autonumber)\b/, 'keyword.control'],
        [/\b(TD|TB|BT|RL|LR)\b/, 'type.identifier'],
        [/\{|\}|\[|\]|\(|\)|\|/, 'delimiter.bracket'],
        [/-->|==>|-.->|<\|--|--\|>/, 'operators'],
        [/"[^"]*"/, 'string'],
        [/[A-Za-z_][\w-]*/, 'identifier'],
      ],
    },
  });

  monaco.languages.setLanguageConfiguration('mermaid', {
    comments: { lineComment: '%%' },
    brackets: [
      ['[', ']'],
      ['(', ')'],
      ['{', '}'],
    ],
    autoClosingPairs: [
      { open: '[', close: ']' },
      { open: '(', close: ')' },
      { open: '{', close: '}' },
      { open: '"', close: '"' },
    ],
  });

  monaco.languages.registerCompletionItemProvider('mermaid', {
    provideCompletionItems: (model, position) => {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      const suggestions: monaco.languages.CompletionItem[] = templates.map((template, index) => ({
        label: template.name,
        kind: monaco.languages.CompletionItemKind.Snippet,
        insertText: template.code,
        insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
        detail: template.description,
        sortText: `0${index}`,
        range,
      }));

      suggestions.push(
        {
          label: 'graph TD',
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: 'graph TD\n    A[开始] --> B[结束]',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: '基础流程图',
          range,
        },
        {
          label: 'sequenceDiagram',
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText:
            'sequenceDiagram\n    participant A as 用户\n    participant B as 系统\n    A->>B: 请求',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: '基础时序图',
          range,
        }
      );

      return { suggestions };
    },
  });

  languageRegistered = true;
}

export class MermaidEditor {
  private readonly editor: monaco.editor.IStandaloneCodeEditor;

  constructor(container: HTMLElement, templates: TemplateItem[], theme: 'vs' | 'vs-dark') {
    registerMermaidLanguage(templates);

    this.editor = monaco.editor.create(container, {
      value: '',
      language: 'mermaid',
      theme,
      automaticLayout: true,
      minimap: { enabled: false },
      fontSize: 14,
      lineHeight: 22,
      lineNumbers: 'on',
      roundedSelection: false,
      scrollBeyondLastLine: false,
      wordWrap: 'on',
      suggest: {
        preview: true,
      },
      padding: { top: 16, bottom: 24 },
    });
  }

  onChange(callback: (value: string) => void): void {
    this.editor.onDidChangeModelContent(() => callback(this.getValue()));
  }

  getValue(): string {
    return this.editor.getValue();
  }

  setValue(value: string): void {
    this.editor.setValue(value);
  }

  setTheme(theme: 'vs' | 'vs-dark'): void {
    monaco.editor.setTheme(theme);
  }

  focus(): void {
    this.editor.focus();
  }

  clearError(): void {
    const model = this.editor.getModel();
    if (model) {
      monaco.editor.setModelMarkers(model, 'mermaid', []);
    }
  }

  setError(message: string, line?: number, column?: number): void {
    const model = this.editor.getModel();
    if (!model) {
      return;
    }

    const lineNumber = line && line > 0 ? line : 1;
    const columnNumber = column && column > 0 ? column : 1;

    monaco.editor.setModelMarkers(model, 'mermaid', [
      {
        severity: monaco.MarkerSeverity.Error,
        message,
        startLineNumber: lineNumber,
        startColumn: columnNumber,
        endLineNumber: lineNumber,
        endColumn: columnNumber + 1,
      },
    ]);
  }
}
