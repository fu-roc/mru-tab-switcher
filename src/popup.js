const listEl = document.getElementById("list");
const emptyEl = document.getElementById("empty");
const limitEl = document.getElementById("limit");
const settingsButton = document.getElementById("settings");
const chinese = navigator.language.startsWith("zh");

if (chinese) {
  document.documentElement.lang = "zh-CN";
  document.getElementById("heading").textContent = "最近使用的标签页";
  document.getElementById("limit-label").textContent = "显示数量";
  settingsButton.textContent = "设置";
  emptyEl.textContent = "暂无标签页记录";
}

const LIMIT_CHOICES = [5, 8, 10, 15, 20, 0]; // 0 = all

function faviconFor(item) {
  const tile = document.createElement("span");
  tile.className = "favicon-tile";
  tile.setAttribute("aria-hidden", "true");
  tile.textContent = (Array.from(item.title.trim())[0] || "?").toLocaleUpperCase();
  if (item.favIconUrl) {
    const img = document.createElement("img");
    img.className = "favicon";
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("load", () => img.classList.add("loaded"), { once: true });
    img.src = item.favIconUrl;
    tile.append(img);
  }
  return tile;
}

function renderItem(item) {
  const li = document.createElement("li");

  const btn = document.createElement("button");
  btn.className = "item" + (item.active ? " active" : "");
  btn.type = "button";
  if (item.active) btn.setAttribute("aria-current", "true");

  btn.appendChild(faviconFor(item));

  const labels = document.createElement("span");
  labels.className = "labels";

  const title = document.createElement("span");
  title.className = "item-title";
  title.textContent = item.title; // textContent — never innerHTML — avoids markup injection.

  const url = document.createElement("span");
  url.className = "item-url";
  url.textContent = item.url;
  url.title = item.url;

  labels.appendChild(title);
  labels.appendChild(url);
  btn.appendChild(labels);

  if (item.active) {
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = chinese ? "当前" : "Current";
    badge.setAttribute("aria-hidden", "true");
    btn.appendChild(badge);
  }

  btn.addEventListener("click", () => activate(item.id));
  li.appendChild(btn);

  return li;
}

async function activate(tabId) {
  try {
    await chrome.tabs.update(tabId, { active: true });
  } finally {
    window.close();
  }
}

function render({ items }, focusList) {
  listEl.replaceChildren();
  listEl.hidden = !items?.length;
  emptyEl.hidden = !listEl.hidden;
  if (listEl.hidden) return;
  items.forEach((item) => listEl.appendChild(renderItem(item)));
  if (focusList && document.activeElement === document.body) {
    listEl.querySelector("button").focus({ preventScroll: true });
  }
}

function labelFor(choice) {
  return choice === 0 ? (chinese ? "全部" : "All") : String(choice);
}

function buildLimitOptions(current) {
  limitEl.replaceChildren();
  for (const choice of LIMIT_CHOICES) {
    const opt = document.createElement("option");
    opt.value = String(choice);
    opt.textContent = labelFor(choice);
    if (choice === current) opt.selected = true;
    limitEl.appendChild(opt);
  }
}

function loadList(focusList = false) {
  chrome.runtime.sendMessage({ type: "getMruList" }, (res) => {
    if (chrome.runtime.lastError || !res) {
      emptyEl.hidden = false;
      return;
    }
    buildLimitOptions(res.limit);
    render(res, focusList);
  });
}

limitEl.addEventListener("change", () => {
  const limit = Number(limitEl.value);
  chrome.runtime.sendMessage({ type: "setPopupLimit", limit }, () => loadList());
});

settingsButton.addEventListener("click", () => chrome.runtime.openOptionsPage());

loadList(true);
