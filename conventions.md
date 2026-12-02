# ZCCCCC HTML Report — 幻灯片制作规范

## 基本原则

1. 每页一个独立 HTML，默认固定 **1920 × 1080 px** 画布。长页在播放器中显式配置 `mode: "scroll"`
2. 统一用 `<link>` 引用 CSS，不用 `@import`
3. **图标用 SVG，不用 Emoji**
4. CSS 变量命名统一：`--chapter-color` / `--chapter-dark` / `--accent`

## 文件模板骨架

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>页面标题</title>
    <link rel="stylesheet" href="../tailwind.css">
    <link rel="stylesheet" href="../fonts.css">
    <style>
        :root {
            --chapter-color: #3b82f6;
            --chapter-dark: #1e3a8a;
            --accent: #f59e0b;
        }
        body {
            font-family: 'Inter', 'Noto Sans SC', sans-serif;
            margin: 0; overflow: hidden;
        }
        .slide-container {
            width: 1920px; height: 1080px; margin: 0 auto;
            position: relative; overflow: hidden;
        }
    </style>
</head>
<body>
    <div class="slide-container">
        <!-- 内容 -->
    </div>
</body>
</html>
```

## 页面类型规范

### 封面页
- 背景：深色 `#060b1a` + 多层 radial-gradient 光斑（蓝+绿）
- 大标题：**96px / 900**，`background-clip: text` 渐变色（白→蓝→绿→蓝→白），shine 动画 10s
- 副标题：42px / 500，`#93c5fd`，letter-spacing 10px
- 装饰线：5 段（40+16+80+16+40），蓝色系，segPulse 呼吸动画
- 底部：左下英文装饰 + 右下日期，22px，opacity 0.4
- 粒子：30 个，蓝+绿，floatUp

### 目录页
- 背景：深色渐变
- 标题：90px / 900，左侧 10×90px 蓝色渐变竖条
- 卡片网格：2 列 × N 行
- 卡片：`rgba(255,255,255,0.04)` + `backdrop-filter: blur(20px)`，圆角 24px
- 序号：80×80px，圆角 20px，渐变背景，34px/900 白色
- hover：`translateY(-10px) scale(1.02)`

### 过渡页
- 背景：深色（同封面风格）
- 章节号：56px / 800，letter-spacing 16px，uppercase，章节色
- 章节标题：**110px / 900**，渐变 `background-clip: text`
- 装饰线：5 段（50+12+90+12+50）
- 水印大字：420px / 900，`rgba(255,255,255,0.015)`
- 入场动画：fadeInContent（1.2s，translateY 40px + blur 8px）
- 粒子：20 个

### 浅色内容页（数据/图表/文字为主）
- 背景：浅色渐变（`#eff6ff → #dbeafe → #bfdbfe` 等变体）
- 内边距：`40px 60px`
- 标题：**44px / 900**，`color: #0f172a`，**`border-left: 10px solid var(--chapter-color)`**，padding-left 24px
- 卡片：`rgba(255,255,255,0.6-0.7)` + `backdrop-filter: blur(20-30px)`
- 卡片圆角：16-28px，边框 `1px solid rgba(255,255,255,0.7-0.8)`
- 卡片阴影：`0 4-25px rgba(0,0,0,0.03-0.05)`
- 底部洞察条：章节色渐变背景，圆角 12-14px
- hover：统一 `translateY(-2~-10px)` + box-shadow 增强

### 深色内容页（战略蓝图/总体架构）
- 背景：`#020617` 或 `#0b1225` + radial-gradient 光斑
- 文字：白色系
- 卡片：`rgba(15,23,42,0.85)` 毛玻璃
- 装饰：科技网格、水印大字

### 致谢页
- 背景：深色 + 多色光晕 + 3 根光束 + 2-3 个轨道环
- 大标题：110px / 900，letter-spacing 12px，渐变色
- 入场：softFocusIn（scale 1.2→1 + blur 15px→0，1.5s）

### 数据看板页（长卷信息图）
- 容器：`.dashboard-wrapper`，`min-height: 1080px` + `overflow-y: auto`，可滚动
- 背景：浅色渐变 + 3 个 `.decoration-blob` 光晕分散在不同高度
- 页头：`.ppt-title` 44px + `.ppt-subtitle` 22px 副标题 + `border-bottom: 3px` 通栏分割线
- 区块标题：`.section-title` 30px/950 + `.section-num` 编号徽章（圆角胶囊）
- 图表网格：`.charts-grid` 4 列，`.chart-card.wide`(span 2) / `.triple`(span 3) / `.full`(span 4)
- 粒子：25 个，5 色，随机初始 Y 位置（非底部升起），带彩色 glow
- JS：IntersectionObserver 滚动触发动画、堆叠条动态渲染、下滑提示自动隐藏

