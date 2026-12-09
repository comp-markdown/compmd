// Where a component's `expand` goes when its box isn't in the window it shows over (spec §7.4): a component in a
// sandbox's frame of its own asks the page around the frame, whose box for the use expands.

/**
 * What expands a component's box for it, other than the renderer's own popover in the component's window. `ask` passes
 * on the component's `expand(on)`; `told` is called each time the box shows over the window or goes back, until the
 * component is gone (`forget`).
 *
 * @example
 * const expansion: ExpansionHost = { ask: (on, told) => { asking = told; parent.expand(on); }, forget: () => (asking = undefined) };
 */
export interface ExpansionHost {
  ask(on: boolean, told: (expanded: boolean) => void): void;
  forget(told: (expanded: boolean) => void): void;
}
