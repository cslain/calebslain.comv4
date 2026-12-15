#!/usr/bin/env python3
"""Local preview server for calebslain.com 4.0.

Serves the repo root on http://localhost:8000 and keeps it up to date by
running `git pull --ff-only` every few seconds. Standard library only,
works with the python3 that ships with macOS (3.9).

    python3 tools/preview.py
    python3 tools/preview.py --port 8001 --interval 10
    python3 tools/preview.py --no-pull
    python3 tools/preview.py --branch some-branch
"""

import argparse
import email.utils
import mimetypes
import os
import re
import socket
import subprocess
import sys
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), os.pardir))
CHUNK = 256 * 1024

MIME = {
    ".html": "text/html; charset=utf-8",
    ".htm": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".mp4": "video/mp4",
    ".m4v": "video/mp4",
    ".webm": "video/webm",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".ogg": "audio/ogg",
    ".wav": "audio/wav",
    ".wasm": "application/wasm",
    ".glb": "model/gltf-binary",
    ".gltf": "model/gltf+json",
    ".ktx2": "image/ktx2",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8",
    ".xml": "application/xml",
}
NO_STORE = (".html", ".htm", ".js", ".mjs", ".json")


def guess_type(path):
    ext = os.path.splitext(path)[1].lower()
    if ext in MIME:
        return MIME[ext]
    return mimetypes.guess_type(path)[0] or "application/octet-stream"


def parse_range(header, size):
    """Return (start, end) inclusive, None for 'ignore the header', or
    'bad' for an unsatisfiable range."""
    m = re.match(r"^\s*bytes\s*=\s*(.+)$", header or "", re.I)
    if not m:
        return None
    spec = m.group(1).strip()
    if "," in spec:  # several ranges: just send the whole file
        return None
    m = re.match(r"^(\d*)\s*-\s*(\d*)$", spec)
    if not m or (m.group(1) == "" and m.group(2) == ""):
        return None
    a, b = m.group(1), m.group(2)
    if a == "":  # suffix range: last N bytes
        n = int(b)
        if n == 0 or size == 0:
            return "bad"
        return (max(0, size - n), size - 1)
    start = int(a)
    end = int(b) if b != "" else size - 1
    if start >= size:
        return "bad"
    if end < start:
        return None  # malformed, ignore per RFC 7233
    return (start, min(end, size - 1))


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "preview"

    def log_message(self, fmt, *args):
        pass  # quiet

    def log_error(self, fmt, *args):
        try:
            sys.stderr.write("[error] " + (fmt % args) + "\n")
        except Exception:
            pass

    def do_GET(self):
        self.serve(True)

    def do_HEAD(self):
        self.serve(False)

    def send_plain(self, code, text, head=True, extra=None):
        body = text.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if head:
            self.wfile.write(body)

    def resolve(self):
        raw = self.path.split("?", 1)[0].split("#", 1)[0]
        try:
            rel = urllib.parse.unquote(raw, errors="strict")
        except UnicodeDecodeError:
            return None
        if "\x00" in rel or "\\" in rel:
            return None
        parts = [p for p in rel.split("/") if p not in ("", ".")]
        if ".." in parts:
            return None
        full = os.path.realpath(os.path.join(ROOT, *parts))
        if full != ROOT and not full.startswith(ROOT + os.sep):
            return None
        return full, raw

    def serve(self, send_body):
        try:
            self._serve(send_body)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, socket.timeout):
            self.close_connection = True

    def _serve(self, send_body):
        res = self.resolve()
        if res is None:
            return self.send_plain(403, "Forbidden", send_body)
        full, raw = res
        if os.path.isdir(full):
            if not raw.endswith("/"):
                self.send_response(301)
                self.send_header("Location", raw + "/")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            full = os.path.join(full, "index.html")
        if not os.path.isfile(full):
            return self.send_plain(404, "Not found", send_body)
        try:
            f = open(full, "rb")
        except OSError:
            return self.send_plain(403, "Forbidden", send_body)
        with f:
            st = os.fstat(f.fileno())
            size = st.st_size
            etag = '"%x-%x"' % (int(st.st_mtime_ns), size)
            lastmod = email.utils.formatdate(st.st_mtime, usegmt=True)
            ctype = guess_type(full)
            nostore = full.lower().endswith(NO_STORE)

            def base_headers():
                self.send_header("Content-Type", ctype)
                self.send_header("Accept-Ranges", "bytes")
                self.send_header("ETag", etag)
                self.send_header("Last-Modified", lastmod)
                if nostore:
                    self.send_header("Cache-Control", "no-store")
                else:
                    self.send_header("Cache-Control", "no-cache")

            rng_header = self.headers.get("Range")
            # 304 for plain (non-range) conditional requests on cacheable files
            if not nostore and not rng_header:
                inm = self.headers.get("If-None-Match")
                ims = self.headers.get("If-Modified-Since")
                fresh = False
                if inm:
                    fresh = etag in [t.strip() for t in inm.split(",")] or inm.strip() == "*"
                elif ims:
                    try:
                        t = email.utils.parsedate_to_datetime(ims).timestamp()
                        fresh = int(st.st_mtime) <= int(t)
                    except (TypeError, ValueError):
                        fresh = False
                if fresh:
                    self.send_response(304)
                    base_headers()
                    self.end_headers()
                    return

            start, end, code = 0, size - 1, 200
            if rng_header:
                r = parse_range(rng_header, size)
                if r == "bad":
                    self.send_response(416)
                    self.send_header("Content-Range", "bytes */%d" % size)
                    self.send_header("Content-Length", "0")
                    self.send_header("Accept-Ranges", "bytes")
                    self.end_headers()
                    return
                if r is not None:
                    start, end = r
                    code = 206
            length = end - start + 1 if size else 0
            self.send_response(code)
            base_headers()
            if code == 206:
                self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
            self.send_header("Content-Length", str(length))
            self.end_headers()
            if not send_body or length <= 0:
                return
            f.seek(start)
            left = length
            while left > 0:
                buf = f.read(min(CHUNK, left))
                if not buf:
                    break
                self.wfile.write(buf)
                left -= len(buf)


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    request_queue_size = 64


