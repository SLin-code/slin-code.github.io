# AI Wrapped 2026 · 我和 AI 的这一年

你最常用哪款 Agent？哪一个月用掉的 Token 最多？最长的一次会话跨了多久？运行一次 Skill，把这台电脑上留存的 AI 使用记录做成六页互动年报，最后还可以保存一张像素风年度卡片。

**[复制安装口令](https://slin-code.github.io/ai-wrapped/)** · [预览六页年报](https://slin-code.github.io/ai-wrapped/#preview) · [下载 Skill](https://slin-code.github.io/ai-wrapped/ai-wrapped.zip) · [年度榜单](https://slin-code.github.io/ai-wrapped/#board)

## 生成你的年报

1. 在常用 AI 的电脑上打开[项目主页](https://slin-code.github.io/ai-wrapped/)，点击「复制安装口令」，把它发给能运行本地命令的 Agent。
2. 安装后，在对话里说「用 ai-wrapped 生成我的 2026 年 AI 年报」。如果刚安装的 Skill 未被识别，开一个新对话再试。
3. 用浏览器打开用户主目录下 `AI-Wrapped` 文件夹中的 HTML。点击进度条、按左右方向键或在手机上左右滑动即可翻页。音乐默认关闭。

只需运行一次。脚本会汇总本机能读取的所有支持来源。网页预览使用示例数据，不会读取你的电脑。

## 支持的本地记录

Codex、Claude Code、ZCode、WorkBuddy、CodeBuddy、OpenCode、Gemini CLI、Pi 和 OpenClaw。不同版本的记录格式可能不同，实际覆盖情况见年报中的「数据说明」。

| 指标 | 统计方式 |
| --- | --- |
| Token 用量 | 优先使用客户端记录的总数。各工具对缓存和推理用量的计算可能不同 |
| 会话次数 | 同一来源的同一会话在年内首次记录到用量时计一次 |
| 活跃天数 | 按本机日期合并，多个 Agent 同一天使用只计一天 |
| 连续活跃 | 当年连续有用量的最长天数 |
| 最长会话 | 单次会话在年内可观测的首尾时间跨度，含等待和离开时间。缺少有效跨度时不参加这一项排名 |

云端记录、其他设备上的记录和已清理的日志可能缺失，结果可能与账单有差异。没有可用数据时，脚本会停止并说明原因。

## 手动安装或直接运行

需要 Python 3.9 或以上版本，无需安装第三方 Python 包。下载并解压 [ai-wrapped.zip](https://slin-code.github.io/ai-wrapped/ai-wrapped.zip)，将完整的 `ai-wrapped` 文件夹放到 Agent 的技能目录，例如 `~/.codex/skills/` 或 `~/.claude/skills/`。

也可以直接在解压后的 `ai-wrapped` 文件夹里运行以下命令。

**macOS / Linux**

```sh
python3 -I -B scripts/generate.py --year 2026
```

**Windows**

```powershell
py -3 -I -B scripts/generate.py --year 2026
```

省略 `--year` 会统计本年度。脚本支持从 2020 年到本年度的本地报告，公开榜单只收录 2026 年。

## 昵称、上榜与撤榜

**年报默认保存在本机。** 生成脚本不联网。分享时建议使用年度卡片，完整 HTML 还包含每日用量和部分模型名称。

生成 2026 年报后，Agent 会先问你是否愿意公开五项汇总。拒绝或不回复就到此结束。愿意参与时，它才会询问公开昵称。

> **Agent**　愿意用昵称参加年度榜单，公开上面这五项统计吗？
>
> **你**　愿意。
>
> **Agent**　想用什么公开昵称？请勿使用真实姓名。回复昵称即确认未使用真名，并同意我直接提交刚才的统计。也可以回复「取消」。
>
> **你**　摸鱼小猫

回复昵称后，Agent 自动提交。昵称为 1 至 20 个字符，由你自己填写。请勿提供真实姓名或联系方式。系统不猜测真名，也不从系统账户、Git 或 GitHub 提取姓名。

**公开内容**包括昵称、年份、Token 总量、会话数、活跃天数、最长连续活跃天数和最长会话跨度。无需登录，不上传对话、项目名、文件路径、模型列表或完整年报。同分并列。

| 提交方式 | 如何更新或撤榜 |
| --- | --- |
| Agent 直接提交 | 同一台电脑、同一系统用户再次提交会更新记录。告诉 Agent「帮我从 AI Wrapped 年度榜单撤榜」即可撤下。请保留 `~/.ai-wrapped/board-2026.key`，不要分享这个文件 |
| 网页提交 | 用同一浏览器再次提交可更新记录。在榜单旁点击「撤榜」。清除网站数据或更换浏览器可能导致无法撤榜 |

如果直传接口在发送前不可用，有浏览器操作能力的 Agent 可按你本次授权使用官方网页。也可以从年报最后一页选择「参与年度榜单」自行办理。两种方式的管理凭据相互独立，请沿用原渠道。网页与直传脚本均只在本地保存随机管理凭据，服务端存储凭据摘要。撤榜不会删除本地年报，也无法收回他人已保存的内容。
网页和 Skill 托管在 GitHub Pages，榜单接口使用 Cloudflare Workers 和 D1。网络服务商会按正常访问流程处理连接信息。若榜单暂时无法加载，仍可离线生成年报。

> 旧版年报可能会跳转到 GitHub Issues，公开发帖会关联账号。请使用新版 Skill 重新生成报告。新版不再读取旧投稿，也不会自动删除已公开的 Issue。

[查看 Skill 说明](skills/ai-wrapped/SKILL.md) · [查看本地统计脚本](skills/ai-wrapped/scripts/generate.py) · [查看提交脚本](skills/ai-wrapped/scripts/board.py)
