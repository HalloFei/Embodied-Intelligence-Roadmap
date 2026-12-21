# 具身智能实操地图

**把具身智能，学成一门手艺。** 一份从基础闭环走到求职证据的交互式学习路线：13 个任务、26 条过关证据、15 个开放项目、7 条前沿争论、24 道口试。

**作者：HalloFei** · GitHub：[@HalloFei](https://github.com/HalloFei) · 当前版本：`0.1.0` · 内容快照：2026-12-21

**仓库：**[HalloFei/Embodied-Intelligence-Roadmap](https://github.com/HalloFei/Embodied-Intelligence-Roadmap)

[**打开发布版 →**](dist/index.html)

---

## 这是什么

- **面向读者**：从零基础或转专业背景，想在机器人学习、仿真到现实、控制/强化学习方向做出可信作品的人。
- **核心结构**：每一关都按“真实问题 → 面试会问什么 → 约束 → 公开解法及失效边界 → 动手交付 → 口语化验收证据”组织。
- **设计原则**：先让闭环转起来，再堆模型；每条能力都要有产物；作品比书单更有说服力。
- **交付形态**：[`dist/index.html`](dist/index.html) 是一个自包含的单文件页面，CSS、JavaScript、内容与图标全部内嵌，可离线打开、可直接分享。
- **不包含**：本地论文/书笔记、个人阅读记录或基于“读过什么”的读者画像。只有作者明确点名要求时，才把某篇论文或某本书加入地图内容。

> 这是学习路线与作品建议，不是录用保证或安全认证。项目能力、安装方式与资源要求会随上游更新，执行前请以对应官方文档为准。

## 30 秒上手

发布版已经提交在仓库中，只需要浏览器：

```text
打开 dist/index.html
```

要修改并重新生成页面：

```bash
# 只需要 Python 3.10+；构建脚本只用标准库
python scripts/build.py

# 内容校验 + 构建校验
python -m unittest discover -s tests -p "test_*.py" -v
# 或 npm run test:unit

# 真实浏览器端到端检查：Node.js 22+、Chrome / Edge / Chromium
node tests/browser_check.cjs
# 或 npm run test:browser
```

也可以直接用 npm 脚本（不需要 `npm install`，项目没有 npm 依赖）：

```bash
npm run build
npm test
```

如果浏览器不在默认位置，用 `BROWSER_PATH` 指向它：

```bash
# PowerShell / PowerShell Core
$env:BROWSER_PATH = "C:/Program Files/Google/Chrome/Application/chrome.exe"; node tests/browser_check.cjs
# bash
BROWSER_PATH=/usr/bin/google-chrome node tests/browser_check.cjs
```

想通过 HTTP 预览：

```bash
python -m http.server 8000 --directory dist
# 然后打开 http://localhost:8000/
```

## 项目结构

```text
embodied-intelligence-roadmap/
├─ src/
│  ├─ template.html          HTML 壳与三个占位符（__STYLE__ / __DATA__ / __APP__）
│  ├─ styles.css             全部视觉样式（纸质田野手册风格、响应式、打印样式）
│  ├─ app.js                 原生 JavaScript：路线、筛选、口试、进度、导入导出
│  └─ content/
│     └─ guide.json          唯一内容数据源：任务、证据、项目、争论、口试题、岗位
├─ scripts/
│  └─ build.py               零依赖、确定性的单文件构建脚本；支持 --check
├─ tests/
│  ├─ test_content.py        数据契约校验（数量、引用、证据 ID、无本地阅读残留）
│  ├─ test_build.py          构建契约校验（内嵌 JSON、无外链子资源、dist 是否为最新）
│  └─ browser_check.cjs      无头浏览器端到端交互与移动端溢出检查
├─ dist/
│  └─ index.html             构建产物；可直接分享 / 部署到 GitHub Pages
├─ .github/workflows/
│  └─ ci-pages.yml           CI：构建校验 + 单元测试 + 浏览器测试 + main 分支部署 Pages
├─ LICENSE                   MIT（代码：脚本、样式、JavaScript、模板）
├─ LICENSE-CONTENT           CC BY 4.0（原创内容：路线文本、题目、证据与评估）
├─ package.json              npm 脚本与作者元数据（无依赖）
└─ .editorconfig             UTF-8、LF、缩进约定
```

### 唯一真值源

| 修改内容 | 改哪里 |
|---|---|
| 任务标题/时长/问题/解法/动手步骤/过关证据 | `src/content/guide.json` 的 `missions` |
| 口试题与答题骨架 | `src/content/guide.json` 的 `viva` |
| 开放项目与学习资源 | `src/content/guide.json` 的 `projects`、`anchors` |
| 路线方向与加练重点 | `tracks`、`tracksFocus`、`tracksFocusLabels` |
| 五层能力栈、前沿争论、岗位说明 | `layers`、`frontiers`、`careers` |
| 页面视觉、响应式与打印样式 | `src/styles.css` |
| 交互逻辑、持久化、筛选、随机抽题 | `src/app.js` |
| HTML 元数据、导航、章节顺序、固定文案 | `src/template.html` |

**不要手改 `dist/index.html`。** 改完源代码后运行 `python scripts/build.py`，再把 `src/` 与重建后的 `dist/index.html` 一起提交。`python scripts/build.py --check` 会在 CI 中拦住“改了源代码却忘了重建产物”。

### 内容编辑约定

- 修改完成后运行 `npm test`（或上文的 Python + Node 命令）。数据校验会检查：
  - 13 个任务、每关 2 条证据、26 个全局唯一证据 ID；
  - `hours` 字段合计与 `meta.totalHours` 一致；
  - 任务、项目、口试 ID 唯一；
  - 路线、能力栈、前沿、任务引用的资源都存在；
  - 内容不含 `../Notes`、`../Cards` 之类的本地阅读路径。
- 新增/删除任务时，同步更新 `acts`、`layers`、`frontiers.missions`、`tracksFocus`、`tracksFocusLabels` 中的引用；测试会拦截悬空引用。
- 口试 ID 采用 `V01`…`V24`；证据 ID 采用 `m01a`…`m13b` 形式。导入进度只接受这些已知 ID，未知字段会被丢弃。
- 本地论文/书不是默认内容，也不作为读者起点。只有明确点名要收进地图时，才增加相应的公开、可核验学习材料；优先引用原始论文/官方文档，而不是不可分享的本地文件路径。

## 页面能力

- **路线罗盘**：3 个方向 × 4 档每周投入时间，实时估算完成周数（核心 486 小时）并标出加练任务。
- **能力栈与 13 个任务**：可展开的 `details` 卡片，带有面试问题、解法光谱、动手步骤、外部项目链接与勾选证据。
- **开放项目库**：15 个项目，可按仿真/迁移、强化学习、示范学习、基础模型、真机部署、评测筛选。
- **口试模式**：24 道题，可先自答再展开答题骨架，自评“能讲清 / 还卡住”，随机抽题。
- **我的证据板**：证据勾选、路线选择与口试自评保存在浏览器 `localStorage`；支持导入、导出、清空。
- **移动端与打印**：390px 宽视口布局通过浏览器测试；内置打印样式。

## 分享与隐私

- 分享：只发送 **`dist/index.html`** 一个文件即可完整渲染与交互；对方用 Chrome / Edge 打开。
- 该文件**不包含任何本地论文笔记**，也不依赖服务器或外部字体、图片、脚本。外部项目与课程链接需要联网才能打开。
- 页面没有埋点或网络上报。进度只存在读者自己的浏览器本地存储中，不会同步，也不会回传给作者。
- 部分聊天/文档软件的“HTML 内嵌预览”会禁用 JavaScript；请用“下载后打开”，或压缩为 zip 发送。

## GitHub 远端与 Pages

仓库已推送到 [HalloFei/Embodied-Intelligence-Roadmap](https://github.com/HalloFei/Embodied-Intelligence-Roadmap)，默认分支为 `main`。新鲜克隆后可以直接继续开发：

```bash
git clone https://github.com/HalloFei/Embodied-Intelligence-Roadmap.git
cd Embodied-Intelligence-Roadmap
npm test
```

日常提交并推送：

```bash
git add .
git commit -m "docs: describe your change"
git push
```

**启用在线页面（一次性设置）：** 打开仓库的 **Settings → Pages → Build and deployment**，把 **Source** 设为 **GitHub Actions**。之后推送到 `main` 时，工作流 `.github/workflows/ci-pages.yml` 会先运行构建校验、单元测试与浏览器测试，通过后把 `dist/` 发布为 Pages 站点（`https://hallofei.github.io/Embodied-Intelligence-Roadmap/`）。也可以在 Actions 页面手动触发 `Test and deploy Pages`。

如果只想分享文件，不需要部署；Pages 只是可选的分发方式。

## 设计说明

- 无第三方运行时依赖：手写 HTML + CSS + ES2020，内容以 JSON 内嵌，交互全部原生实现。
- 视觉为原创“纸质田野手册”方向：宋体大标题、暖纸色、编号任务卡、荧光笔式强调、流程示意图与深绿路线面板。
- 浏览器测试通过 Node 内置 WebSocket / fetch 驱动 Chrome DevTools Protocol，无 Playwright、Puppeteer 等 npm 依赖。
- 页面里的 13 个任务、24 道口试和 15 个项目是学习路线建议，不代表任何机构的官方课程或录用标准。

## 作者与许可

- **作者 / 维护者**：HalloFei（GitHub: [@HalloFei](https://github.com/HalloFei)）
- **git 提交身份**：`HalloFei <121614233+HalloFei@users.noreply.github.com>`
- **代码**（`scripts/`、`src/app.js`、`src/styles.css`、`src/template.html`、测试与工作流）：[MIT](LICENSE)
- **原创内容**（`src/content/guide.json` 中的路线文本、题目、证据、评估）：[CC BY 4.0](LICENSE-CONTENT)
- 发布版 `dist/index.html` 同时包含代码与内容；复用其中不同部分时，请分别遵循上述许可，并保留作者署名与来源。

Copyright © 2026 HalloFei
