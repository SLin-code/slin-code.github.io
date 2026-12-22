import argparse
import collections
import contextlib
import datetime as dt
import hashlib
import json
import math
import os
from pathlib import Path
import re
import runpy
import sqlite3
import sys
import tempfile


NAMES = {
    "codex": "Codex", "claude": "Claude Code", "zcode": "ZCode",
    "workbuddy": "WorkBuddy", "codebuddy": "CodeBuddy", "opencode": "OpenCode",
    "gemini": "Gemini CLI", "pi": "Pi", "openclaw": "OpenClaw",
}
TEMPLATE = Path(__file__).resolve().parents[1] / "assets" / "report.html"
MARKER = "__AI_WRAPPED_DATA__"
SAFE_MAX = 2**53 - 1
MAX_LINE = 16 * 1024 * 1024
MAX_DOCUMENT = 64 * 1024 * 1024


def obj(value):
    return value if isinstance(value, dict) else {}


def identifier(*values):
    for value in values:
        if isinstance(value, (str, int)) and not isinstance(value, bool) and str(value).strip():
            return str(value)
    return ""


def model_label(value):
    if not isinstance(value, str):
        return ""
    name = value.rsplit("/", 1)[-1].strip().lower()
    name = re.sub(r"-20\d{6}$", "", name)
    if re.fullmatch(r"(?:gpt|codex|o[134]|claude|glm|gemini|deepseek|qwen|minimax|kimi|grok|mistral|llama|doubao|moonshot|sonnet|opus|haiku)(?:[. _-]?[a-z0-9]){0,30}", name):
        return name[:42]
    return ""


def milliseconds(value):
    if isinstance(value, str):
        if not value.strip().isdigit():
            if value.endswith("Z"):
                value = value[:-1] + "+00:00"
            return round(dt.datetime.fromisoformat(value).timestamp() * 1000)
        value = int(value)
    if type(value) not in (int, float) or not math.isfinite(value) or value <= 0:
        raise ValueError("time")
    return round(value if value >= 10**11 else value * 1000)


def number(fields, *keys):
    for key in keys:
        value = fields.get(key)
        if value is None:
            continue
        if isinstance(value, str) and value.isdecimal():
            value = int(value)
        if type(value) is not int or not 0 <= value <= SAFE_MAX:
            raise ValueError("count")
        return value
    return 0


def usage_tokens(usage, agent):
    total = number(usage, "total_tokens", "totalTokens", "total", "computed_total_tokens")
    if total:
        return total
    total = number(usage, "input_tokens", "prompt_tokens", "inputTokens", "input")
    total += number(usage, "output_tokens", "completion_tokens", "outputTokens", "output")
    if agent == "claude":
        total += number(usage, "cache_creation_input_tokens") + number(usage, "cache_read_input_tokens")
    elif agent in ("pi", "openclaw"):
        total += number(usage, "cacheRead") + number(usage, "cacheWrite")
    elif agent == "opencode":
        cache = obj(usage.get("cache"))
        total += number(cache, "read") + number(cache, "write") + number(usage, "reasoning")
    elif agent == "gemini":
        total += number(usage, "thoughts") + number(usage, "tool")
    return total


