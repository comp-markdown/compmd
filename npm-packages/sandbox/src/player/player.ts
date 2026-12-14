// The player page's script, `player.js` in the frames' bundle (docs/embeds-under-the-host-policy.md, decisions 1 to 3):
// it frames the provider's page its parent sends it, and nothing else. It takes nothing from its own address, and only
// the first player message, only from its parent (`parentMessageOf`), which it asks once it listens (`PLAYER_READY`).

import { providerFrame } from "../player-frame.ts";
import { parentMessageOf } from "./parent-message.ts";
import { PLAYER_READY } from "./player-ready.ts";

function framePage(event: MessageEvent): void {
  const message = parentMessageOf(event, window);
  if (!message) return;
  window.removeEventListener("message", framePage);
  document.body.append(providerFrame(document, message, message.title));
}

window.addEventListener("message", framePage);
if (window.parent !== window) window.parent.postMessage(PLAYER_READY, "*");
