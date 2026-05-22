# ZCCCCC-html-report — 安装说明

## 方式一：直接复制（推荐）

```bash
# 将整个 skill 目录复制到 Claude Code 的 skills 目录
cp -r ./ZCCCCC-html-report ~/.claude/skills/ZCCCCC-html-report
```

Windows PowerShell：

```powershell
Copy-Item -Recurse "./ZCCCCC-html-report" "$env:USERPROFILE\.claude\skills\ZCCCCC-html-report"
```

复制后重启 Claude Code（或刷新 skill 列表），即可使用。

## 方式二：符号链接（开发调试用）

Windows（管理员权限）：

```powershell
New-Item -ItemType SymbolicLink -Path "$env:USERPROFILE\.claude\skills\ZCCCCC-html-report" -Target "D:\your-path\ZCCCCC-html-report"
```

macOS/Linux：

```bash
ln -s /path/to/ZCCCCC-html-report ~/.claude/skills/ZCCCCC-html-report
```

好处：修改源文件立即生效，无需重新复制。

## 验证

在 Claude Code 中输入：

```
/ZCCCCC-html-report
```

或者对话中说"帮我列一下ZCCCCC-html-report skill有哪些功能"，如果 AI 能正常回答说明安装成功。

## 目录结构

```
~/.claude/skills/ZCCCCC-html-report/
├── SKILL.md          ← 必须，skill 主定义
├── usage.md          ← 调用方式说明
├── conventions.md    ← 幻灯片制作规范
├── template/         ← 新建汇报模板
└── examples/         ← 参考示例页
```

## 卸载

```bash
rm -rf ~/.claude/skills/ZCCCCC-html-report
```
