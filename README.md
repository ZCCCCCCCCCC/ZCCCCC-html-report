# ZCCCCC-html-report

HTML 汇报框架 — 替代 PPT 的专业演示方案。

固定 1920×1080 画布，iframe 播放器壳 + 独立幻灯片页面，支持侧栏导航、键盘翻页、激光笔、10 种转场动效。

## 安装

```bash
# 直接复制
cp -r ./ZCCCCC-html-report ~/.claude/skills/

# 或符号链接（开发调试用）
ln -s /path/to/ZCCCCC-html-report ~/.claude/skills/
```

Windows：

```powershell
Copy-Item -Recurse "./ZCCCCC-html-report" "$env:USERPROFILE\.claude\skills\ZCCCCC-html-report"
```

## 使用

对话中直接说即可，AI 自动识别：

> "帮我做一份关于XXX的HTML汇报"

或显式调用：

```
/ZCCCCC-html-report
```

## 两种工作模式

- **框架优先**：从零搭建，AI 逐一确认题目/章节/风格后生成
- **内容优先**：已有 HTML 页面，AI 扫描后规范化套壳

## 页面类型（8 种）

| 类型 | 用途 |
|------|------|
| 封面 | 汇报开场 |
| 目录 | 章节导航 |
| 过渡页 | 章节分隔 |
| 内容页(浅) | 数据/文本 |
| 内容页(深) | 战略/架构 |
| 致谢 | 结束页 |
| 数据看板 | 长卷信息图 |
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
