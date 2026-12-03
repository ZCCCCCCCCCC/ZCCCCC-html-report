# ZCCCCC-html-report 安装

在自己选定的位置用 Git 检出 [源码仓库](https://github.com/ZCCCCCCCCCC/ZCCCCC-html-report)。保留这个目录作为源码入口。

## Windows

以 PowerShell 建立目录联接。先将 `$source` 替换为源码仓库实际路径。如果技能入口已经存在，先检查其仓库状态并归档有效成果，再建立联接。

```powershell
$source = 'D:\MySkills\ZCCCCC-html-report'
$skills = Join-Path $env:USERPROFILE '.codex\skills'
New-Item -ItemType Directory -Path $skills -Force | Out-Null
New-Item -ItemType Junction -Path (Join-Path $skills 'ZCCCCC-html-report') -Target $source
```

如已配置 `CODEX_HOME`，使用其下的 `skills` 目录。Claude Code 的目录为 `~/.claude/skills`。不支持目录联接的场合可复制发布副本，并在升级时同步更新。

## macOS 和 Linux

```bash
mkdir -p ~/.codex/skills
ln -s /path/to/ZCCCCC-html-report ~/.codex/skills/ZCCCCC-html-report
```

## 核对

检查技能入口下能否读取 `SKILL.md`、`template/index.html` 和 `examples/components.json`。在 Codex 的新对话中选择 `zccccc-html-report` 即可调用。
