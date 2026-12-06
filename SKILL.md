---
name: zccccc-html-report
description: 制作用于正式演示的多页 HTML 汇报、网页 PPT 或离线演示。使用固定 1920×1080 画布、侧栏导航与页内交互，也支持显式启用滚动的长页。包含媒体展示、图表、榜单、计算器、流程图与案例交互组件。
---

# ZCCCCC HTML Report Framework

## Overview

A professional HTML presentation framework designed to replace PowerPoint for formal business reporting. Architecture: a **player shell** (`index.html`) loads individual **slide pages** (1920×1080 HTML files) into an iframe with auto-scaling, sidebar chapter navigation, keyboard controls, and transition effects.

**Core principle:** Use a fixed 1920×1080 canvas for most slides. Enable a scrolling mode explicitly for material that requires sustained reading.

## When to Use

- User asks for a formal presentation / 汇报 / 演示
- User wants to replace PPT with HTML
- Multi-chapter technical report with rich media (videos, images)
- User mentions "像上次那种HTML汇报"

**Do NOT use for:**
- Simple single-page documents
- 小红书-style lightweight posts (use html-ppt skill instead)
- Presentations that need collaborative editing (use pptx skill)

## Workflows

This skill supports two workflows. Choose based on how the user approaches the task.

### Workflow A: Framework-First (框架优先)

Use when the user starts from scratch and wants AI to build everything.

**Step 1 — Gather metadata.** Ask the user (one question at a time):
1. 汇报题目是什么？
2. 汇报人/组织机构？
3. 分几个章节？每章标题和大致内容？
4. 风格偏好？（默认深色科技风，也可浅色学术风）

**Step 2 — Build skeleton.** Once metadata is confirmed:
1. Copy `template/` to target directory
2. Fill in `[CONFIG]` block (title, subtitle, chapterColors)
3. Fill in `[STRUCTURE]` block (all chapters and page placeholders)
4. Generate transition pages for each chapter
5. Generate 封面 + 目录 + 致谢

**Step 3 — Fill content page by page.** For each content page:
1. Ask user for that page's specific content (or infer from context)
2. Generate the slide HTML following conventions.md
3. Confirm with user before moving to next page
4. Repeat until all pages are done

### Workflow B: Content-First (内容优先)

Use when the user already has content pages (from other tools, manual writing, or previous projects) and wants to wrap them in this framework.

**Step 1 — Assess existing content.** Scan the user's existing HTML/CSS files.

**Step 2 — Normalize each page** to comply with conventions:
- Ensure `.slide-container` at 1920×1080
- Add `<link rel="stylesheet" href="../tailwind.css">` and `../fonts.css`
- Convert title to `.ppt-title` style (44px/900, left border = chapter color)
- Replace emoji with SVG icons (see conventions.md icon library)
- Standardize CSS variables to `--chapter-color` / `--chapter-dark` / `--accent`
- Rename files to `C{chapter}-{seq}-{desc}.html` convention

**Step 3 — Scaffold framework around content:**
1. Copy `template/` to target directory
2. Fill in `[CONFIG]` and `[STRUCTURE]` based on detected chapters
3. Move normalized pages into `pages/`
4. Generate any missing pages (封面, 目录, 过渡页, 致谢)

**Step 4 — Verify.** Open `index.html` and check navigation, scaling, transitions.

### Workflow C: Reference to Editable Slide（参考图高保真）

Use when the user supplies a design reference, or wants the same assistant to plan, make an optional mockup, and build HTML. Start with the target audience, a single message per page, and actual evidence. Make one approved sample first. Recreate structure and controls in native HTML/CSS/JS or SVG; never use the full reference as a slide background. Keep actual inputs and outputs, explicit placeholders and static fallbacks. See [reference-to-slide.md](docs/reference-to-slide.md) for the page brief, review, and delivery.

### Scaffold a new presentation (quick reference)

1. Copy `template/` to a new project directory, or run `python tools/stage-examples.py <new-folder>` for the full nine-page offline demo
2. Customize `index.html` — edit the two marked sections:
   - `<!-- [CONFIG] -->` block: title, subtitle, chapter colors
   - `<!-- [STRUCTURE] -->` block: chapter and page definitions
3. Create slide pages in `pages/` following the conventions (see conventions.md)
4. Place media files in `media/`
5. Open `index.html` in a browser

### Template components and offline handoff

- Run `python tools/stage-examples.py <new-folder> --components` to assemble the nine base examples and the component examples catalogued in `examples/components.json`.
- Select a nearby example from the catalog when adding cards, rankings, calculators, diagrams, tabs, comparison sliders, or media. Copy its local scripts and CSS together, and replace the sample JSON with project data.
- Load [interactive-components.md](docs/interactive-components.md) for offline GLB, the reusable case study, embedded HTML with lifecycle controls, automatic before/after reveals, and cover/chapter/closing animation.
- Set `bridge: true` for pages that load `player-bridge.js`. Use `mode: "scroll"` only for intended long pages.
- Record media in `assets/manifest.json` and run `python tools/check-assets.py <project-folder>`. For a public package, also use `--public` and review all included documents, figures and examples before publishing.
- Keep presentation content and media in the report project. Load `conventions.md` for markup and design details or `usage.md` for commands.

