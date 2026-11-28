// Serialized by chrome.scripting.executeScript, so this function is self-contained.
export function showTabPreview(items, start, offset, shortcut) {
  const pending = globalThis.mruTabPreview;
  if (pending) {
    pending.step(items, start, offset, shortcut);
    return;
  }
  if (!items[start] || document.hidden) return;

  document.getElementById("__mru_tab_switcher_overlay__")?.dispatchEvent(new Event("mru-close"));
  const controller = new AbortController();
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = `
    :host {
      all: initial;
      --surface: #fff; --ink: #172033; --muted: #57647a; --line: #e3e8f0;
      --tile: #edf1f7; --accent: #2558bb; --selected: #edf4ff; --ring: #8eb3ff;
      position: fixed; inset: 0; z-index: 2147483647;
      display: grid; place-items: center; pointer-events: none; outline: none;
      background: #0e172440; font: 14px/1.4 system-ui, "Segoe UI", sans-serif;
      color: var(--ink);
    }
    section {
      box-sizing: border-box; width: min(540px, calc(100vw - 28px));
      max-height: calc(100vh - 24px); display: flex; flex-direction: column;
      overflow: hidden; background: var(--surface); border: 1px solid var(--line);
      border-radius: 16px; box-shadow: 0 20px 64px #0d16234d, 0 4px 12px #0d16231a;
    }
    header { padding: 16px 20px 12px; border-bottom: 1px solid var(--line); }
    h2 { margin: 0; font-size: 16px; font-weight: 650; }
    .current { margin-top: 3px; }
    ol {
      position: relative; list-style: none; margin: 0; padding: 8px;
      max-height: min(360px, 55vh); overflow: auto; scrollbar-width: thin;
      overscroll-behavior: contain; pointer-events: auto; outline: none;
    }
    li {
      box-sizing: border-box; min-height: 57px; display: flex; align-items: center;
      gap: 11px; padding: 8px 10px; border: 1px solid transparent; border-radius: 9px;
    }
    li[aria-selected="true"] { background: var(--selected); border-color: var(--ring); }
    .icon {
      position: relative; display: grid; place-items: center; flex: 0 0 32px;
      height: 32px; border-radius: 8px; background: var(--tile); font-weight: 650;
    }
    img {
      position: absolute; inset: 0; box-sizing: border-box;
      width: 100%; height: 100%; padding: 7px; object-fit: contain;
      border-radius: inherit; background: var(--tile); opacity: 0;
    }
    img.loaded { opacity: 1; }
    .text { min-width: 0; flex: 1; }
    strong, .url, .current { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    strong { font-size: 13px; font-weight: 620; }
    .url, .current, footer { color: var(--muted); font-size: 12px; }
    .url { margin-top: 2px; }
    .badge { color: var(--accent); font-size: 11px; font-weight: 650; }
    footer {
      display: flex; justify-content: space-between; align-items: baseline;
      flex-wrap: wrap; gap: 4px 12px; padding: 11px 16px; border-top: 1px solid var(--line);
    }
    .count { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .sr-only { position: absolute; clip-path: inset(50%); width: 1px; height: 1px; overflow: hidden; }
    @media (prefers-color-scheme: dark) {
      :host {
        --surface: #1b2331; --ink: #edf2fa; --muted: #acb9ce; --line: #354055;
        --tile: #303c50; --accent: #b2ccff; --selected: #253a5b; --ring: #638cd5;
        background: #05091178;
      }
    }
  `;
  const chinese = navigator.language.startsWith("zh");
  const untitled = chinese ? "无标题" : "Untitled";
  const panel = document.createElement("section");
  const header = document.createElement("header");
  const heading = document.createElement("h2");
  heading.id = "mru-preview-heading";
  heading.textContent = chinese ? "最近使用的标签页" : "Recently used tabs";
  const currentTab = document.createElement("div");
  currentTab.className = "current";
  header.append(heading, currentTab);
  const list = document.createElement("ol");
  list.tabIndex = -1;
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-labelledby", heading.id);
  const footer = document.createElement("footer");
  const hint = document.createElement("span");
  const count = document.createElement("span");
  count.className = "count";
  footer.append(hint, count);
  const announcement = document.createElement("div");
  announcement.className = "sr-only";
  announcement.setAttribute("role", "status");
  panel.append(header, list, footer, announcement);
  root.append(style, panel);

  const previousFocus = document.activeElement;
  const modifierNames = {
    Alt: "Alt", Option: "Alt", Ctrl: "Control", Control: "Control",
    MacCtrl: "Control", Shift: "Shift", Command: "Meta", Cmd: "Meta",
    Search: "Meta", Meta: "Meta", "⌥": "Alt", "⌃": "Control", "⇧": "Shift", "⌘": "Meta",
  };
  let selected;
  let sourceTabId;
  let modifiers = [];
  let timer;

  function close() {
    clearTimeout(timer);
    controller.abort();
    delete globalThis.mruTabPreview;
    const restoreFocus = document.activeElement === host;
    host.remove();
    if (restoreFocus) previousFocus?.focus?.({ preventScroll: true });
  }

  function commit() {
    const tabId = selected.id;
    close();
    if (tabId !== sourceTabId) {
      chrome.runtime.sendMessage({ type: "confirmTabPreview", tabId }).catch(() => {});
    }
  }

  function renderRow(tab, isCurrent, isSelected) {
    const row = document.createElement("li");
    row.id = `mru-preview-tab-${tab.id}`;
    row.setAttribute("role", "option");
    row.setAttribute("aria-selected", String(isSelected));
    const icon = document.createElement("span");
    icon.className = "icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = Array.from(tab.title || untitled)[0].toLocaleUpperCase();
    if (tab.favIconUrl) {
      const image = document.createElement("img");
      image.alt = "";
      image.loading = "lazy";
      image.referrerPolicy = "no-referrer";
      image.addEventListener("load", () => image.classList.add("loaded"), { once: true });
      image.src = tab.favIconUrl;
      icon.append(image);
    }
    const labels = document.createElement("div");
    labels.className = "text";
    const title = document.createElement("strong");
    title.textContent = tab.title || untitled;
    const url = document.createElement("span");
    url.className = "url";
    url.textContent = tab.url;
    labels.append(title, url);
    row.append(icon, labels);
    if (isCurrent) {
      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = chinese ? "当前" : "Current";
      row.append(badge);
    }
    return row;
  }

  function step(tabs, current, direction, keys) {
    const previous = tabs.findIndex((tab) => tab.id === selected?.id);
    const position = previous < 0 ? current : previous;
    const target = Math.max(0, Math.min(tabs.length - 1, position + direction));
    selected = tabs[target];
    sourceTabId = tabs[current].id;
    const currentTitle = tabs[current].title || untitled;
    currentTab.textContent = (chinese ? "当前标签页 · " : "Current tab · ") + currentTitle;
    const scrollTop = list.scrollTop;
    const rows = tabs.map((tab, index) => renderRow(tab, index === current, index === target));
    list.replaceChildren(...rows);
    list.scrollTop = scrollTop;
    const selectedRow = rows[target];
    list.setAttribute("aria-activedescendant", selectedRow.id);
    const top = selectedRow.offsetTop;
    const bottom = top + selectedRow.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top - 8;
    if (bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = bottom - list.clientHeight + 8;
    }
    count.textContent = `${target + 1} / ${tabs.length}`;
    announcement.textContent = selected.title || untitled;
    if (target !== current) {
      hint.textContent = chinese ? "松开修饰键切换 · Esc 取消" : "Release modifier to switch · Esc to cancel";
    } else if (target !== position + direction) {
      hint.textContent = direction < 0
        ? (chinese ? "没有更新的标签页" : "No newer tab")
        : (chinese ? "没有更早的标签页" : "No older tab");
    } else {
      hint.textContent = chinese ? "松开后留在当前标签页" : "Release to stay on the current tab";
    }
    modifiers = keys.split("+").map((key) => modifierNames[key.trim()]).filter(Boolean);
    clearTimeout(timer);
    // A fast release can precede injection, or the browser can consume the key event.
    timer = setTimeout(commit, 750);
  }

  const listener = { capture: true, signal: controller.signal };
  window.addEventListener("keydown", (event) => {
    if (!event.isTrusted) return;
    if (modifiers.some((key) => event.getModifierState(key))) clearTimeout(timer);
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    }
  }, listener);
  window.addEventListener("keyup", (event) => {
    if (!event.isTrusted) return;
    if (modifiers.length && modifiers.some((key) => event.getModifierState(key))) {
      clearTimeout(timer);
      return;
    }
    if (modifiers.includes(event.key)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    commit();
  }, listener);
  window.addEventListener("pointerdown", (event) => {
    if (!event.composedPath().includes(host)) close();
  }, listener);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) close();
  }, listener);

  globalThis.mruTabPreview = { step, close };
  document.documentElement.append(host);
  step(items, start, offset, shortcut);
  list.focus({ preventScroll: true });
}
