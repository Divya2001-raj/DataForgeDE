import React from 'react';

export function stripMarkdownSyntax(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`/g, '')
    .replace(/\*\*/g, '')
    .trim();
}

export function renderCleanText(raw: string): React.ReactNode {
  if (!raw) return null;
  const normalized = raw.replace(/^#{1,6}\s+/gm, '');
  const segments = normalized.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return segments.map((seg, idx) => {
    if (seg.startsWith('`') && seg.endsWith('`') && seg.length >= 2) {
      return (
        <code
          key={idx}
          className="font-mono text-[0.9em] px-1.5 py-0.5 rounded bg-elevated border border-subtle text-primary"
        >
          {seg.slice(1, -1)}
        </code>
      );
    }
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length >= 4) {
      return (
        <strong key={idx} className="font-semibold text-primary">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    return (
      <React.Fragment key={idx}>
        {seg.replace(/`/g, '').replace(/\*\*/g, '')}
      </React.Fragment>
    );
  });
}

export function renderCleanMultiline(raw: string): React.ReactNode {
  if (!raw) return null;
  const lines = raw.split('\n');
  const blocks: React.ReactNode[] = [];
  let inCode = false;
  let codeLines: string[] = [];

  const flushCode = (key: string) => {
    if (codeLines.length === 0) return;
    blocks.push(
      <pre
        key={key}
        className="rounded-xl border border-subtle bg-editor p-3 font-mono text-[11px] text-primary overflow-x-auto leading-relaxed my-1.5"
      >
        <code>{codeLines.join('\n')}</code>
      </pre>
    );
    codeLines = [];
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      if (inCode) {
        flushCode(`code-${idx}`);
        inCode = false;
      } else {
        inCode = true;
      }
      return;
    }
    if (inCode) {
      codeLines.push(line);
      return;
    }
    if (!trimmed) {
      return;
    }
    if (/^#{1,6}\s+/.test(trimmed)) {
      blocks.push(
        <div
          key={`hd-${idx}`}
          className="font-display font-bold text-primary text-xs sm:text-[13px] pt-1"
        >
          {renderCleanText(trimmed.replace(/^#{1,6}\s+/, ''))}
        </div>
      );
      return;
    }
    if (/^[-*•]\s+/.test(trimmed)) {
      blocks.push(
        <div key={`li-${idx}`} className="flex items-start gap-2 leading-relaxed">
          <span className="text-accent font-bold shrink-0">•</span>
          <span>{renderCleanText(trimmed.replace(/^[-*•]\s+/, ''))}</span>
        </div>
      );
      return;
    }
    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed">
        {renderCleanText(line)}
      </p>
    );
  });

  if (inCode) {
    flushCode('code-end');
  }

  return <div className="space-y-1.5">{blocks}</div>;
}
