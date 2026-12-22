---
name: ai-wrapped
description: 生成本人本机的 AI 年报、AI Wrapped、Agent 用量和 Token 会话回顾。通过两次澄清选择是否参加 2026 年度榜单、使用随机或自填昵称，支持更新、撤榜。
---

# AI Wrapped

只运行此目录的脚本，使用 Python 3.9+。Windows 把 `python3` 换为 `py -3`。将工作目录设为本文件所在目录，或使用带引号的脚本绝对路径。一次只运行当前步骤。

## 每次看到 ASK 都必须调用澄清器

- `ASK` 后是一次提问的 JSON，含题目 `title` 和选项 `options`。有提问工具就必须实际调用，不要只发聊天文字，不向用户展示 JSON 或内部代码。
- Codex 有 `functions.request_user_input_async` 时直接传入 ASK 后的整个对象。其他宿主按可用工具的实际参数调用 `request_user_input`、`AskUserQuestion` 或同类原生澄清器，保留题目、选项顺序和自由输入。缺少标题时用「参加榜单」或「公开昵称」。
- 支持自由输入的工具使用内置输入框。仅支持固定选项时，在昵称题加「自己填写」，选它后单独接收昵称文本。只有没有可用澄清器时，才在对话里列出题目、选项并允许直接输入。
- **调用后必须等到用户实际回答，再执行下一步。** 异步工具返回 accepted、预选项、超时、关闭和沉默都不是授权。不能同时问两题，不能代选。明确取消或拒绝时运行 `python3 -I -B scripts/board.py cancel CODE`，CODE 使用当前步骤代码。结束，不联网。

## 1. 先交付年报，再问是否参与

```sh
python3 -I -B scripts/generate.py --offer
```

默认本年度、全部支持的本机来源。用户指定年份时追加 `--year 2026`（换成指定年份）。用户只要本地年报或已拒绝上榜时，去掉 `--offer`，不要再问。

- `OK` 时先返回 `HTML` 后的本机文件位置和覆盖提示，保留 `~/`。不要读回日志或 HTML、改数字或上传报告。
- 只有输出 `OFFER` 和 `ASK` 时，保存 OFFER 代码并调用第一次澄清器。只问是否参与。用户明确选「参与榜单」或明确同意后才继续。

## 2. 同意后，用第二次澄清器选昵称

```sh
python3 -I -B scripts/board.py join OFFER_CODE
```

OFFER_CODE 是本次 OFFER 后的代码。此步骤只在本机生成一个随机昵称。保存最新的 `NICKNAME` 代码，立即用新的 `ASK` 调用昵称澄清器，展示真实生成的昵称，允许直接输入。不要读取、猜测或预填系统账号、Git 身份、GitHub 用户名或真实姓名。

## 3. 按昵称澄清器的实际回答执行

以下 CODE 只用最新的 NICKNAME 代码。选定昵称后自动提交，不再问第三次，不重新扫描。

| 用户回答 | 执行 |
| --- | --- |
| 选中题中的随机昵称 | `python3 -I -B scripts/board.py submit CODE --suggested`。脚本使用刚才展示的原昵称 |
| 换一个 | `python3 -I -B scripts/board.py reroll CODE`。替换为返回的新代码，再用新 ASK 调用昵称澄清器。不要提交 |
| 直接填写了昵称 | `python3 -I -B scripts/board.py submit CODE`。通过标准输入传入一行 UTF-8 昵称 |
| 取消上榜 | `python3 -I -B scripts/board.py cancel CODE`。立即停止 |

若宿主仅支持命令参数，使用独立的 `--nickname=昵称` 参数，按当前 shell 字面量规则引用。不要将未转义的输入拼进命令。问题、指令、仅表示同意和「自己填写」均不是昵称。

- `NICKNAME` 和 `ASK` 再次出现时，更新代码并重新调用昵称澄清器，包括 `INVALID_NICK`。不重新问是否参与。
- `PUBLISHED` 表示已上榜。展示返回的 NICK 和[年度榜单](https://slin-code.github.io/ai-wrapped/#board)。同一电脑同一用户再次直传会更新原记录。
- `WEB_ONLY` 表示连通性检查失败，尚未投稿。若有浏览器能力，且用户本轮已明确同意并选定昵称，只打开脚本返回的 `https://slin-code.github.io/ai-wrapped/#join=` 数字链接。核对五项数字一致，将网页默认昵称替换成 NICK 对应的原文，勾选声明并提交一次。仅当网页明确显示已上榜时报告成功，告知用原浏览器撤榜。无法操作或网页异常时说明未完成，给出网页入口。不要绕过安全验证。
- `UNKNOWN` 表示结果未确认，禁止重复投稿或改用网页提交。其余错误如实转述后停止，不要用旧记录代替。

## 撤榜

仅在用户明确要求撤下本人记录时运行 `python3 -I -B scripts/board.py withdraw`。只有 `WITHDRAWN` 表示已撤下直传记录。网页提交的记录须在原浏览器撤下。不要读取、复制或展示本地管理凭据。
