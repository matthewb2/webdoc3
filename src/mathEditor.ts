import { renderMathElement } from './utils/mathRender';

export interface MathEditorResult {
  latex: string;
  display: 'inline' | 'block';
}

let overlay: HTMLElement | null = null;
let preview: HTMLElement | null = null;
let textarea: HTMLTextAreaElement | null = null;
let displaySelect: HTMLSelectElement | null = null;
let resolveFn: ((v: MathEditorResult | null) => void) | null = null;
let renderTimer: number | null = null;
let previouslyFocused: HTMLElement | null = null;

function ensureDOM(): void {
  if (overlay) return;
  overlay = document.getElementById('math-editor-overlay');
  preview = document.getElementById('math-editor-preview');
  textarea = document.getElementById('math-editor-latex') as HTMLTextAreaElement | null;
  displaySelect = document.getElementById('math-editor-display') as HTMLSelectElement | null;
  if (!overlay) return;

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) { e.preventDefault(); close(null); }
  });
  document.getElementById('math-editor-cancel')?.addEventListener('click', (e) => { e.preventDefault(); close(null); });
  document.getElementById('math-editor-insert')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const latex = (textarea?.value || '').trim();
    if (!latex) { textarea?.focus(); return; }
    close({ latex, display: (displaySelect?.value as 'inline' | 'block') || 'block' });
  });

  textarea?.addEventListener('input', () => schedulePreview());
  textarea?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(null); }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      const latex = (textarea?.value || '').trim();
      if (latex) close({ latex, display: (displaySelect?.value as 'inline' | 'block') || 'block' });
    }
  });

  overlay.querySelectorAll<HTMLButtonElement>('[data-math-insert]').forEach((btn) => {
    btn.addEventListener('mousedown', (e) => e.preventDefault());
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const tpl = btn.getAttribute('data-math-insert') || '';
      const selStart = btn.getAttribute('data-math-sel-start');
      const selEnd = btn.getAttribute('data-math-sel-end');
      insertTemplate(tpl, selStart != null ? Number(selStart) : undefined, selEnd != null ? Number(selEnd) : undefined);
    });
  });
}

function insertTemplate(tpl: string, selStart?: number, selEnd?: number): void {
  if (!textarea) return;
  const start = textarea.selectionStart ?? textarea.value.length;
  const end = textarea.selectionEnd ?? start;
  const before = textarea.value.slice(0, start);
  const after = textarea.value.slice(end);
  textarea.value = before + tpl + after;
  const s = start + (selStart ?? tpl.length);
  const e = start + (selEnd ?? tpl.length);
  textarea.focus();
  textarea.setSelectionRange(s, e);
  schedulePreview();
}

function schedulePreview(): void {
  if (renderTimer != null) window.clearTimeout(renderTimer);
  renderTimer = window.setTimeout(() => { void updatePreview(); }, 150);
}

async function updatePreview(): Promise<void> {
  if (!preview || !textarea) return;
  const latex = textarea.value.trim();
  if (!latex) {
    preview.innerHTML = '<span class="math-editor-preview-empty">수식을 입력하세요</span>';
    return;
  }
  const display = (displaySelect?.value as 'inline' | 'block') || 'block';
  preview.innerHTML = '';
  const el = document.createElement('div');
  el.className = 'doc3-math doc3-math-block';
  preview.appendChild(el);
  try {
    await renderMathElement(el, latex, display);
  } catch {
    preview.innerHTML = '<span class="math-editor-preview-error">수식 렌더링 오류</span>';
  }
}

function close(result: MathEditorResult | null): void {
  console.log('[math-debug][editor-close]', { result, active: (document.activeElement as HTMLElement | null)?.tagName, activeId: (document.activeElement as HTMLElement | null)?.id || null });
  if (renderTimer != null) { window.clearTimeout(renderTimer); renderTimer = null; }
  if (overlay) overlay.style.display = 'none';
  const focusTarget = previouslyFocused;
  previouslyFocused = null;
  const fn = resolveFn;
  resolveFn = null;
  if (focusTarget && document.contains(focusTarget)) {
    focusTarget.focus({ preventScroll: true });
    console.log('[math-debug][editor-close] restored focus', { tag: focusTarget.tagName, id: focusTarget.id || null });
  } else {
    console.log('[math-debug][editor-close] no focus restore', { hadTarget: !!focusTarget, inDoc: focusTarget ? document.contains(focusTarget) : false });
  }
  fn?.(result);
}

export function openMathEditor(initial?: { latex?: string; display?: 'inline' | 'block' }): Promise<MathEditorResult | null> {
  ensureDOM();
  if (!overlay || !textarea || !preview) return Promise.resolve(null);
  previouslyFocused = (document.activeElement as HTMLElement | null);
  textarea.value = initial?.latex || '';
  if (displaySelect) displaySelect.value = initial?.display || 'block';
  overlay.style.display = 'flex';
  schedulePreview();
  setTimeout(() => { textarea?.focus(); textarea?.setSelectionRange(textarea.value.length, textarea.value.length); }, 0);
  return new Promise((resolve) => { resolveFn = resolve; });
}
