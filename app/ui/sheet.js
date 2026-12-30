import { _ } from "../lib.js";
import { html, Icon, useEffect, useRef } from "./h.js";
import { calm } from "./move.js";

// A native dialog gives us focus trapping, Escape and the backdrop for free.
export function Sheet({ title, onClose, children }) {
  const dialog = useRef();
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  // Slides away before it goes. Buttons inside a sheet that lead somewhere else don't wait for this.
  const leaving = useRef(false);
  const leave = () => {
    if (calm()) return onClose();
    if (leaving.current) return;
    leaving.current = true;
    dialog.current.classList.add("leaving");
    setTimeout(onClose, 190);
  };
  return html`<dialog class="sheet" ref=${dialog} aria-label=${title} onCancel=${(event) => { event.preventDefault(); leave(); }}
    onClick=${(event) => event.target === dialog.current && leave()}>
    <div class="sheet-body">
      <header><h2>${title}</h2><button class="icon-btn" onClick=${leave} aria-label=${_("Close", "Fechar", "Cerrar")}><${Icon} name="close" /></button></header>
      ${children}
    </div>
  </dialog>`;
}