## File structure for a new presentation

```
my-report/
├── index.html          ← Player shell (from template)
├── tailwind.css        ← Shared utility CSS
├── fonts.css           ← Font definitions
├── fonts/              ← Inter + Noto Sans SC
├── pages/              ← Slide HTML files
│   ├── C00-01-封面.html
│   ├── C00-02-目录.html
│   ├── C01-01-过渡页1.html
│   ├── C01-02-xxx.html
│   └── ...
└── media/              ← Images, videos
    ├── topic-a/
    └── topic-b/
```

## Template Customization Points

In `index.html`, only two blocks need modification:

### 1. CONFIG block — presentation metadata
```js
// <!-- [CONFIG] -->
var presentationTitle = "Your Title";
var presentationSubtitle = "Your Organization · Department";
var chapterColors = {
    'C00': '#94a3b8',
    'C01': '#3b82f6',
    // add/remove as needed
};
```

### 2. STRUCTURE block — chapters and pages
```js
// <!-- [STRUCTURE] -->
var structure = [
    {
        chapter: "第一章：标题",
        prefix: "C01",
        pages: [
            { title: "过渡页", url: "C01-01-过渡页1.html" },
            { title: "内容页标题", url: "C01-02-xxx.html" },
        ]
    },
    // ...
];
```

### Default chapter color palette
| Role | Color |
|------|-------|
| C00 前言/目录 | `#94a3b8` (slate) |
| C01 概念/背景 | `#3b82f6` (blue) |
| C02 调研/分析 | `#6366f1` (indigo) |
| C03 战略/规划 | `#f59e0b` (amber) |
| C04 建设/架构 | `#06b6d4` (cyan) |
| C05 成果/展示 | `#10b981` (emerald) |
| C06 问题/展望 | `#ef4444` (red) |
| C07 致谢 | `#94a3b8` (slate) |

## Slide Page Types

Reference `examples/` for each type:

| Type | File | Background | Use case |
|------|------|------------|----------|
| 封面 | `examples/封面.html` | Deep dark + glow | Opening title |
| 目录 | `examples/目录.html` | Dark + grid | Table of contents |
| 过渡页 | `examples/过渡页.html` | Dark + accent | Chapter dividers |
| 内容页(浅) | `examples/内容页-浅色.html` | Light gradient | Data, charts, text |
| 内容页(深) | `examples/内容页-深色.html` | Dark + tech feel | Strategy, blueprints |
| 致谢 | `examples/致谢.html` | Deep dark + multi-glow | Closing |
| 数据看板 | `examples/数据看板.html` | Light + scroll | Long-form infographic with KPI, charts |
| 图表组件 | `examples/图表组件.html` | Light gradient | Copy-paste charts into any content page |
| 长文滚轴报告 | `examples/长文滚轴报告.html` | Light gradient scroll | Research, case study, deep-dive report |

## Slide Authoring Rules

**Required for fixed slides (the default):**
1. `.slide-container` at exactly 1920×1080
2. `<link rel="stylesheet" href="../tailwind.css">` and `../fonts.css`
3. Content page titles use 44px/900 with `border-left: 10px solid <chapter-color>`

**Icon policy:** Use SVG icons, NOT emoji. See the SVG icon set in conventions.md.

**CSS variables per slide (in `:root`):**
- `--chapter-color` — primary chapter color
- `--chapter-dark` — darker shade for gradients
- `--accent` — highlight/warning color (optional)

For detailed conventions, see conventions.md.

Use explicit `mode: "scroll"` for the chart catalog, dashboard or long report. Include `<script src="../player-bridge.js" defer></script>` and set `bridge: true` to enable slide-to-player interactions and availability checks in a direct `file://` presentation. Preserve native form and media keys.

## Player Shell Features

| Feature | Key | Description |
|---------|-----|-------------|
| Prev/Next | ← → ↑ ↓ Space | Navigate slides |
| First/Last | Home / End | Jump to ends |
| Sidebar | B | Toggle sidebar |
| Fullscreen | F | Enter/exit fullscreen |
| Laser pointer | L | Red dot follows mouse |
| Controls | H | Show/hide bottom bar |
| Collapse all | Button | Expand/collapse all chapters |

### Transition effects (10 total)
Selected via dropdown in sidebar, persisted to localStorage:

1. 无动效 (none) — default; page animations are independent
2. 空间模糊 (blur)
3. 赛博快门 (shutter) — horizontal split + beam sweep
4. 数字脉冲 (glitch) — hue shift + skew
5. 极简推移 (slide)
6. 深度缩放 (zoom) — scale up + brightness
7. 3D 翻转 (rotate) — Y-axis rotation
8. 对角擦除 (wipe) — clip-path reveal
9. 量子消散 (dissolve) — contrast + saturate
10. 矩阵扫描 (matrix) — green overlay scan

## Cross-References

- [conventions.md](conventions.md) — full slide authoring specification
- [usage.md](usage.md) — how to invoke and use this skill
- `examples/` — copy-paste starting points for each slide type
- `template/` — bare scaffold for new presentations