class Ledger:
    def __init__(self, year, end):
        self.start = dt.date(year, 1, 1)
        self.end = end
        self.sessions = {}
        self.start_ms = round(dt.datetime.combine(self.start, dt.time.min).timestamp() * 1000)
        self.until_ms = round(dt.datetime.combine(end + dt.timedelta(days=1), dt.time.min).timestamp() * 1000)
        self.issues = collections.Counter()
        self.found = set()
        self.legacy = False

    def day(self, stamp):
        return (dt.date.fromtimestamp(stamp / 1000) - self.start).days

    def add(self, agent, session, event, timestamp, tokens, model, finished=None):
        if not tokens:
            return
        if not session or not event or not 0 < tokens <= SAFE_MAX:
            raise ValueError("record")
        start = milliseconds(timestamp)
        if not self.start_ms <= start < self.until_ms:
            return
        end = start
        if finished:
            try:
                end = milliseconds(finished)
                if not start <= end < self.until_ms:
                    end = start
            except (ValueError, OverflowError, OSError):
                self.issues[agent] += 1
        events = self.sessions.setdefault((agent, session), {})
        candidate = (tokens, model_label(model), start, end)
        previous = events.get(event)
        if previous is None or candidate > previous:
            events[event] = candidate

    def summary(self):
        if not self.sessions:
            return None
        sessions = []
        starts = collections.Counter()
        weights = collections.Counter()
        labels = collections.Counter()
        for (agent, _), events in self.sessions.items():
            first, last, total = self.until_ms, self.start_ms, 0
            for tokens, label, start, end in events.values():
                weights[self.day(start), agent] += tokens
                labels[label] += tokens
                first, last, total = min(first, start), max(last, end), total + tokens
            day = self.day(first)
            starts[(day, agent)] += 1
            sessions.append(dict(day=day, name=NAMES[agent], tokens=total, seconds=(last-first)//1000))
        daily = [[day, agent, tokens, starts[day, agent]]
                 for (day, agent), tokens in sorted(weights.items())]
        total = sum(item["tokens"] for item in sessions)
        if not (0 < total <= SAFE_MAX and total == sum(weights.values()) == sum(labels.values())
                and len(sessions) == sum(row[3] for row in daily)):
            raise ValueError("totals")
        active = {row[1] for row in daily}
        models = [dict(name=name, tokens=tokens) for name, tokens in sorted(labels.items()) if name and tokens]
        longest = max(sessions, key=lambda row: (row["seconds"], row["tokens"], -row["day"]))
        return dict(year=self.start.year, lastDay=(self.end-self.start).days,
                    agents=[dict(id=key, name=name) for key, name in NAMES.items() if key in active],
                    daily=daily, models=models, tokens=total, count=len(sessions),
                    longest=longest if longest["seconds"] else None,
                    largest=max(sessions, key=lambda row: (row["tokens"], -row["day"])),
                    missing=[name for key, name in NAMES.items() if key in self.found - active],
                    issues={NAMES[key]: count for key, count in sorted(self.issues.items()) if count},
                    legacy=self.legacy)


def files(root, suffix, ledger, agent):
    def on_error(error):
        if not isinstance(error, FileNotFoundError):
            ledger.issues[agent] += 1

    if root.is_symlink():
        return
    for parent, directories, names in os.walk(root, onerror=on_error):
        directories.sort()
        for name in sorted(names):
            if name.endswith(suffix):
                path = Path(parent) / name
                if not path.is_symlink() and path.is_file():
                    yield path


def json_lines(path, ledger, agent):
    with path.open("rb") as stream:
        while True:
            line = stream.readline(MAX_LINE + 1)
            if not line:
                break
            if len(line) > MAX_LINE:
                while line and not line.endswith(b"\n"):
                    line = stream.readline(MAX_LINE)
                ledger.issues[agent] += 1
                continue
            if agent == "codex" and not any(tag in line[:512] for tag in
                                             (b'"token_count"', b'"session_meta"', b'"turn_context"')):
                continue
            if not line.strip():
                continue
            try:
                row = json.loads(line)
                if not isinstance(row, dict):
                    raise ValueError("row")
                yield row
            except (ValueError, RecursionError):
                ledger.issues[agent] += 1


def read_log(path, ledger, agent, preferred):
    session = path.stem
    model = ""
    baseline = 0
    for row in json_lines(path, ledger, agent):
        try:
            kind = row.get("type")
            stamp = row.get("timestamp")
            if agent == "codex":
                payload = obj(row.get("payload"))
                if kind == "session_meta":
                    session = identifier(payload.get("id"), session)
                    model = payload.get("model", "")
                    baseline = 0
                    continue
                if kind == "turn_context":
                    model = payload.get("model") or model
                    continue
                if kind != "event_msg" or payload.get("type") != "token_count":
                    continue
                info = obj(payload.get("info"))
                cumulative = usage_tokens(obj(info.get("total_token_usage")), agent)
                last = usage_tokens(obj(info.get("last_token_usage")), agent)
                if cumulative and cumulative == baseline:
                    continue
                if not cumulative and not last:
                    continue
                tokens = last or (cumulative - baseline if cumulative > baseline else cumulative)
                baseline = cumulative or baseline + tokens
                event = (milliseconds(stamp), cumulative, last)
                ledger.add(agent, session, event, stamp, tokens, info.get("model") or model)
                continue
            if kind == "session" and agent in ("openclaw", "pi"):
                session = identifier(row.get("id"), session)
                continue
            session = identifier(row.get("sessionId"), row.get("session_id"), session)
            if session in preferred:
                continue
            msg = obj(row.get("message"))
            provider = obj(row.get("providerData"))
            role = msg.get("role") or row.get("role") or kind
            if role not in ("assistant", "model") and not provider:
                continue
            usage = obj(provider.get("rawUsage")) or obj(msg.get("usage")) or obj(row.get("usage")) or obj(row.get("token_usage"))
            if not usage and agent == "zcode":
                usage = row
            tokens = usage_tokens(usage, agent)
            if not tokens:
                continue
            label = msg.get("model") or provider.get("requestModelId") or provider.get("model") or row.get("model")
            event = identifier(provider.get("messageId"), msg.get("id"), row.get("requestId"), row.get("id"), row.get("uuid"))
            stamp = stamp or msg.get("timestamp")
            ledger.add(agent, session, event or (milliseconds(stamp), tokens), stamp, tokens, label)
        except (ValueError, OverflowError, OSError):
            ledger.issues[agent] += 1


def opencode_message(ledger, row, session, event, stamp):
    if row.get("role") != "assistant":
        return
    times = obj(row.get("time"))
    ledger.add("opencode", identifier(row.get("sessionID"), session), identifier(row.get("id"), event),
               times.get("created") or stamp, usage_tokens(obj(row.get("tokens")), "opencode"),
               row.get("modelID"), times.get("completed"))


def read_document(path, ledger, agent, preferred):
    if path.stat().st_size > MAX_DOCUMENT:
        raise ValueError("document")
    with path.open("rb") as stream:
        root = obj(json.load(stream))
    if agent == "opencode":
        session = identifier(root.get("sessionID"), path.parent.name)
        if session not in preferred:
            opencode_message(ledger, root, session, path.stem, None)
        return
    session = identifier(root.get("sessionId"), path.stem)
    messages = root.get("messages")
    if not isinstance(messages, list):
        raise ValueError("messages")
    for index, entry in enumerate(messages):
        row = obj(entry)
        if row.get("type") not in ("gemini", "assistant", "model"):
            continue
        try:
            ledger.add(agent, session, identifier(row.get("id"), index), row.get("timestamp"),
                       usage_tokens(obj(row.get("tokens")), agent), row.get("model"))
        except (ValueError, OverflowError, OSError):
            ledger.issues[agent] += 1


def read_database(path, ledger, agent, preferred):
    if path.is_symlink() or not path.is_file():
        return
    ledger.found.add(agent)
    try:
        with contextlib.closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True, timeout=3)) as connection:
            connection.execute("PRAGMA query_only=ON")
            connection.execute("PRAGMA trusted_schema=OFF")
            connection.row_factory = sqlite3.Row
            if agent == "zcode":
                columns = {row["name"] for row in connection.execute("PRAGMA table_info(model_usage)")}
                required = {"session_id", "started_at", "id"}
                if not required <= columns or not columns.intersection({"input_tokens", "computed_total_tokens", "total_tokens"}):
                    raise ValueError("schema")
                allowed = required | {"model_id", "completed_at", "input_tokens", "output_tokens", "computed_total_tokens", "total_tokens"}
                query = "SELECT " + ", ".join(sorted(columns & allowed)) + " FROM model_usage ORDER BY started_at, id"
            elif agent == "opencode":
                query = "SELECT session_id, id, time_created, data FROM message ORDER BY time_created, id"
            else:
                query = "SELECT session_id, used, updated_at FROM session_usage WHERE used > 0 ORDER BY updated_at DESC"
            for record in connection.execute(query):
                try:
                    row = dict(record)
                    session = identifier(row.get("session_id"))
                    if not session:
                        raise ValueError("session")
                    if agent == "zcode":
                        ledger.add(agent, session, identifier(row["id"]), row["started_at"], usage_tokens(row, agent),
                                   row.get("model_id"), row.get("completed_at"))
                    elif agent == "opencode":
                        opencode_message(ledger, obj(json.loads(row["data"])), session, row["id"], row["time_created"])
                    elif (agent, session) not in ledger.sessions:
                        ledger.add(agent, session, "aggregate", row["updated_at"], number(row, "used"), "")
                        if (agent, session) in ledger.sessions:
                            ledger.legacy = True
                    if (agent, session) in ledger.sessions:
                        preferred.add(session)
                except (ValueError, TypeError, RecursionError, OverflowError, OSError):
                    ledger.issues[agent] += 1
    except (sqlite3.Error, ValueError, OSError):
        ledger.issues[agent] += 1


