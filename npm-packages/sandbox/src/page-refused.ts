// A use whose component asked to show a page the host won't frame (spec §7.4, `frame`; docs/embeds.md, decision 6): its
// box shows the host's line and the use's fallback, which for an embed is the author's link. Nothing of the
// component's ask reaches the reader: its URL could carry what a strict component was given.

/**
 * What covers a use's box in place of a page the host refused: "This can't open here:" and a copy of `fallback`, over
 * the whole box.
 *
 * @example
 * sizer.append(pageRefusedNotice(document, fallback));
 */
export function pageRefusedNotice(document: Document, fallback: Element): HTMLElement {
  const notice = document.createElement("div");
  notice.className = "compmd-page-refused";
  notice.setAttribute("role", "note");
  notice.style.cssText = "position: absolute; inset: 0; overflow: auto; display: flex; flex-direction: column; justify-content: center; gap: 0.5em; padding: 0.5em;";
  const line = notice.appendChild(document.createElement("p"));
  line.style.margin = "0";
  line.textContent = "This can't open here:";
  notice.append(fallback.cloneNode(true));
  return notice;
}
