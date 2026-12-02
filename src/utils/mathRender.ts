export async function typesetMathElements(elements: Element[]): Promise<void> {
  const MJ = (window as any).MathJax;
  if (!MJ || !elements || elements.length === 0) return;
  try {
    if (MJ.startup?.promise) await MJ.startup.promise;
    if (typeof MJ.typesetClear === 'function') MJ.typesetClear(elements);
    if (typeof MJ.typesetPromise === 'function') await MJ.typesetPromise(elements);
  } catch (err) {
    console.warn('[math] typeset failed', err);
  }
}

export function setMathElementContent(el: HTMLElement, latex: string, display: 'inline' | 'block'): void {
  el.dataset.latex = latex;
  el.dataset.display = display;
  el.contentEditable = 'false';
  el.classList.add('doc3-math');
  el.classList.toggle('doc3-math-block', display === 'block');
  el.classList.toggle('doc3-math-inline', display !== 'block');
  // MathJax가 처리할 원본 텍스트를 설정
  el.textContent = display === 'block' ? `$$${latex}$$` : `\\(${latex}\\)`;
}

export async function renderMathElement(el: HTMLElement, latex: string, display: 'inline' | 'block'): Promise<void> {
  setMathElementContent(el, latex, display);
  await typesetMathElements([el]);
}
