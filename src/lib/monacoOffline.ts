import { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor/editor/editor.api';
// Register line/block comment actions (Ctrl+/ / Cmd+/) which are omitted from bare editor.api
import 'monaco-editor/editor/contrib/comment/browser/comment';
import 'monaco-editor/languages/definitions/sql/register';
import 'monaco-editor/languages/definitions/python/register';
import 'monaco-editor/languages/definitions/markdown/register';
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker';

let configured = false;

export type MonacoLanguageApi = Pick<typeof monaco, 'languages'>;

export function applyPracticeLanguageConfigs(monacoApi: MonacoLanguageApi): void {
  monacoApi.languages.setLanguageConfiguration('sql', {
    comments: {
      lineComment: '--',
      blockComment: ['/*', '*/'],
    },
    brackets: [
      ['{', '}'],
      ['[', ']'],
      ['(', ')'],
    ],
    autoClosingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '(', close: ')' },
      { open: '"', close: '"' },
      { open: "'", close: "'" },
    ],
    surroundingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '(', close: ')' },
      { open: '"', close: '"' },
      { open: "'", close: "'" },
    ],
  });

  monacoApi.languages.setLanguageConfiguration('python', {
    comments: {
      lineComment: '#',
      blockComment: ["'''", "'''"],
    },
    brackets: [
      ['{', '}'],
      ['[', ']'],
      ['(', ')'],
    ],
    autoClosingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '(', close: ')' },
      { open: '"', close: '"', notIn: ['string'] },
      { open: "'", close: "'", notIn: ['string', 'comment'] },
    ],
    surroundingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '(', close: ')' },
      { open: '"', close: '"' },
      { open: "'", close: "'" },
    ],
  });
}

export function configureOfflineMonaco(): void {
  if (configured || typeof window === 'undefined') return;
  configured = true;

  const g = self as unknown as {
    MonacoEnvironment?: {
      getWorker: (_moduleId: string, _label: string) => Worker;
    };
  };

  g.MonacoEnvironment = {
    getWorker() {
      return new EditorWorker();
    },
  };

  // Pre-configure comment & bracket rules for SQL/Snowflake and Python/DSA/PySpark
  applyPracticeLanguageConfigs(monaco);

  // Point @monaco-editor/react at the locally bundled Monaco instance so it never fetches from jsDelivr CDN offline.
  loader.config({ monaco });
}
