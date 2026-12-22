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
import urllib.request


API = "https://ai-wrapped-board-2026.miracle-ll.chatgpt.site/v2/agent"
SITE = "https://slin-code.github.io/ai-wrapped/"
ROOT = Path.home() / ".ai-wrapped"
RECEIPT = ROOT / "board-2026.key"
CANCEL = {"取消", "不", "算了", "放弃", "不参加", "不参与", "不上传", "不用了", "退出", "取消上榜", "不要", "cancel", "no", "stop"}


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


def issue(stage, stats):
    value = encode([stage, int(time.time()), secrets.token_hex(12), stats])
    code = hashlib.sha256(value).hexdigest()[:20]
    private_write(ROOT / (code + ".pending"), value)
    return code


def offer(report):
    stats = summary(report)
    if ROOT.is_dir() and not ROOT.is_symlink():
        for old in ROOT.glob("*.pending"):
            if re.fullmatch(r"[a-f0-9]{20}\.pending", old.name) and old.lstat().st_mtime < time.time()-86400:
                old.unlink(missing_ok=True)
    print("OFFER", issue("offer", stats))
    print("ASK", f"{describe(stats)}。愿意用昵称公开这五项统计，参与 AI Wrapped 年度榜单吗？")


def request(code, expected):
    if not re.fullmatch(r"[a-f0-9]{20}", code):
        raise ValueError("code")
    path = ROOT / (code + ".pending")
    if ROOT.is_symlink() or path.is_symlink() or path.stat().st_size > 256:
        raise ValueError("state")
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest()[:20] != code:
        raise ValueError("ticket")
    stage, created, _, stats = json.loads(raw)
    if stage != expected or not valid(stats) or not 0 <= time.time() - created <= 86400:
        raise ValueError("stage")
    return path, stats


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


def write_board(stats=None, alias=None):
    withdraw = stats is None
    # A no-data probe precedes the write. Never retry an ambiguous write through another channel.
    try:
        if post([2]) != [2]:
            raise ValueError("unavailable")
    except Exception:
        if not withdraw and not RECEIPT.exists():
            print("WEB_ONLY 未发送投稿。可在官方网站用已确认的昵称和相同数字提交。")
            print("WEB", SITE + "#join=" + ",".join(map(str, stats)))
            print("CHECK", describe(stats))
            print("NICK", json.dumps(alias, ensure_ascii=False))
            return 6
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
    for action in ("join", "cancel", "submit"):
        sub = actions.add_parser(action)
        sub.add_argument("code")
        if action == "submit":
            sub.add_argument("--nickname", help="Otherwise read one line of UTF-8 from stdin")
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
    if args.action == "join":
        path, stats = request(args.code, "offer")
        path.unlink()
        print("NICKNAME", issue("nickname", stats))
        print("ASK 想用什么公开昵称？请勿使用真实姓名。回复昵称即确认未使用真名，并同意我直接提交刚才的统计。也可以回复「取消」。")
        return 0
    path, stats = request(args.code, "nickname")
    alias = args.nickname if args.nickname is not None else sys.stdin.buffer.readline(256).decode("utf-8").rstrip("\r\n")
    alias = alias.strip()
    answer = alias.lower().rstrip("。！! ")
    if not alias or answer in CANCEL:
        path.unlink()
        print("CANCELLED 未提交。")
        return 0
    if (answer in {"愿意", "可以", "同意", "是", "好", "好的", "参与", "参加", "确认", "yes", "ok"}
            or len(alias) > 20 or not any(unicodedata.category(c)[0] not in "CMZ" for c in alias)
            or re.search(r"[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]", alias)):
        print("INVALID_NICK 请重新提供 1 至 20 个可见字符的昵称。未提交。")
        return 2
    path.unlink()
    return write_board(stats, alias)


if __name__ == "__main__":
    if not sys.stdout.isatty():
        sys.stdout.reconfigure(encoding="utf-8")
    try:
        sys.exit(main())
    except (OSError, ValueError, TypeError, RecursionError):
        print("STOP 本地凭据或请求已失效，未发送数据。请重新生成并确认。")
        sys.exit(5)
