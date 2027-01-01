/** Share of its normal size a long text may shrink to. */
const SMALLEST = 0.55;
const STEP = 0.05;

/** Long texts get smaller until they fit their window. The stylesheets use --fit. */
export function shrinkToFit(window: HTMLElement, body: HTMLElement) {
  window.style.removeProperty('--fit');
  for (let size = 1; size > SMALLEST && body.scrollHeight > body.clientHeight + 1; size -= STEP) {
    window.style.setProperty('--fit', size.toFixed(2));
  }
}
