# MRU 标签页切换器

语言：[English](README.md) | 简体中文

这是一个适用于 Chromium 内核浏览器（Microsoft Edge / Google Chrome）的 Manifest V3 扩展。它让你按 **最近使用顺序（MRU, most-recently-used）** 切换标签页，而不是按标签栏上的物理排列顺序切换。

它的行为更接近浏览器历史的后退/前进，但作用对象是你的标签页点击历史：

- **上一个**（`Alt+Z`）：向更早使用过的标签页移动。
- **下一个**（`Alt+X`）：向更新使用过的标签页移动。
- **居中切换面板**（`Alt+Q`）：在页面中央弹出 MRU 标签列表，可用方向键选择并按 Enter 切换。
- **工具栏弹窗**：按最近使用顺序展示当前窗口的标签页，点击任意条目即可跳转。

连续按上一个快捷键时，扩展会沿着历史继续往更早的标签页移动，并且不会重新打乱 MRU 顺序。你也可以再按下一个快捷键回到更新的标签页。只要你手动点击某个标签页，它就会成为最新记录，历史位置也会重置。

## 功能

- 按窗口维护 MRU 历史，切换时不会跳到其他浏览器窗口。
- 支持类似历史后退/前进的语义：通过快捷键步进时不会重排历史栈。
- 工具栏弹窗按 MRU 顺序列出标签页（favicon、标题、URL），并标记当前标签页；点击即可激活。
- 页面中央切换面板（`Alt+Q`）支持键盘导航：↑/↓ 或 j/k 选择，Enter 切换，Esc 或点击外部关闭；再次按快捷键也会关闭。
- 可配置弹窗展示数量：5 / 8 / 10 / 15 / 20 / 全部，默认 **8**，配置保存到 `chrome.storage.sync`。
- 能应对 MV3 service worker 休眠，状态保存在 `chrome.storage.session` 中。
- 处理标签页关闭、标签页分离/跨窗口移动、窗口关闭等情况。
- 零运行时依赖。核心逻辑已覆盖单元测试。

## 项目结构

```text
mru-tab-switcher/
├── manifest.json              # MV3 清单：权限、快捷命令、工具栏弹窗、模块化后台 worker
├── package.json               # 测试脚本（node:test）、ESM 配置
├── src/
│   ├── windowHistory.js       # 纯 MRU 模型（无浏览器 API），可单元测试
│   ├── mruManager.js          # 编排层：持久化、chrome API、用户切换识别
│   ├── settings.js            # 弹窗偏好配置（展示数量），保存到 chrome.storage.sync
│   ├── background.js          # 后台入口：注册事件、注入面板、处理消息
│   ├── overlay.js             # 内容脚本：页面中央切换器（Shadow DOM、键盘导航）
│   ├── popup.html             # 工具栏弹窗结构
│   ├── popup.css              # 弹窗样式（支持明暗色）
│   └── popup.js               # 弹窗逻辑：获取 MRU 列表、渲染、点击激活
└── test/
    ├── windowHistory.test.js  # 纯模型单元测试
    ├── mruManager.test.js     # 使用 fake browser facade 的集成测试
    └── settings.test.js       # 弹窗配置测试
```

整体设计把职责拆成三层，便于在没有真实浏览器环境的情况下测试核心逻辑：

1. **`WindowHistory`**：纯类，负责历史栈和指针，不产生副作用。
2. **`MruManager`**：维护每个窗口的历史、状态持久化、区分用户主动切换和扩展自身导航，并提供弹窗使用的 `getOrderedTabIds()`。
3. **`background.js`**：注册浏览器事件监听，把工作委托给 manager；在 `toggle-switcher` 命令触发时注入页面切换面板，并响应 `getMruList` / `setPopupLimit` / `activateTab` 消息。

工具栏弹窗（`popup.*`）和页面面板（`overlay.js`）都是视图层：它们向后台 worker 获取 MRU 列表并渲染。页面面板通过 fixed + flexbox 居中，并使用 **Shadow DOM** 隔离宿主页面样式。标签页标题和 URL 使用 `textContent` 插入，避免页面可控标题带来的标记注入风险。

## 安装（加载已解压的扩展）

### Microsoft Edge

1. 打开 `edge://extensions`。
2. 启用 **开发人员模式**。
3. 点击 **加载解压缩的扩展**，选择本项目文件夹。

### Google Chrome

1. 打开 `chrome://extensions`。
2. 启用 **开发者模式**。
3. 点击 **加载已解压的扩展程序**，选择本项目文件夹。

## 快捷键

默认快捷键：

| 操作 | 快捷键 |
| --- | --- |
| 打开页面中央切换面板 | `Alt+Q` |
| 切到上一个（更早使用的）标签页 | `Alt+Z` |
| 切到下一个（更新使用的）标签页 | `Alt+X` |

如需修改快捷键，请打开 `edge://extensions/shortcuts` 或 `chrome://extensions/shortcuts`。

## 使用方式

1. 打开三个或更多标签页，并依次点击它们，例如 **A → B → C**。
2. 连续按 `Alt+Z`：焦点会按 **C → B → A** 移动。
3. 按 `Alt+X`：会朝最新使用过的标签页方向返回。
4. 手动点击任意标签页：该标签页会成为最新条目，历史位置会重置。
5. 按 `Alt+Q` 打开页面中央的切换面板。最近使用的标签页会被预选中，因此只需按一次 **Enter** 就能切回去。使用 ↑/↓ 或 j/k 移动，Enter 切换，Esc 或点击外部关闭。再次按 `Alt+Q` 也会关闭面板。
6. 点击浏览器工具栏图标可打开弹窗，查看当前窗口的 MRU 顺序；点击任意行即可跳转。底部的 **Show** 下拉框可调整展示最近多少个标签页，默认 8 个。

## 测试

需要 Node.js 18+。项目使用 Node.js 内置的 `node:test`，不需要安装额外依赖。

```bash
npm test
```

## 限制

- 仅支持 Chromium MV3。Firefox 需要调整 manifest，并补充 `browser.*` polyfill。
- 页面中央切换面板通过内容脚本注入页面，因此 **无法显示在受限页面上**，包括浏览器内部 URL（`edge://`、`chrome://`）、扩展商店、PDF 查看器和默认新标签页。在这些页面上 `Alt+Q` 不会生效，请改用工具栏弹窗或 `Alt+Z` / `Alt+X`。
- 暂未实现类似 Alt+Tab 的“按住修饰键循环切换”。MV3 无法可靠监听修饰键释放，因此当前采用离散的上一个/下一个命令。
- 历史记录按窗口维护，不会跨浏览器完整重启持久保存（session storage 会被清空）；启动时每个窗口会用当前激活标签页重新初始化。
