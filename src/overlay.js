// Injected into the active tab by the background worker on the toggle-switcher command.
// Re-injection toggles: if the overlay is already open, remove it and stop.
(() => {
  globalThis.mruTabPreview?.close();
  const HOST_ID = "__mru_tab_switcher_overlay__";
  const existing = document.getElementById(HOST_ID);
  if (existing) {
    existing.dispatchEvent(new Event("mru-close"));
    return;
  }

  const host = document.createElement("div");
  host.id = HOST_ID;
  const root = host.attachShadow({ mode: "open" });
  document.documentElement.appendChild(host);

  const style = document.createElement("style");
  style.textContent = `
    :host { all: initial; }
    .backdrop {
      position: fixed; inset: 0; z-index: 2147483647;
      background: rgba(0,0,0,0.45);
      display: flex; align-items: center; justify-content: center;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    }
    .modal {
      width: 460px; max-width: 90vw; max-height: 70vh;
      display: flex; flex-direction: column;
      background: #ffffff; color: #1f1f1f;
      border-radius: 12px; overflow: hidden;
      box-shadow: 0 12px 48px rgba(0,0,0,0.35);
    }
    .head {
      padding: 12px 16px; font-size: 13px; font-weight: 600;
      border-bottom: 1px solid #e6e6e6;
      display: flex; justify-content: space-between; align-items: baseline;
    }
    .hint { font-weight: 400; color: #6b6b6b; font-size: 11px; }
    .list { list-style: none; margin: 0; padding: 6px 0; overflow-y: auto; }
    .item {
      display: flex; align-items: center; gap: 10px;
      padding: 9px 16px; cursor: pointer; font-size: 14px;
    }
    .item.sel { background: #e8f0fe; }
    .favicon { width: 18px; height: 18px; flex: 0 0 18px; border-radius: 3px; object-fit: contain; }
    .labels { min-width: 0; flex: 1; }
    .t { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .u { color: #6b6b6b; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .badge { flex: 0 0 auto; font-size: 10px; color: #1a73e8; border: 1px solid #1a73e8; border-radius: 8px; padding: 1px 6px; }
    .empty { padding: 28px 16px; text-align: center; color: #6b6b6b; }
    @media (prefers-color-scheme: dark) {
      .modal { background: #202124; color: #e8eaed; box-shadow: 0 12px 48px rgba(0,0,0,0.6); }
      .head { border-bottom-color: #3c4043; }
      .hint, .u, .empty { color: #9aa0a6; }
      .item.sel { background: #283142; }
      .badge { color: #8ab4f8; border-color: #8ab4f8; }
    }
  `;
  root.appendChild(style);

  const backdrop = document.createElement("div");
  backdrop.className = "backdrop";
  const modal = document.createElement("div");
  modal.className = "modal";
  backdrop.appendChild(modal);
  root.appendChild(backdrop);

  const head = document.createElement("div");
  head.className = "head";
  const headTitle = document.createElement("span");
  headTitle.textContent = "Recently used tabs";
  const headHint = document.createElement("span");
  headHint.className = "hint";
  headHint.textContent = "↑↓ / Enter / Esc";
  head.appendChild(headTitle);
  head.appendChild(headHint);
  modal.appendChild(head);

  const listEl = document.createElement("ul");
  listEl.className = "list";
  modal.appendChild(listEl);

  let items = [];
  let selected = 0;

  function close() {
    document.removeEventListener("keydown", onKey, true);
    host.remove();
  }

  host.addEventListener("mru-close", close);

  function activate(tabId) {
    chrome.runtime.sendMessage({ type: "activateTab", tabId });
    close();
  }

  function updateSelection() {
    [...listEl.children].forEach((li, i) => {
      li.classList.toggle("sel", i === selected);
      if (i === selected) li.scrollIntoView({ block: "nearest" });
    });
  }

  function renderRow(item, i) {
    const li = document.createElement("li");
    li.className = "item" + (i === selected ? " sel" : "");

    const img = document.createElement("img");
    img.className = "favicon";
    img.alt = "";
    if (item.favIconUrl) img.src = item.favIconUrl;
    img.addEventListener("error", () => (img.style.visibility = "hidden"));
    li.appendChild(img);

    const labels = document.createElement("div");
    labels.className = "labels";
    const t = document.createElement("div");
    t.className = "t";
    t.textContent = item.title; // textContent avoids markup injection from page titles.
    const u = document.createElement("div");
    u.className = "u";
    u.textContent = item.url;
    labels.appendChild(t);
    labels.appendChild(u);
    li.appendChild(labels);

    if (item.active) {
      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = "current";
      li.appendChild(badge);
    }

    li.addEventListener("mouseenter", () => {
      selected = i;
      updateSelection();
    });
    li.addEventListener("click", () => activate(item.id));
    return li;
  }

  function render() {
    listEl.replaceChildren();
    if (items.length === 0) {
      const p = document.createElement("div");
      p.className = "empty";
      p.textContent = "No tab history yet.";
      modal.appendChild(p);
      return;
    }
    items.forEach((item, i) => listEl.appendChild(renderRow(item, i)));
  }

  function onKey(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown" || e.key === "j") {
      e.preventDefault();
      selected = Math.min(items.length - 1, selected + 1);
      updateSelection();
    } else if (e.key === "ArrowUp" || e.key === "k") {
      e.preventDefault();
      selected = Math.max(0, selected - 1);
      updateSelection();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (items[selected]) activate(items[selected].id);
    }
  }

  backdrop.addEventListener("mousedown", (e) => {
    if (e.target === backdrop) close();
  });
  document.addEventListener("keydown", onKey, true);

  chrome.runtime.sendMessage({ type: "getMruList" }, (res) => {
    if (chrome.runtime.lastError || !res) {
      items = [];
    } else {
      items = res.items || [];
      // Preselect the second entry (the last-used tab), so a single Enter switches back.
      selected = items.length > 1 ? 1 : 0;
    }
    render();
    updateSelection();
  });
})();
