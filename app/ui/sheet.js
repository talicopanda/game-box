import { _ } from "../lib.js";
import { html, Icon, useEffect, useRef } from "./h.js";

// A native dialog gives us focus trapping, Escape and the backdrop for free.
export function Sheet({ title, onClose, children }) {
  const dialog = useRef();
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  return html`<dialog class="sheet" ref=${dialog} aria-label=${title} onCancel=${(event) => { event.preventDefault(); onClose(); }}
    onClick=${(event) => event.target === dialog.current && onClose()}>
    <div class="sheet-body">
      <header><h2>${title}</h2><button class="icon-btn" onClick=${onClose} aria-label=${_("Close", "Fechar", "Cerrar")}><${Icon} name="close" /></button></header>
      ${children}
    </div>
  </dialog>`;
}