def scan(ledger):
    home = Path.home()
    preferences = collections.defaultdict(set)
    storage = Path(os.environ.get("XDG_DATA_HOME") or home / ".local/share") / "opencode"
    read_database(home / ".zcode/cli/db/db.sqlite", ledger, "zcode", preferences["zcode"])
    read_database(storage / "opencode.db", ledger, "opencode", preferences["opencode"])
    sources = [
        ("codex", home / ".codex/sessions"), ("codex", home / ".codex/archived_sessions"),
        ("claude", home / ".claude/projects"), ("zcode", home / ".zcode/projects"),
        ("workbuddy", home / ".workbuddy/projects"), ("workbuddy", home / ".workbuddy-ai/projects"),
        ("codebuddy", home / ".codebuddy/projects"), ("opencode", storage / "storage/message"),
        ("gemini", home / ".gemini/tmp"), ("pi", home / ".pi/agent/sessions"),
        ("openclaw", home / ".openclaw/agents"),
    ]
    for variable, agent, folders in [("CODEX_HOME", "codex", ("sessions", "archived_sessions")),
                                      ("CLAUDE_CONFIG_DIR", "claude", ("projects",))]:
        configured = os.environ.get(variable)
        if configured and Path(configured).is_absolute():
            sources.extend((agent, Path(configured) / folder) for folder in folders)
    for agent, root in dict.fromkeys(sources):
        suffix = ".json" if agent in ("opencode", "gemini") else ".jsonl"
        for path in files(root, suffix, ledger, agent):
            if agent == "gemini" and (path.parent.name != "chats" or not path.name.startswith("session-")):
                continue
            if agent == "openclaw" and path.parent.name != "sessions":
                continue
            ledger.found.add(agent)
            try:
                if suffix == ".json":
                    read_document(path, ledger, agent, preferences[agent])
                else:
                    read_log(path, ledger, agent, preferences[agent])
            except (ValueError, RecursionError, OSError, OverflowError):
                ledger.issues[agent] += 1
    for folder in (".workbuddy", ".workbuddy-ai"):
        read_database(home / folder / "workbuddy.db", ledger, "workbuddy", preferences["workbuddy"])


