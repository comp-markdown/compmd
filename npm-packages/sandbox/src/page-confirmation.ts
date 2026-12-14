// A strict use whose component asked to show a page in its box (spec §7.4, `frame`; docs/embeds.md, decision 6): the
// host's page asks the reader first, in the box, with the page's full address, since the address is the component's
// and could carry what it was given. Only the reader's click on the host's own button opens it.

/**
 * What covers a use's box until the reader confirms the page at `url`: "Open this page here?", the full address, an
 * Open button, and a copy of `fallback` (for an embed, the author's link). `open` is called on the reader's click on
 * Open, and only then.
 *
 * @example
 * cover(pageConfirmation(document, page.url, fallback, () => cover(playerFrame(document, page, title, player))));
 */
export function pageConfirmation(document: Document, url: string, fallback: Element | undefined, open: () => void): HTMLElement {
  const question = document.createElement("div");
  question.className = "compmd-page-confirmation";
  question.setAttribute("role", "group");
  question.setAttribute("aria-label", "Open this page here?");
  question.style.cssText = "position: absolute; inset: 0; overflow: auto; display: flex; flex-direction: column; justify-content: center; align-items: flex-start; gap: 0.5em; padding: 0.5em;";
  const line = question.appendChild(document.createElement("p"));
  line.style.margin = "0";
  line.textContent = "Open this page here?";
  const address = question.appendChild(document.createElement("code"));
  address.style.overflowWrap = "anywhere";
  address.textContent = url;
  const button = question.appendChild(document.createElement("button"));
  button.type = "button";
  button.textContent = "Open";
  button.addEventListener("click", (event) => {
    if (event.isTrusted) open();
  });
  if (fallback) question.append(fallback.cloneNode(true));
  return question;
}
