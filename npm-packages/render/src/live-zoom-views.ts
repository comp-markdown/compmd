// The zoom views in the page, which a window measures at once before it says it settled (docs/sandbox-protocol.md,
// Settled): a view measures itself after a resize only in an animation frame, which a browser doesn't run in a frame it
// doesn't draw (one off screen), so its measure would come once the frame is drawn, and the drawing would move then.

/** A view that measures its drawing again, and says whether that changed how the view shows it. */
export interface MeasuredView {
  /** The document the view is in. */
  readonly document: Document;
  measure(): boolean;
}

const views = new Set<MeasuredView>();

/** Adds `view` to those {@link measureZoomViews} measures, until {@link forgetZoomView}. */
export function registerZoomView(view: MeasuredView): void {
  views.add(view);
}

/** `view` is gone: it is measured no more. */
export function forgetZoomView(view: MeasuredView): void {
  views.delete(view);
}

/**
 * Measures every zoom view in `document` now, laying it out, and says whether any shows its drawing otherwise than it
 * did. Then each is as a measure gives it, so the measure its resize asks for later, in an animation frame, changes
 * nothing.
 *
 * @param document - The window's document: a frame measures its own views, a host's page its own.
 * @returns Whether any view changed, so the window lays out again.
 *
 * @example
 * if (measureZoomViews(document)) settleAgain();
 */
export function measureZoomViews(document: Document): boolean {
  let changed = false;
  for (const view of views) if (view.document === document && view.measure()) changed = true;
  return changed;
}