def load_template():
    try:
        template = TEMPLATE.read_text(encoding="utf-8")
        expected = TEMPLATE.with_suffix(".sha256").read_text(encoding="ascii").strip()
    except (OSError, UnicodeError):
        return None
    if template.count(MARKER) != 1 or hashlib.sha256(template.encode("utf-8")).hexdigest() != expected:
        return None
    return template


def render(template, report):
    payload = json.dumps(report, ensure_ascii=True, separators=(",", ":"), sort_keys=True)
    safe = payload.replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
    return template.replace(MARKER, safe).encode("utf-8")


def save(content, folder, year):
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    digest = hashlib.sha256(content).hexdigest()[:12]
    output = folder / f"AI-Wrapped-{year}-{digest}.html"
    if output.exists() or output.is_symlink():
        if output.is_symlink() or not output.is_file() or output.read_bytes() != content:
            raise OSError("conflict")
        return output
    with tempfile.NamedTemporaryFile(dir=folder, delete=False) as stream:
        temporary = Path(stream.name)
        try:
            stream.write(content)
            stream.flush()
            os.fsync(stream.fileno())
        except OSError:
            stream.close()
            temporary.unlink(missing_ok=True)
            raise
    try:
        if temporary.read_bytes() != content:
            raise OSError("incomplete")
        os.replace(temporary, output)
    finally:
        temporary.unlink(missing_ok=True)
    return output