# ---------------------------------------------------------------- git

def git(*args, timeout=60):
    env = dict(os.environ, GIT_TERMINAL_PROMPT="0")
    p = subprocess.run(
        ["git"] + list(args), cwd=ROOT, env=env, timeout=timeout,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True,
    )
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def tree_dirty():
    code, out, _ = git("status", "--porcelain", "--untracked-files=no")
    return code != 0 or bool(out)


def head():
    code, out, _ = git("rev-parse", "HEAD")
    return out if code == 0 else None


class Notes:
    """Print a message only when it differs from the last one."""

    def __init__(self):
        self.last = None

    def say(self, msg):
        if msg != self.last:
            print(msg, flush=True)
            self.last = msg

    def clear(self):
        self.last = None


def pull_once(notes):
    if tree_dirty():
        notes.say("Not updating: you have local changes in this folder. Still serving what is here.")
        return
    before = head()
    try:
        code, _, err = git("pull", "--ff-only", "--quiet")
    except (OSError, subprocess.TimeoutExpired):
        notes.say("Could not reach GitHub just now. Still serving what is here.")
        return
    if code != 0:
        first = err.splitlines()[0] if err else "pull failed"
        notes.say("Not updating (%s). Still serving what is here." % first)
        return
    notes.clear()
    after = head()
    if before and after and before != after:
        code, out, _ = git("log", "--format=%h %s", "%s..%s" % (before, after))
        lines = out.splitlines() if code == 0 else [after[:7]]
        for line in lines[:5]:
            print("New: " + line, flush=True)
        if len(lines) > 5:
            print("New: ...and %d more" % (len(lines) - 5), flush=True)


def pull_loop(interval):
    notes = Notes()
    while True:
        time.sleep(interval)
        try:
            pull_once(notes)
        except Exception as e:  # never let the thread die
            notes.say("Update check failed (%s). Still serving." % e)


def switch_branch(name):
    if tree_dirty():
        print("Not switching to %s: you have local changes in this folder." % name)
        return
    code, _, err = git("fetch", "origin", name)
    if code != 0:
        print("Could not fetch %s (%s). Staying on the current branch." % (name, err.splitlines()[-1] if err else "error"))
        return
    code, _, _ = git("rev-parse", "--verify", "--quiet", "refs/heads/" + name)
    if code == 0:
        code, _, err = git("checkout", name)
    else:
        code, _, err = git("checkout", "-b", name, "--track", "origin/" + name)
    if code != 0:
        print("Could not switch to %s (%s)." % (name, err.splitlines()[-1] if err else "error"))
        return
    print("On branch " + name)


# ---------------------------------------------------------------- main

def main():
    ap = argparse.ArgumentParser(description="Local preview of calebslain.com that follows the repo.")
    ap.add_argument("--port", type=int, default=8000, help="port to serve on (default 8000)")
    ap.add_argument("--interval", type=float, default=5.0, help="seconds between update checks (default 5)")
    ap.add_argument("--no-pull", action="store_true", help="do not fetch updates")
    ap.add_argument("--branch", metavar="NAME", help="fetch and switch to this branch on start")
    args = ap.parse_args()

    if args.branch:
        switch_branch(args.branch)

    server = None
    for port in range(args.port, args.port + 10):
        try:
            server = Server(("127.0.0.1", port), Handler)
            break
        except OSError:
            continue
    if server is None:
        print("Could not find a free port from %d to %d." % (args.port, args.port + 9))
        return 1
    port = server.server_address[1]
    if port != args.port:
        print("Port %d is busy, using %d." % (args.port, port))

    print("Lab:  http://localhost:%d/lab/" % port)
    print("Live: http://localhost:%d/" % port)
    if args.no_pull:
        print("Updates: off")
    else:
        print("Updates: checking GitHub every %g seconds" % args.interval)
    print("Ctrl+C to stop", flush=True)

    if not args.no_pull:
        threading.Thread(target=pull_loop, args=(args.interval,), daemon=True).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
