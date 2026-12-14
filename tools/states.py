# Saved states and the lab build.
#
#   python3 tools/states.py save <label> "<note>" [--from <git ref>] [--pin] [--lab]
#       Copies index.html (or the one at a git ref; with --lab, lab/index.html) to states/<date>-<label>/index.html,
#       a page that opens that build with today's media. Keeps the newest KEEP states; pinned ones are never dropped.
#   python3 tools/states.py fork
#       Copies index.html to lab/index.html, the build experiments are tried on.
#   python3 tools/states.py promote
#       Copies lab/index.html back over index.html (the live site), without the lab's label.
#
# A copy differs from the original only by the block between the FORK markers: a <base> so its files load
# from the site root, a noindex tag, and a small label at the top of the screen naming the build.
import datetime, html, json, os, re, shutil, subprocess, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
KEEP = 12
BLOCK = re.compile(r"<!--FORK-->.*?<!--/FORK-->\n", re.S)

def fork_block(up, label):
    return ('<!--FORK--><base href="%s"><meta name="robots" content="noindex">'
            '<style>#forktag{position:fixed;top:6px;left:50%%;transform:translateX(-50%%);z-index:99;pointer-events:none;'
            'font:600 9px/1 ui-monospace,Menlo,monospace;letter-spacing:.16em;text-transform:uppercase;color:#04130c;'
            'background:#1eea8c;padding:4px 7px 3px;opacity:.85}</style>'
            '<script>addEventListener("DOMContentLoaded",()=>{let t=document.createElement("div");t.id="forktag";'
            't.textContent=%s;document.body.append(t)})</script><!--/FORK-->\n') % (up, json.dumps(label))

def stamp(src, up, label):
    src = BLOCK.sub("", src)
    assert src.count("<head>\n") == 1
    return src.replace("<head>\n", "<head>\n" + fork_block(up, label), 1)

def read(path):
    return open(os.path.join(ROOT, path), encoding="utf8").read()

def write(path, text):
    full = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, "w", encoding="utf8").write(text)

def git(*a):
    return subprocess.check_output(["git", "-C", ROOT] + list(a)).decode()

def listing(states):
    rows = "".join('<a href="%s/"><b>%s</b><span>%s</span><i>%s%s</i></a>' % (
        s["dir"], html.escape(s["label"]), html.escape(s["note"]), s["date"], " · kept" if s.get("pin") else "")
        for s in reversed(states))
    return ('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta name="robots" content="noindex"><title>Saved states</title><style>body{margin:0;background:#000;color:rgba(30,234,140,.7);'
            'font:13px/1.5 ui-monospace,Menlo,monospace;padding:28px 18px 60px}main{max-width:760px;margin:0 auto}h1{font-size:13px;letter-spacing:.3em;'
            'text-transform:uppercase;color:#1eea8c;margin:0 0 6px}p{margin:0 0 22px}a{display:block;color:inherit;text-decoration:none;'
            'padding:13px 0 12px;border-bottom:1px solid rgba(30,234,140,.18)}a:hover b{text-shadow:0 0 8px rgba(30,234,140,.8)}'
            'b{display:block;color:#1eea8c;letter-spacing:.14em;text-transform:uppercase;font-size:11px}span{display:block}'
            'i{font-style:normal;font-size:11px;color:rgba(30,234,140,.45)}.top a{display:inline-block;border:1px solid rgba(30,234,140,.42);'
            'padding:8px 12px 7px;margin:0 8px 8px 0;color:#1eea8c;font-size:11px;letter-spacing:.14em;text-transform:uppercase}</style></head><body><main>'
            '<h1>Saved states</h1><p>Each opens the gallery as it was at that point, newest first. Sounds, films and pictures are today\'s files.</p>'
            '<p class="top"><a href="../">Live site</a><a href="../lab/">Lab build</a></p>%s</main></body></html>\n') % rows

def save(label, note, ref=None, pin=False, path="index.html"):
    src = git("show", ref + ":" + path) if ref else read(path)
    when = git("log", "-1", "--format=%cI", ref) if ref else datetime.datetime.now(datetime.timezone.utc).isoformat()
    t = datetime.datetime.fromisoformat(when.strip()).astimezone(datetime.timezone(datetime.timedelta(hours=9)))
    name = t.strftime("%m%d-%H%M-") + label
    meta_path = os.path.join(ROOT, "states", "states.json")
    states = json.load(open(meta_path)) if os.path.exists(meta_path) else []
    states = [s for s in states if s["dir"] != name]
    states.append({"dir": name, "label": label.replace("-", " "), "note": note, "date": t.strftime("%b %d, %H:%M Tokyo"),
                   "commit": (git("rev-parse", "--short", ref).strip() if ref else ""), "pin": pin})
    states.sort(key=lambda s: s["dir"])
    write("states/%s/index.html" % name, stamp(src, "../../", "Saved state · " + t.strftime("%b %d %H:%M") + " · " + label.replace("-", " ")))
    loose = [s for s in states if not s.get("pin")]
    while len(states) > KEEP and loose:
        old = loose.pop(0)
        states.remove(old)
        shutil.rmtree(os.path.join(ROOT, "states", old["dir"]), ignore_errors=True)
    write("states/states.json", json.dumps(states, indent=1) + "\n")
    write("states/index.html", listing(states))
    print("saved states/%s" % name)

if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["save"]:
        save(a[1], a[2], a[a.index("--from") + 1] if "--from" in a else None, "--pin" in a, "lab/index.html" if "--lab" in a else "index.html")
    elif a[:1] == ["fork"]:
        write("lab/index.html", stamp(read("index.html"), "../", "Lab build"))
    elif a[:1] == ["promote"]:
        write("index.html", BLOCK.sub("", read("lab/index.html")))
    else:
        print(__doc__ or "see the comment at the top of this file")