def main():
    today = dt.date.today()
    parser = argparse.ArgumentParser(description="AI Wrapped · 本地用量年报")
    parser.add_argument("--year", type=int, default=today.year)
    parser.add_argument("--offer", action="store_true", help="在本地准备年度榜单邀请，不联网")
    options = parser.parse_args()
    year = options.year
    if not 2020 <= year <= today.year:
        print(f"ERROR YEAR：年份需在 2020 至 {today.year} 之间。")
        return 2
    template = load_template()
    if not template:
        print("ERROR TEMPLATE：模板缺失或不完整，请重新解压完整的 Skill 包。")
        return 2
    ledger = Ledger(year, min(today, dt.date(year, 12, 31)))
    scan(ledger)
    report = ledger.summary()
    if not report:
        found = "、".join(name for key, name in NAMES.items() if key in ledger.found)
        print(f"ERROR NO_DATA：本机未找到 {year} 年可核验的 Token 记录，未生成年报。")
        if found:
            print(f"发现文件：{found}。请核对年份、日志留存和客户端格式。")
        else:
            print("请在保存会话的本机运行，确认当前用户有读取权限。")
        if ledger.issues:
            print("部分记录无法读取：" + "、".join(NAMES[key] for key in ledger.issues))
        return 3
    content = render(template, report)
    output = save(content, Path.home() / "AI-Wrapped", year)
    print(f"OK {year} · 仅本机留存用量：" + "、".join(entry["name"] for entry in report["agents"]))
    print("HTML", "~/AI-Wrapped/" + output.name)
    if report["missing"]:
        print("有文件但当年无可用记录：" + "、".join(report["missing"]))
    if report["issues"]:
        print("部分记录无法读取：" + "、".join(report["issues"]))
    if report["legacy"]:
        print("旧版 WorkBuddy 的会话汇总按最后更新时间归入。")
    if options.offer and year == 2026:
        try:
            board = runpy.run_path(str(Path(__file__).with_name("board.py")))
            board["offer"](report)
        except (OSError, ValueError, KeyError, ImportError):
            print("本地年报已生成，暂时无法准备榜单邀请。")
    return 0


if __name__ == "__main__":
    if sys.version_info < (3, 9):
        sys.exit("ERROR PYTHON：需要 Python 3.9 或更新版本。")
    if not sys.stdout.isatty():
        sys.stdout.reconfigure(encoding="utf-8")
    try:
        sys.exit(main())
    except OSError:
        print("ERROR IO：请检查模板、主目录写入权限和磁盘空间。")
        sys.exit(4)
    except (ValueError, OverflowError, RecursionError):
        print("ERROR VALIDATION：模板或用量汇总未通过校验，未生成文件。")
        sys.exit(5)
