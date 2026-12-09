## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-09T09:38:58Z · c1
  beforeafter is great, but slider can only move by clicking, why can't we drag and slide it? olso, can you put some subtle arrow indicators to indicate that it is a slider?
  - **claude:b9a31f8c** · 2026-12-09T09:46:01Z · c2
    Both done in 7591f03.

    - **Dragging:** the divider was an unseen range input over the picture. A press on its track jumps, but a range drags only from its thumb, and that thumb was invisible. Now the picture takes the pointer itself: a press anywhere puts the divider there, and the divider follows the pointer until you let go (the pointer is captured). Scrolling up and down on a phone still scrolls the page. The range stays for the arrow keys and screen readers, and it takes the focus on a press, so the keys carry on from where you left off.
    - **The indicator:** a round, slightly see-through white grip in the middle of the divider, with two small arrows (left and right), shadowed like the divider. It gets a focus ring when the range has the keyboard's focus.

    Tested in Chrome and WebKit on the test page: a press at 10%, a drag to 40% and on to the right edge, and no movement after release. One browser difference: Chrome stops telling a frame about pointer moves once the pointer leaves it, so a drag past the picture's edge leaves the divider where the pointer went out, within a pixel of the edge on a normal drag.

    The `preview.png` predates the grip; I'll retake it if you'd like the grip shown there.
