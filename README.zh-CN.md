<p align="center">
  <img src="icons/icon-128.png" width="88" height="88" alt="" />
</p>

<h1 align="center">MRU 标签页切换器</h1>

<p align="center">
  <strong>先看会切到哪一页，松开快捷键再跳转。</strong><br />
  适用于 Microsoft Edge 和 Google Chrome
</p>

<p align="center">
  <a href="#快速安装">安装</a>
  &nbsp;·&nbsp;
  <a href="#快捷键">快捷键</a>
  &nbsp;·&nbsp;
  <a href="#常见问题">常见问题</a>
  &nbsp;·&nbsp;
  <a href="README.md">English</a>
</p>

## 先看目标，再切换

假设你在同一个窗口依次打开了**收件箱 → 代码评审 → 设计文档**。在设计文档里按住 <kbd>Alt</kbd> 再按 <kbd>Z</kbd>，预览会高亮**代码评审**，此时你仍停留在设计文档。

```mermaid
flowchart LR
    C["设计文档"] -->|"Z：找更早使用的页面"| B["代码评审"]
    B -->|"Z"| A["收件箱"]
    A -->|"X：找更近使用的页面"| B
    B -->|"X"| C
```

继续按 **Z** 会高亮**收件箱**，按 **X** 可回到**代码评审**。松开 **Alt** 跳转到高亮的标签页，按 **Esc** 取消。

通过快捷键切换会保留历史顺序。在浏览器标签栏手动点击某个标签页，它会成为最新记录。每个窗口各自维护一份历史。

## 快速安装

1. [下载项目 ZIP](https://github.com/fu-roc/mru-tab-switcher/archive/refs/heads/main.zip) 并解压。
2. 在 Edge 打开 `edge://extensions`，或在 Chrome 打开 `chrome://extensions`。
3. 开启「开发人员模式」或「开发者模式」，选择「加载解压缩的扩展」，打开包含 [`manifest.json`](manifest.json) 的文件夹。
4. 如果想让图标常驻工具栏，在浏览器的扩展菜单里固定 **MRU 标签页切换器**。

<details>
<summary>用 Git 安装或重新加载新版</summary>

```sh
git clone https://github.com/fu-roc/mru-tab-switcher.git
```

按上面的步骤加载克隆后的文件夹。拉取新版源代码后，在扩展管理页点击「重新加载」。

</details>

## 快捷键

| 默认操作 | 功能 |
| :--- | :--- |
| <kbd>Alt</kbd> + <kbd>Z</kbd> | 预览更早使用的标签页。 |
| <kbd>Alt</kbd> + <kbd>X</kbd> | 预览较近使用的标签页。已经在最新记录时，预览会保留在当前页。 |
| <kbd>Alt</kbd> + <kbd>Q</kbd> | 打开居中列表。用 <kbd>↑</kbd> / <kbd>↓</kbd> 或 <kbd>J</kbd> / <kbd>K</kbd> 选择，按 <kbd>Enter</kbd> 切换。 |
| 点击扩展图标 | 打开工具栏弹窗，点击一行直接切换。 |

按 **Esc**、点击居中列表外部，或再次按 **Alt+Q** 可关闭列表。

**修改组合键**时，从工具栏弹窗进入「设置 → 在浏览器中修改」。设置页会显示当前生效的绑定，并标记未设置的命令。

**调整显示数量**时，在弹窗底部选择 **5、8（默认）、10、15、20 或全部**。这个设置也适用于 `Alt+Q` 列表。松手切换的预览面板使用当前窗口的完整历史。

## 常见问题

<details>
<summary><strong>Alt+X 提示「没有更新的标签页」</strong></summary>

说明当前已处在最新记录。先用 **Alt+Z** 后退一步，再试 **Alt+X**。

</details>

<details>
<summary><strong>在普通网页按快捷键没反应</strong></summary>

在「设置」检查绑定。如果显示「未设置」或组合键被其他扩展占用，到浏览器的扩展快捷键页换一个组合。新窗口里可以先访问几个标签页建立历史。

</details>

<details>
<summary><strong>浏览器内部页没有预览面板</strong></summary>

浏览器内部页、扩展商店、内置 PDF 查看器和默认新标签页可能阻止页面内面板。可以改用工具栏弹窗。上一个和下一个快捷键有目标时仍可直接切换。

</details>

<details>
<summary><strong>切换有延迟，或浏览器重启后历史为空</strong></summary>

如果预览未收到后续键盘事件，扩展可能在约 750 毫秒后自动提交。历史只保存在本次浏览器会话里，完整重启后会重新建立。

</details>

## 开发与测试

扩展可直接从源文件加载。运行自动化测试需要 Node.js 18 或更高版本。

```sh
npm test
```

[`windowHistory.js`](src/windowHistory.js) 和 [`mruManager.js`](src/mruManager.js) 维护历史，[后台脚本](src/background.js) 接收浏览器事件并加载[预览面板](src/tabPreview.js)或[居中列表](src/overlay.js)。修改快捷键后，可在 Edge 或 Chrome 中实测松键切换、**Esc** 取消和历史两端的行为。

<details>
<summary>浏览器权限与数据存储</summary>

| 权限 | 用途 |
| :--- | :--- |
| `tabs` | 读取标题、网址和图标，记录标签页激活并切换标签页。 |
| `storage` | 保存本次会话的历史，并在浏览器同步存储中保存显示数量。 |
| `activeTab`、`scripting` | 用户触发快捷键后，在当前网页显示面板。 |

</details>
