# 具身智能实操地图

**把具身智能，学成一门手艺。** 一份从基础闭环走到求职证据的交互式学习路线。

[**打开在线地图 →**](https://hallofei.github.io/Embodied-Intelligence-Roadmap/)

**作者：** [HalloFei](https://github.com/HalloFei) · **许可：** 代码 MIT，内容 CC BY 4.0

---

## 项目简介

- 面向从零基础或转专业背景、希望在机器人学习、仿真到现实、控制与强化学习方向做出可信作品的人。
- 每一关都按“真实问题 → 面试会问什么 → 约束 → 公开解法及失效边界 → 动手交付 → 可核验的过关证据”组织。
- 设计原则是：先让闭环转起来，再堆模型；每条能力都要有产物；作品比书单更有说服力。
- 地图是通用的，不收集或要求读者的个人阅读记录；引用学习材料时以公开课程、官方文档和原始论文为主。

> 这是学习路线建议，不构成录用保证或安全认证。项目能力、安装方式与资源要求会随上游更新，请以对应官方文档为准。

## 快速开始

发布版是自包含的单文件 HTML，只需要浏览器：

```text
打开 dist/index.html
```

也可以本地起一个静态服务器预览：

```bash
python -m http.server 8000 --directory dist
# 打开 http://localhost:8000/
```

## 开发

构建只需要 Python 3.10+，没有第三方依赖：

```bash
python scripts/build.py          # 从 src/ 生成 dist/index.html
python scripts/build.py --check  # 检查已提交的 dist 是否与源码一致
```

测试与浏览器检查：

```bash
npm test
```

`npm test` 不需要 `npm install`，会依次运行构建一致性检查、内容/构建单元测试，以及真实无头浏览器的交互与移动端检查。浏览器测试需要 Node.js 22+ 和 Chrome / Edge / Chromium；如果浏览器不在默认位置，用 `BROWSER_PATH` 指向可执行文件即可。

<details>
<summary>不使用 npm 时</summary>

```bash
python -m unittest discover -s tests -p "test_*.py" -v
node tests/browser_check.cjs
```

</details>

## 项目结构

```text
src/
├─ template.html        HTML 壳与三个占位符（__STYLE__ / __DATA__ / __APP__）
├─ styles.css           页面样式、响应式与打印样式
├─ app.js               原生 JavaScript：路线、筛选、口试、进度、导入导出
└─ content/
   └─ guide.json        唯一内容数据源：任务、证据、项目、前沿、口试题、岗位
scripts/
└─ build.py             零依赖、确定性的单文件构建脚本；支持 --check
tests/
├─ test_content.py      数据结构、数量与交叉引用校验
├─ test_build.py        构建契约、自包含与 dist 是否为最新
└─ browser_check.cjs    无头浏览器端到端检查
dist/
└─ index.html           构建产物；可直接分享或部署
.github/workflows/
└─ ci-pages.yml         持续集成与 GitHub Pages 工作流
```

## 编辑指南

- **内容**：任务、过关证据、口试题、项目与岗位说明都在 `src/content/guide.json`。
- **界面与交互**：样式在 `src/styles.css`，交互在 `src/app.js`，页面壳在 `src/template.html`。
- **构建产物**：不要手改 `dist/index.html`。改完源代码后运行 `python scripts/build.py`，并把 `src/` 与重新生成的 `dist/index.html` 一起提交。
- **一致性与引用**：新增、删除或重命名任务时，同步更新 `acts`、`layers`、`frontiers`、`tracksFocus` 等引用；`npm test` 会拦住明显的悬空引用与构建漂移。
- **学习材料**：优先加入公开、可核验的原始论文、官方文档或开放课程，不要依赖仅本机可用的文件路径。

## 页面能力

- **路线罗盘**：3 个方向 × 4 档每周投入时间，实时估算完成周数并标出加练任务。
- **可展开的任务卡**：覆盖问题、面试提问、约束、解法与失效边界、动手步骤、外部项目链接和可勾选证据。
- **开放项目库**：按仿真/迁移、强化学习、示范学习、基础模型、真机部署与评测筛选。
- **口试模式**：先自答，再看答题骨架，自评“能讲清 / 还卡住”，并支持随机抽题。
- **我的证据板**：勾选与自评保存在浏览器本地，支持导入、导出和清空。
- **响应式与离线**：手机布局与打印样式；单文件无外部运行时依赖。

## 分享与发布

- 分享时只需发送 **`dist/index.html`**，对方用浏览器打开即可；外部项目与课程链接需要联网才能打开。
- 页面没有埋点或网络上报。进度只保存在读者自己的浏览器本地存储中，不会同步或回传。
- 部分聊天或文档软件的 HTML 内嵌预览会禁用 JavaScript；请下载后用浏览器打开，或压缩为 zip 发送。
- 仓库附带 GitHub Actions 工作流，用于持续检查并发布 `dist/` 到 GitHub Pages；使用方可在自己仓库的设置中启用 Pages。

## 实现说明

- 无第三方运行时依赖：手写 HTML、CSS 与原生 JavaScript，内容以 JSON 内嵌。
- 浏览器测试通过 Node.js 内置的 WebSocket 与 fetch 驱动 Chrome DevTools Protocol，不需要 Playwright、Puppeteer 等 npm 依赖。
- 页面中的任务、口试与项目属于学习路线建议，不代表任何机构的官方课程或录用标准。

## 作者与许可

- **作者 / 维护者**：[HalloFei](https://github.com/HalloFei)
- **代码**（构建脚本、样式、JavaScript、模板、测试与工作流）：[MIT](LICENSE)
- **原创内容**（路线文本、题目、证据与评估）：[CC BY 4.0](LICENSE-CONTENT)
- `dist/index.html` 同时包含代码与内容；复用其中不同部分时，请分别遵循上述许可，并保留作者署名与来源。

Copyright © 2026 HalloFei
