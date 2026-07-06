const listEl = document.getElementById("list");
const emptyEl = document.getElementById("empty");
const limitEl = document.getElementById("limit");

const LIMIT_CHOICES = [5, 8, 10, 15, 20, 0]; // 0 = all

function faviconFor(item) {
  const img = document.createElement("img");
  img.className = "favicon";
  img.alt = "";
  if (item.favIconUrl) img.src = item.favIconUrl;
  img.addEventListener("error", () => {
    img.style.visibility = "hidden";
  });
  return img;
}

function renderItem(item, index) {
  const li = document.createElement("li");

  const btn = document.createElement("button");
  btn.className = "item" + (item.active ? " active" : "");
  btn.type = "button";
  btn.setAttribute("role", "option");
  btn.setAttribute("aria-selected", String(item.active));

  btn.appendChild(faviconFor(item));

  const labels = document.createElement("div");
  labels.className = "labels";

  const title = document.createElement("div");
  title.className = "item-title";
  title.textContent = item.title; // textContent — never innerHTML — avoids markup injection.

  const url = document.createElement("div");
  url.className = "item-url";
  url.textContent = item.url;

  labels.appendChild(title);
  labels.appendChild(url);
  btn.appendChild(labels);

  if (item.active) {
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = "current";
    btn.appendChild(badge);
  }

  btn.addEventListener("click", () => activate(item.id));
  li.appendChild(btn);

  if (index === 0) requestAnimationFrame(() => btn.focus());
  return li;
}

async function activate(tabId) {
  try {
    await chrome.tabs.update(tabId, { active: true });
  } finally {
    window.close();
  }
}

function render({ items }) {
  listEl.replaceChildren();
  if (!items || items.length === 0) {
    emptyEl.hidden = false;
    return;
  }
  emptyEl.hidden = true;
  items.forEach((item, i) => listEl.appendChild(renderItem(item, i)));
}

function labelFor(choice) {
  return choice === 0 ? "All" : String(choice);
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

function loadList() {
  chrome.runtime.sendMessage({ type: "getMruList" }, (res) => {
    if (chrome.runtime.lastError || !res) {
      emptyEl.hidden = false;
      return;
    }
    buildLimitOptions(res.limit);
    render(res);
  });
}

limitEl.addEventListener("change", () => {
  const limit = Number(limitEl.value);
  chrome.runtime.sendMessage({ type: "setPopupLimit", limit }, () => loadList());
});

loadList();