### 长文滚轴报告（调研/专题/深度文档）
- 容器：`max-width: 1500px` `.container`，自由滚动，不固定 1080px
- CSS：仅引用 `fonts.css`，不依赖 `tailwind.css`
- 背景：章节色对应的浅色渐变（如 C02 靛紫 → `#eef2ff → #ddd6fe`）
- 页头：`border-left: 8px solid var(--primary)` + 36px h1 + `.meta` 信息行（带 SVG 图标）
- 配色变量：`--primary`(主色) / `--primary-dark`(深色) / `--primary-light`(浅色) / `--accent`(强调绿)
- 分区卡片 `.section`：白色毛玻璃，圆角 16px，hover 背景变亮 + 阴影
- 正文 14-15px，行高 1.6-1.7
- **7 种内置布局模式**：3列网格 / 箭头流程 / 前后对比 / 路线图矩阵 / 代码展示 / 业务版图 / 支柱卡片
- 胶囊标签 `.tag`、洞察结论框 `.insight-box`(绿色调)、下滑提示 `.scroll-hint`
- 详见 `examples/长文滚轴报告.html`

## 图表组件系统

5 种图表可嵌入任意页面（浅色/深色内容页或数据看板）。详见 `examples/图表组件.html`。

### KPI 数字卡片 `.kpi-card`
- 居中布局，`.kpi-num` 48px/950 + `.kpi-label` 15px
- 顶部 SVG 图标 32px，颜色跟随 `--chapter-color`
- hover: `translateY(-4px)`

### 柱状图 `.bar-fill`
- `data-w="58.9"` 控制百分比宽度
- CSS transition 1.4s + `::after` 光泽扫描线动画
- 配色变体：默认章节色 / `.accent`(紫) / `.warn`(橙→红) / `.green`(绿)
- 配合 IntersectionObserver 滚动到可视区才触发

### 环形图 `.donut-svg`
- SVG `circle` + `stroke-dasharray` + `stroke-dashoffset` 绘制弧段
- 内部 `.donut-inner` 白色圆盘显示中心数字
- 右侧 `.donut-legend` 图例列表
- 环半径 r=78，stroke-width=32，总周长 490.1

### 堆叠条 `.stack-bar-wrap`
- `data-w="14.3,28.6,46.4,10.7"` 逗号分隔 4 段
- JS 遍历生成 `.stack-seg`，4 色：灰→黄→橙→深橙
- 配合 `.matrix-row` + `.sub-label` 组成矩阵表格
- 数值≥8% 才显示文字标签

### 标签云 `.tag-cloud`
- flex-wrap 自动换行
- `.tag` 默认白底灰边框，`.tag.highlight` 黄底高亮
- hover: `translateY(-2px)` + 阴影

## 背景装饰系统

### 网格叠加 (grid-overlay)
```
background-size: 80px 80px
opacity: 0.04-0.06
mask-image: radial-gradient(ellipse 50% 50%, black 30%, transparent 80%)
```

### 轨道环 (orbital-ring)
```
直径 750-1150px，border 1px solid rgba(96,165,250,0.08-0.12)
ringPulse: scale 1↔1.03, opacity 0.4↔0.8, 12-14s
每个深色页 2-3 个，错开 delay
```

### 光晕斑块 (blob)
```
filter: blur(80-100px)
radial-gradient(circle, rgba(37,99,235,0.15-0.25), transparent 70%)
blobFloat: translate(0→60, 0→-40) + scale(1→1.05), 18s
每页 2 个，对称分布，delay 错开 9s
```

### 光束 (light-beam)
```
宽 1-1.5px, 高 800-1000px
渐变: transparent → rgba(147,197,253,0.2-0.3) → transparent
beamSway: rotate(22°↔32°) + translateX(0↔60), 18s
```

### 粒子系统
| 页面类型 | 数量 | 尺寸 | 颜色 |
|----------|------|------|------|
| 封面/致谢 | 30 | 2-6px | 蓝+绿 |
| 过渡页 | 20 | 1.5-3.5px | 蓝 |
| 目录 | 25 | 1.5-4px | 蓝+橙 |

### 水印大字
```
字号 320-450px, 字重 900-950
rgba(255,255,255,0.015-0.12), letter-spacing 30-40px
uppercase 英文关键词
```

## Hover 特效规范

### 判定标准

