import { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor/editor/editor.api';
import 'monaco-editor/languages/definitions/sql/register';
import 'monaco-editor/languages/definitions/python/register';
import 'monaco-editor/languages/definitions/markdown/register';
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker';

let configured = false;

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

  // Point @monaco-editor/react at the locally bundled Monaco instance so it never fetches from jsDelivr CDN offline.
  loader.config({ monaco });
}
