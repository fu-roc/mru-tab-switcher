const chinese = navigator.language.startsWith("zh");
const labels = {
  "prev-tab": chinese ? "预览上一个标签页" : "Preview previous tab",
  "next-tab": chinese ? "预览下一个标签页" : "Preview next tab",
  "toggle-switcher": chinese ? "打开标签页列表" : "Open tab list",
};
const list = document.getElementById("shortcuts");
const edit = document.getElementById("edit");
const help = document.getElementById("help");

if (chinese) {
  document.documentElement.lang = "zh-CN";
  document.getElementById("product").textContent = "MRU 标签页切换器";
  document.getElementById("heading").textContent = "键盘快捷键";
  edit.firstChild.textContent = "在浏览器中修改 ";
  help.textContent = "在浏览器中修改后立即生效。";
}

async function render() {
  const commands = await chrome.commands.getAll();
  list.replaceChildren();
  for (const [name, label] of Object.entries(labels)) {
    const row = document.createElement("div");
    row.className = "shortcut-row";
    const term = document.createElement("dt");
    term.textContent = label;
    const value = document.createElement("dd");
    const shortcut = commands.find((command) => command.name === name)?.shortcut;
    if (shortcut) {
      shortcut.split("+").forEach((part, index) => {
        if (index > 0) {
          const separator = document.createElement("span");
          separator.className = "key-separator";
          separator.textContent = "+";
          value.append(separator);
        }
        const key = document.createElement("kbd");
        key.textContent = part.trim();
        value.append(key);
      });
    } else {
      value.className = "unassigned";
      value.textContent = chinese ? "未设置" : "Unassigned";
    }
    row.append(term, value);
    list.append(row);
  }
}

edit.addEventListener("click", async () => {
  const scheme = navigator.userAgent.includes("Edg/") ? "edge" : "chrome";
  const url = scheme + "://extensions/shortcuts";
  try {
    await chrome.tabs.create({ url });
  } catch {
    help.textContent = chinese ? "请在地址栏打开 " + url : "Open " + url + " in the address bar.";
  }
});

window.addEventListener("focus", render);
render();
