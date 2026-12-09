/* One card per Printify garment (Willy, 09.12.2026).
 * Printify sells each size as its own row (same printifyProductId, own printifyVariantId + own signed quote).
 * supplier-bridge.js shows those rows as ONE grid card (window.nordicPrintifyGroups); this file lets the customer
 * pick the size (and colour, if the garment has several) on that card. The chosen size row itself is put in the
 * cart, so checkout sends that size's own printifyVariantId and signed quote – prices are not touched here.
 */
(function () {
  "use strict";
  const NOK_PER_EUR = 11.7;
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function groups() { return window.nordicPrintifyGroups || {}; }
  function groupByCard(id) { return groups()[String(id)] || null; }
  function groupByRow(id) {
    const all = groups();
    for (const k of Object.keys(all)) if (all[k].rows.some(r => String(r.id) === String(id))) return all[k];
    return null;
  }
  function cartObject() {
    if (typeof cartState !== "undefined") return cartState;
    if (typeof cart !== "undefined" && !(cart instanceof Element)) return cart;
    return null;
  }
  function redrawCart() { if (typeof renderCart === "function") renderCart(); else if (typeof rc === "function") rc(); }
  function saveCart() { if (window.NordicCommerce && typeof window.NordicCommerce.saveCart === "function") window.NordicCommerce.saveCart(); }
  function formatNok(nok) {
    try { if (typeof money === "function") return money(nok / NOK_PER_EUR); } catch (_) {}
    return new Intl.NumberFormat("nb-NO", { style: "currency", currency: "NOK", maximumFractionDigits: 0 }).format(nok);
  }
  function addRow(rowId) {
    const fn = window.nordicPrintifyNativeAdd || (typeof add === "function" ? add : null);
    if (fn) fn(Number(rowId));
    saveCart();
  }
  function replaceLine(fromId, toId) {
    const c = cartObject();
    if (!c) return;
    const q = Number(c[fromId]) || 1;
    if (String(fromId) === String(toId)) return;
    delete c[fromId];
    c[toId] = (Number(c[toId]) || 0) + q;
    redrawCart();
    saveCart();
  }

  // ------------------------------------------------------------------ chooser
  let modal;
  function ensureModal() {
    if (modal) return modal;
    const style = document.createElement("style");
    style.textContent = ".pfs-wrap{position:fixed;inset:0;z-index:96;background:#0009;display:none;place-items:center;padding:16px}.pfs-wrap.open{display:grid}.pfs-card{width:min(440px,100%);max-height:92vh;overflow:auto;background:#fff;color:#172033;border-radius:16px;padding:20px;box-shadow:0 30px 90px #0006;font-family:inherit}.pfs-card img{width:100%;max-height:300px;object-fit:contain;border-radius:12px;background:#f3f5f8}.pfs-card h3{margin:12px 0 4px;font-size:18px;line-height:1.3}.pfs-label{display:block;font-size:13px;font-weight:700;margin:14px 0 8px}.pfs-opts{display:flex;flex-wrap:wrap;gap:8px}.pfs-opt{min-width:48px;padding:10px 12px;border:1px solid #c5cdd8;border-radius:8px;background:#fff;color:#172033;font:inherit;font-weight:700;cursor:pointer}.pfs-opt.on{background:#172033;color:#fff;border-color:#172033}.pfs-price{font-size:22px;font-weight:800;margin:14px 0 4px}.pfs-note{font-size:12px;color:#5b6678}.pfs-actions{display:flex;gap:10px;margin-top:16px}.pfs-actions button{flex:1;padding:13px;border-radius:10px;border:1px solid #172033;cursor:pointer;font:inherit;font-weight:800}.pfs-ok{background:#172033;color:#fff}.pfs-cancel{background:#fff;color:#172033}.pfs-sizes{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:8px 0;font-size:12px}.pfs-sizes span{font-weight:700;opacity:.8}.pfs-sizes button{padding:4px 9px;border:1px solid currentColor;border-radius:999px;background:none;color:inherit;font:inherit;font-size:12px;cursor:pointer}.pfs-change{display:inline-block;margin-top:6px;padding:4px 9px;border:1px solid currentColor;border-radius:999px;background:none;color:inherit;font-size:12px;cursor:pointer;opacity:.85}";
    document.head.appendChild(style);
    modal = document.createElement("div");
    modal.className = "pfs-wrap";
    modal.id = "nordicSizePicker";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Velg størrelse");
    modal.innerHTML = '<section class="pfs-card" id="nordicSizeBody"></section>';
    modal.addEventListener("click", e => { if (e.target === modal) close(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && modal.classList.contains("open")) close(); });
    document.body.appendChild(modal);
    return modal;
  }
  function close() { if (modal) modal.classList.remove("open"); }

  function open(group, opts) {
    ensureModal();
    const rows = group.rows;
    const colors = group.colors;
    let current = rows.find(r => String(r.id) === String(opts.preselect)) || rows.find(r => r.size === opts.size && (!opts.color || r.pfsColor === opts.color)) || rows[0];
    const body = document.getElementById("nordicSizeBody");
    function render() {
      const color = current.pfsColor;
      const sizes = rows.filter(r => colors.length < 2 || r.pfsColor === color);
      body.innerHTML = '<img alt="' + esc(group.name) + '" src="' + esc(current.image || group.image) + '"><h3>' + esc(group.name) + "</h3>" +
        (colors.length > 1 ? '<span class="pfs-label">Farge</span><div class="pfs-opts">' + colors.map(c => '<button type="button" class="pfs-opt' + (c === color ? " on" : "") + '" data-color="' + esc(c) + '">' + esc(c) + "</button>").join("") + "</div>" : "") +
        '<span class="pfs-label">Størrelse</span><div class="pfs-opts">' + sizes.map(r => '<button type="button" class="pfs-opt' + (r === current ? " on" : "") + '" data-row="' + esc(r.id) + '">' + esc(r.size) + "</button>").join("") + "</div>" +
        '<div class="pfs-price">' + esc(formatNok(current.priceNok)) + '</div><div class="pfs-note">Pris for valgt størrelse, inkl. 25 % MVA.</div>' +
        '<div class="pfs-actions"><button type="button" class="pfs-cancel">Avbryt</button><button type="button" class="pfs-ok">' + (opts.mode === "change" ? "OPPDATER" : "LEGG I HANDLEKURVEN") + "</button></div>";
      body.querySelectorAll("[data-color]").forEach(b => b.onclick = () => {
        const c = b.getAttribute("data-color");
        current = rows.find(r => r.pfsColor === c && r.size === current.size) || rows.find(r => r.pfsColor === c) || current;
        render();
      });
      body.querySelectorAll("[data-row]").forEach(b => b.onclick = () => { current = rows.find(r => String(r.id) === b.getAttribute("data-row")) || current; render(); });
      body.querySelector(".pfs-cancel").onclick = close;
      body.querySelector(".pfs-ok").onclick = () => {
        close();
        if (opts.mode === "change") replaceLine(opts.fromId, current.id);
        else addRow(current.id);
      };
    }
    render();
    modal.classList.add("open");
    setTimeout(() => { const b = body.querySelector(".pfs-opt.on"); if (b) b.focus(); }, 0);
  }
  window.nordicOpenSizePicker = (cardId, opts) => { const g = groupByCard(cardId); if (g) open(g, opts || { mode: "add" }); return Boolean(g); };

  // Grid "Legg i handlekurven" on a one-card garment: choose size first (capture phase, before the inline onclick).
  document.addEventListener("click", event => {
    const btn = event.target && event.target.closest ? event.target.closest(".add") : null;
    if (!btn) return;
    const m = /\badd\((\d+)\)/.exec(btn.getAttribute("onclick") || "");
    const g = m && groupByCard(m[1]);
    if (!g) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    open(g, { mode: "add" });
  }, true);

  // Size chips on the card itself.
  function decorateGrid() {
    document.querySelectorAll("#products .add").forEach(btn => {
      const m = /\badd\((\d+)\)/.exec(btn.getAttribute("onclick") || "");
      const g = m && groupByCard(m[1]);
      if (!g || (btn.previousElementSibling && btn.previousElementSibling.classList.contains("pfs-sizes"))) return;
      const box = document.createElement("div");
      box.className = "pfs-sizes";
      const sizes = [];
      g.rows.forEach(r => { if (!sizes.includes(r.size)) sizes.push(r.size); });
      box.innerHTML = (g.colors.length > 1 ? "<span>Farger: " + esc(g.colors.join(" · ")) + "</span><br>" : "") + "<span>Størrelse:</span>" + sizes.map(s => '<button type="button" data-size="' + esc(s) + '">' + esc(s) + "</button>").join("");
      box.querySelectorAll("[data-size]").forEach(b => b.onclick = e => { e.stopPropagation(); open(g, { mode: "add", size: b.getAttribute("data-size") }); });
      btn.parentNode.insertBefore(box, btn);
    });
  }

  // Cart lines of a one-card garment: "Endre størrelse".
  function lineId(line) {
    if (line.dataset && line.dataset.id) return line.dataset.id;
    const b = line.querySelector('[onclick^="qty("]');
    const m = b ? /qty\((\d+)\s*,/.exec(b.getAttribute("onclick")) : null;
    return m ? m[1] : "";
  }
  function decorateCart() {
    document.querySelectorAll("#cartItems > div, #cart > div").forEach(line => {
      const id = lineId(line);
      const g = id && groupByRow(id);
      if (!g || line.querySelector(".pfs-change")) return;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pfs-change";
      b.textContent = g.colors.length > 1 ? "Endre størrelse/farge" : "Endre størrelse";
      b.onclick = e => { e.stopPropagation(); open(g, { mode: "change", fromId: id, preselect: id }); };
      const target = line.querySelector("strong,span") || line;
      target.insertAdjacentElement("afterend", b);
    });
  }

  let pending = 0;
  const schedule = () => { clearTimeout(pending); pending = setTimeout(() => { decorateGrid(); decorateCart(); }, 30); };
  function watch() {
    ["products", "cartItems", "cart"].forEach(id => {
      const el = document.getElementById(id);
      if (el && !el.dataset.pfsWatch) { el.dataset.pfsWatch = "1"; new MutationObserver(schedule).observe(el, { childList: true, subtree: id === "products" }); }
    });
    schedule();
  }
  window.addEventListener("nordic:catalog-ready", watch);
  window.addEventListener("nordic:catalog-updated", watch);
  if (document.readyState !== "loading") watch(); else document.addEventListener("DOMContentLoaded", watch);
})();
