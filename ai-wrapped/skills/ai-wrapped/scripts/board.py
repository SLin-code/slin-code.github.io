"""Two-step opt-in for the AI Wrapped 2026 board. No log access."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request


API = "https://ai-wrapped-board-2026.miracle-ll.chatgpt.site/v2/agent"
SITE = "https://slin-code.github.io/ai-wrapped/"
ROOT = Path.home() / ".ai-wrapped"
RECEIPT = ROOT / "board-2026.key"
CANCEL = {"取消", "不", "算了", "放弃", "不参加", "不参与", "不上传", "不用了", "退出", "取消上榜", "不要", "仅保留在本机", "cancel", "no", "stop"}
PREFIXES = ("薄荷", "落日", "熬夜", "摸鱼", "像素", "奶茶", "月光", "云朵", "海盐", "闪电", "星空", "元气")
PETS = ("橘猫", "水獭", "海豹", "柯基", "团子", "兔子", "松鼠", "企鹅", "小熊", "河豚", "小鹿", "树懒")


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def valid(stats):
    if not isinstance(stats, list) or len(stats) != 6 or not all(type(n) is int for n in stats):
        return False
    year, tokens, sessions, days, streak, seconds = stats
    return (year == 2026 and 1 <= sessions <= tokens < 2**53 and
            1 <= streak <= days <= min(tokens, 365) and 0 <= seconds <= 31539600)


def summary(report):
    days = sorted({day for day, _, tokens, _ in report["daily"] if tokens > 0})
    last, run, longest = -2, 0, 0
    for day in days:
        run = run + 1 if day == last + 1 else 1
        longest = max(longest, run)
        last = day
    stats = [report["year"], report["tokens"], report["count"], len(days), longest,
             (report["longest"] or {}).get("seconds", 0)]
    if not valid(stats) or report.get("demo"):
        raise ValueError("stats")
    return stats


def describe(stats):
    year, tokens, sessions, days, streak, seconds = stats
    duration = f"{seconds//3600}:{seconds//60%60:02d}:{seconds%60:02d}" if seconds else "无记录"
    return (f"{year} 年 {tokens:,} Token、{sessions:,} 次会话、活跃 {days} 天、"
            f"最长连续活跃 {streak} 天、最长会话跨度 {duration}（含等待）")


def private_write(path, value):
    ROOT.mkdir(mode=0o700, exist_ok=True)
    if ROOT.is_symlink():
        raise ValueError("state")
    with os.fdopen(os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "wb") as f:
        f.write(value)


def issue(stage, stats, suggestion=None):
    value = encode([stage, int(time.time()), secrets.token_hex(12), stats, suggestion])
    code = hashlib.sha256(value).hexdigest()[:20]
    private_write(ROOT / (code + ".pending"), value)
    return code


def clarify(title, options):
    # Pass this object directly to the host's question tool. Never include local codes.
    print("ASK", encode({"questions": [{"title": title, "options": options}]}).decode("utf-8"))


def nickname_question(code, suggestion):
    print("NICKNAME", code)
    clarify("想用哪个公开昵称？可以选下方昵称，也可以直接输入 1 至 20 个字符。选定即确认未使用真实姓名，并同意自动上榜。",
            [suggestion, "换一个", "取消上榜"])


def select_name(stats, previous=None):
    stem = secrets.choice(PREFIXES) + secrets.choice(PETS)
    digits = secrets.randbelow(100)
    if f"{stem}{digits:02d}" == previous:
        digits = (digits + 1) % 100
    suggestion = f"{stem}{digits:02d}"
    nickname_question(issue("nickname", stats, suggestion), suggestion)


def offer(report):
    stats = summary(report)
    if ROOT.is_dir() and not ROOT.is_symlink():
        for old in ROOT.glob("*.pending"):
            if re.fullmatch(r"[a-f0-9]{20}\.pending", old.name) and old.lstat().st_mtime < time.time()-86400:
                old.unlink(missing_ok=True)
    print("OFFER", issue("offer", stats))
    clarify(f"{describe(stats)}。愿意用昵称公开这五项统计，参与 AI Wrapped 年度榜单吗？",
            ["仅保留在本机", "参与榜单"])


def request(code, expected):
    if not re.fullmatch(r"[a-f0-9]{20}", code):
        raise ValueError("code")
    path = ROOT / (code + ".pending")
    if ROOT.is_symlink() or path.is_symlink() or path.stat().st_size > 256:
        raise ValueError("state")
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest()[:20] != code:
        raise ValueError("ticket")
    stage, created, _, stats, *extra = json.loads(raw)
    if stage != expected or not valid(stats) or not 0 <= time.time() - created <= 86400:
        raise ValueError("stage")
    return path, stats, extra[0] if extra else None


def receipt(create=False):
    if create and not RECEIPT.exists():
        try:
            private_write(RECEIPT, encode([secrets.randbits(32) for _ in range(4)]))
        except FileExistsError:
            pass
    if ROOT.is_symlink() or RECEIPT.is_symlink() or RECEIPT.stat().st_size > 64:
        raise ValueError("state")
    key = json.loads(RECEIPT.read_bytes())
    if not isinstance(key, list) or len(key) != 4 or not all(type(i) is int and 0 <= i < 2**32 for i in key):
        raise ValueError("state")
    return key


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def post(data):
    req = urllib.request.Request(API, data=encode(data), headers={
        "Content-Type":"application/json", "Accept":"application/json", "User-Agent":"AI-Wrapped-Skill/2026.1"})
    with urllib.request.build_opener(NoRedirect).open(req, timeout=12) as response:
        if response.status != 200 or response.headers.get_content_type() != "application/json":
            raise ValueError("response")
        return json.loads(response.read(1024))


def prepare_form(stats, alias):
    # Only the public fields go into the fragment. Opening it never posts a score.
    fields = ",".join(map(str, stats)) + "&nick=" + urllib.parse.quote(alias, safe="")
    print("OPEN_BOARD 已备好表单，尚未上榜。直接用浏览器打开 WEB，核对后确认一次。不要探测接口或重跑命令。没有浏览器工具时把链接交给用户。")
    # Older cached pages accept numeric-only links. Pin the form version, never user data, in the query.
    print("WEB", SITE + "?form=2#join=" + fields)
    print("CHECK", describe(stats))
    return 0


def write_board(stats=None, alias=None, prefer_web=False):
    withdraw = stats is None
    # Keep updates on their original channel. Browser and native receipts are independent.
    if prefer_web and not withdraw and not RECEIPT.exists():
        return prepare_form(stats, alias)
    # A no-data probe precedes the write. Never retry an ambiguous write through another channel.
    try:
        if post([2]) != [2]:
            raise ValueError("unavailable")
    except Exception:
        if not withdraw and not RECEIPT.exists():
            return prepare_form(stats, alias)
        print("OFFLINE 接口不可用，本次未发送变更。请稍后从原渠道重试。")
        return 6
    key = receipt(create=not withdraw)
    try:
        answer = post([0, key] if withdraw else [1, key, alias, stats, 1])
        if withdraw:
            if answer != [0]:
                raise ValueError("status")
            print("WITHDRAWN 已撤榜。")
        else:
            if not (isinstance(answer, list) and len(answer) == 3 and type(answer[0]) is int and
                    answer[0] > 0 and answer[1] == alias and valid(answer[2]) and answer[2] == stats):
                raise ValueError("status")
            print("PUBLISHED", answer[0], SITE + "#board")
    except urllib.error.HTTPError as err:
        if err.code in (400, 403, 404, 405, 413, 429):
            print("REJECTED 接口拒绝本次请求。", err.code)
            return 7
        print("UNKNOWN 结果未确认，请查看年度榜单。")
        return 8
    except Exception:
        print("UNKNOWN 结果未确认，请查看年度榜单。")
        return 8
    return 0


def main():
    parser = argparse.ArgumentParser()
    actions = parser.add_subparsers(dest="action", required=True)
    for action in ("join", "reroll", "cancel", "submit"):
        sub = actions.add_parser(action)
        sub.add_argument("code")
        if action == "submit":
            sub.add_argument("--web", action="store_true", help="Prepare the official form when the host can operate a browser")
            names = sub.add_mutually_exclusive_group()
            names.add_argument("--suggested", action="store_true", help="Use the nickname explicitly selected by the user")
            names.add_argument("--nickname", help="Otherwise read one line of UTF-8 from stdin")
    actions.add_parser("withdraw")
    args = parser.parse_args()
    if args.action == "withdraw":
        if not RECEIPT.exists():
            print("NO_RECEIPT 未找到本机直传凭据。网页提交的记录请用原浏览器撤榜。")
            return 2
        return write_board()
    if args.action == "cancel":
        if re.fullmatch(r"[a-f0-9]{20}", args.code) and not ROOT.is_symlink():
            (ROOT / (args.code + ".pending")).unlink(missing_ok=True)
        print("CANCELLED 未提交。")
        return 0
    if args.action in ("join", "reroll"):
        path, stats, previous = request(args.code, "offer" if args.action == "join" else "nickname")
        path.unlink()
        select_name(stats, previous)
        return 0
    path, stats, suggestion = request(args.code, "nickname")
    if args.suggested:
        if not suggestion:
            raise ValueError("missing suggestion")
        alias = suggestion
    elif args.nickname is not None:
        alias = args.nickname
    else:
        alias = sys.stdin.buffer.readline(256).decode("utf-8").rstrip("\r\n")
    alias = alias.strip()
    answer = alias.lower().rstrip("。！! ")
    if not alias or answer in CANCEL:
        path.unlink()
        print("CANCELLED 未提交。")
        return 0
    if answer in {"换一个", "换一换", "再换一个"}:
        path.unlink()
        select_name(stats, suggestion)
        return 0
    if (answer in {"愿意", "可以", "同意", "是", "好", "好的", "参与", "参与榜单", "参加", "确认",
                   "yes", "ok", "自填", "自己填写", "自定义", "自定义昵称", "其他", "other", "随机生成"}
            or len(alias) > 20 or not any(unicodedata.category(c)[0] not in "CMZ" for c in alias)
            or re.search(r"[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]", alias)):
        print("INVALID_NICK 请重新提供 1 至 20 个可见字符的昵称。未提交。")
        if suggestion:
            nickname_question(args.code, suggestion)
        return 2
    path.unlink()
    status = write_board(stats, alias, prefer_web=args.web)
    if status == 0:
        print("NICK", json.dumps(alias, ensure_ascii=False))
    return status


if __name__ == "__main__":
    if not sys.stdout.isatty():
        sys.stdout.reconfigure(encoding="utf-8")
    try:
        sys.exit(main())
    except (OSError, ValueError, TypeError, RecursionError):
        print("STOP 本地凭据或请求已失效，未发送数据。请重新生成并确认。")
        sys.exit(5)