| 元素类型 | 是否加悬浮 | 理由 |
|----------|------------|------|
| 卡片（`.card` / `.dark-card` / `.side-card` 等） | 是 | 卡片即容器，hover 提供纵深感，统一视觉行为 |
| 表格 `<table>` | 否 | 二维数据展示，hover 行反而干扰阅读对比 |
| 底部洞察条 `.insight-bar` | 是 | 克制的微动效，提示可交互 |
| 按钮/链接 `.demo-btn` | 是 | 仅颜色/背景变化，表示可点击 |

**原则：只要是卡片容器，无条件加 hover。**

### 播放器壳层
| 元素 | 效果 |
|------|------|
| 侧栏页面条目 | 背景 `rgba(255,255,255,0.04)`，文字 `#e2e8f0` |
| 侧栏章节标题 | 圆点 scale(1.6) |
| 控制栏按钮 | 背景 `rgba(255,255,255,0.1)`，图标变白 |
| 控制栏整体 | opacity 0.85→1 + translateY(-4px) |
| 折叠按钮 | 背景 `rgba(255,255,255,0.08)`，文字/边框变亮 |
| 动效选择器 | 边框 `rgba(255,255,255,0.25)` |

### 幻灯片内容层
| 元素 | 效果 |
|------|------|
| 目录卡片 | translateY(-10px) scale(1.02) + 大阴影 |
| 通用卡片 | translateY(-3~-10px) + 背景变白 + 阴影增强 |
| 底部洞察条 | translateY(-2px) + 阴影增强 |
| 弹窗关闭按钮 | 背景 `rgba(255,255,255,0.35)` |
| 链接按钮 | 背景 `rgba(255,255,255,0.22)` |

**通用参数**：transition 0.25s-0.45s, cubic-bezier(0.16,1,0.3,1) 或 ease

## 字体阶梯

| 场景 | 字号 | 字重 |
|------|------|------|
| 过渡页章节标题 | 110px | 900 |
| 封面大标题 | 96px | 900 |
| 目录页标题 | 90px | 900 |
| 过渡页章节号 | 56px | 800 |
| **内容页标题** | **44px** | **900** |
| 封面副标题 | 42px | 500 |
| 致谢副标题 | 36px | 500 |
| 卡片标题 | 24-28px | 900 |
| 正文 | 14-16px | 400-500 |

## 色彩语义

| 用途 | 推荐色 |
|------|--------|
| 蓝 | 概念/背景/基础 |
| 紫/靛 | 调研/分析/对比 |
| 橙/琥珀 | 战略/选择/决策 |
| 青 | 架构/建设/部署 |
| 绿/翠 | 成果/展示/成功 |
| 红 | 问题/风险/警告 |
| 灰 | 前言/目录/致谢 |

## SVG 图标库

常用图标（内联 SVG，24×24 viewBox，stroke 当前色）：

### 灯泡 (替代 💡)
```html
<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M9 18h6"/><path d="M10 22h4"/>
    <path d="M12 2C8.13 2 5 5.13 5 9c0 2.38 1.19 4.47 3 5.74V17h8v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.87-3.13-7-7-7z"/>
</svg>
```

### 外链 (替代 🔗)
```html
<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/>
    <polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>
</svg>
```

### 靶心 (替代 🎯)
```html
<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>
</svg>
```

### 旗帜 (替代 🏁)
```html
<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>
</svg>
```

### 勾选 (替代 ✓ ✅)
```html
<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="20 6 9 17 4 12"/>
</svg>
```

### 警告三角 (替代 ⚠️)
```html
<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
    <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
</svg>
```

### 设置 (替代 ⚙️)
```html
<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>
</svg>
```

## CSS 变量规范

每页在 `:root` 中定义：

```css
:root {
    --chapter-color: #3b82f6;   /* 章节主色，用于标题左边框、重点标记 */
    --chapter-dark: #1e3a8a;    /* 章节深色，用于渐变、阴影 */
    --accent: #f59e0b;          /* 强调色，用于高亮词、警告 */
}
```

## 文件命名

```
C{章节号}-{序号}-{描述}.html

C00  → 前言/目录（封面用 C00-01）
C01-C06 → 正文章节（过渡页用 -01，内容从 -02 开始）
C07 → 致谢
```

## 资源引用路径

- CSS：`../tailwind.css` `../fonts.css`
- 媒体：`../media/{分类}/{文件名}`
- 页面间链接：同目录相对路径
- 保留原本的本地 Inter / Noto Sans SC 字体与字重。根仓库示例通过 `../template/` 引用公共文件，装配后为 `../`
- 复杂交互页可声明 `bridge: true` 并引用 `../player-bridge.js`。在自定义控件容器上标记 `data-report-local-keys` 可保留其按键事件
- 图表目录、数据看板和长文为长页参考。固定正文页仅摘取需要的图表或卡片
