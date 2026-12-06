# ZCCCCC-html-report

HTML 汇报框架 — 替代 PPT 的专业演示方案。

固定 1920×1080 画布，iframe 播放器壳 + 独立幻灯片页面，支持侧栏导航、键盘翻页、激光笔、10 种转场动效。

## 运行原版示例

从检出的仓库直接打开 `template/index.html`。九个示例都已接入。封面、目录、过渡、深浅内容和致谢采用固定画布，图表目录、数据看板及长文显式采用滚动模式。

在一个新目录生成完整离线版。Python 3.10+ 仅用于装配和校验，打开成品只需要浏览器。

```powershell
python tools/stage-examples.py dist/demo
python tools/check-assets.py dist/demo --public
# 双击 dist/demo/index.html，或用浏览器打开该文件
```

在播放器空白处使用方向键、Space 和 Home/End 翻页。输入、按钮、页签、下拉、滑块及视频保留自己的按键。在长页内点击正文后，↑/↓、Space、PageUp/PageDown、Home/End 用于滚动；←/→用于演示翻页。演示首尾快捷键在播放器空白处有效。H 可以隐藏底部工具栏并释放留给工具栏的空间。

新页面可沿用 `{ title, url }`，其默认模式为 `fixed`。需要长页时在配置中写 `mode: "scroll"`。在页面内通过 `<script src="../player-bridge.js" defer></script>` 加载页内协议并将该页配置为 `bridge: true`，可在 `file://` 下保留页内键盘导航、目录同步和加载确认。本机 HTTP 可为旧同源页直接绑定基础事件。旧文件页仍可使用父壳导航。配置以外的外部参考请在新窗口打开。

目录链接填写真实 `href`，可用 `data-report-slide="C01-01"` 指向已配置页码。直接打开目录页面时使用原链接，播放器内用统一导航更新高亮和页码。

## 逐页协作：从参考图到可编辑 HTML

只需页码、这页想讲清的一句话和素材位置。同一个 AI 可负责策划、按需出参考图和 HTML；参考图定版式，真实照片、CAD、模型和视频单独接入。先审一页样板，再逐页推进。详见 [逐页工作流](docs/reference-to-slide.md)。

## 离线演示交付

```powershell
python tools/stage-examples.py dist/share-demo --components
python tools/pack-report.py dist/share-demo dist/share-demo.zip --public
```

正式课件也可用同一条打包命令。保留播放页、字体及离线媒体，排除制作目录、源工程和 Git 历史；打包前检查实际发出的目录。输出必须在演示目录外，不覆盖同名包。解压后双击「点此开始演示.html」。自定义的页面脚本、CSS 等请放入 `pages/assets/` 或 `assets/`。只有可公开的素材才用 `--public` 并按实际接收人复核。手机 PDF 单独由最终 HTML 渲染成静态预览，不保留交互。

## 组件示例

`template/components/` 包含品牌与选型卡片、榜单和费用计算器、流程与架构图、案例与文件页签、图片对比及媒体图库。使用时从就近的示例复用结构与 CSS，替换演示数据。

```powershell
python tools/stage-examples.py dist/components --components
python tools/check-assets.py dist/components --public
```

`examples/components.json` 列出 17 个组件示例，新增可直接复制的工程案例和离线三维页、独立 HTML 内嵌页，同视角对比页支持自动卷帘。详见 [展示组件和页内动画](docs/interactive-components.md)。默认装配只生成九个基础示例。含组件的演示包含本地媒体及合成数据，复制整个输出目录即可离线打开。

## 资源检查与浏览器回归

用 `assets/manifest.json` 记录本地媒体的 ID、路径、来源、版本、授权、可见性和状态。缺失或受限项写明占位说明。音视频、图像及海报文件需登记后才能通过离线包检查。运行 `tools/check-assets.py` 会验证本地引用、缺失文件、跨目录路径、外部依赖及公开包边界。整理发布资源时，可用 `--public-index` 导出公开字段，再用 `--public --forbidden-text-file <内部敏感来源清单>` 校验实际公开目录。公开包仅携带脱敏清单和允许公开的文件。

需要运行时回退时，媒体容器使用 `data-report-asset`，加载 `../asset-status.js`，并在容器内用 `data-report-status` 标记隐藏的提示。解码或加载失败时提示会出现。

```powershell
python tools/qa-demo.py dist/qa-chrome --browser chrome
python tools/qa-demo.py dist/qa-edge --browser msedge
```

QA 使用 Node.js、Playwright CLI 和相应的本机浏览器，自动在回环地址启动带媒体字节范围的测试服务。JSON 和浏览器 PNG 保存在输出目录，有失败时返回非零。可用 `--suite layout`、`--suite input`、`--suite transitions` 单跑模块。测试使用自行生成的 WebM/VP9、MP4/H.264 与 SVG 夹具。

## 安装

建议保留一个源码仓库，再从 Codex 或 Claude Code 的技能目录建立引用。Windows 可使用目录联接，macOS 和 Linux 可使用符号链接。详见 [INSTALL.md](INSTALL.md)。

## 使用

对话中直接说即可，AI 自动识别：

> "帮我做一份关于XXX的HTML汇报"

或显式调用：

```
@zccccc-html-report
```

## 两种工作模式

- **框架优先**：从零搭建，AI 逐一确认题目/章节/风格后生成
- **内容优先**：已有 HTML 页面，AI 扫描后规范化套壳

## 页面类型（9 种）

| 类型 | 用途 |
|------|------|
| 封面 | 汇报开场 |
| 目录 | 章节导航 |
| 过渡页 | 章节分隔 |
| 内容页(浅) | 数据/文本 |
| 内容页(深) | 战略/架构 |
| 致谢 | 结束页 |
| 数据看板 | 长卷信息图 |
| 图表组件 | 可滚动目录，组件可复用于固定页 |
| 长文滚轴报告 | 调研/专题报告 |

## 目录结构

```
ZCCCCC-html-report/
├── SKILL.md          # Skill 主定义
├── usage.md          # 调用方式
├── conventions.md    # 制作规范
├── INSTALL.md        # 安装说明
├── template/         # 工程模板
│   ├── index.html    # 播放器壳
│   ├── tailwind.css
│   ├── fonts.css
│   ├── fonts/
│   └── media/
└── examples/         # 参考示例
    ├── 封面.html
    ├── 目录.html
    ├── 过渡页.html
    ├── 内容页-浅色.html
    ├── 内容页-深色.html
    ├── 致谢.html
    ├── 数据看板.html
    ├── 图表组件.html
    └── 长文滚轴报告.html
```
