"""Local preview: shows the app in a phone, and keeps your sign-up in a private file on this Mac.
Only for this computer. Never put this online: the saved file holds your sign-in."""
import http.server, json, os, pathlib, sys

APP = pathlib.Path(__file__).resolve().parent.parent
SAVED = pathlib.Path(os.environ.get("CHAIRMATES_SAVED") or pathlib.Path.home() / "Library/Application Support/Chairmates Preview/saved.json")
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 4173
HERE = {f"localhost:{PORT}", f"127.0.0.1:{PORT}"}

class Preview(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kw):
        super().__init__(*args, directory=str(APP), **kw)

    def answer(self, code, body=b"", kind="application/json"):
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def ours(self):  # refuse other websites, including ones that point their name at this computer
        origin = self.headers.get("Origin")
        return (self.headers.get("Host") in HERE and self.headers.get("Sec-Fetch-Site", "same-origin") in ("same-origin", "none")
                and (origin is None or origin.replace("http://", "", 1) in HERE))

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")  # always show the latest version
        super().end_headers()

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/preview/saved":
            if not self.ours(): return self.answer(403)
            return self.answer(200, SAVED.read_bytes() if SAVED.exists() else b"{}")
        file = pathlib.Path(self.translate_path(self.path))
        if any(p.startswith(".") for p in file.relative_to(APP).parts) or file.suffix == ".py": return self.answer(404)
        if file.is_dir(): file = file / "index.html"
        if file.suffix == ".html" and file.is_file() and file.parent.name != "preview":
            page = file.read_text("utf-8").replace("<head>", '<head>\n<script src="/preview/frame.js"></script>', 1)
            return self.answer(200, page.encode(), "text/html; charset=utf-8")
        super().do_GET()

    def do_PUT(self):
        size = int(self.headers.get("Content-Length") or 0)
        if self.path != "/preview/saved" or not self.headers.get("Origin") or not self.ours() or not 0 < size < 1_000_000: return self.answer(403)
        try:
            data = json.loads(self.rfile.read(size))
            assert isinstance(data, dict) and all(isinstance(v, str) for v in data.values())
        except (ValueError, AssertionError): return self.answer(400)
        SAVED.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        part = SAVED.with_name(f"{SAVED.name}.{os.getpid()}.part")
        with os.fdopen(os.open(part, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f: json.dump(data, f)
        part.replace(SAVED)
        self.answer(200, b"{}")

    def do_DELETE(self):
        if self.path != "/preview/saved" or not self.headers.get("Origin") or not self.ours(): return self.answer(403)
        SAVED.unlink(missing_ok=True)
        self.answer(200, b"{}")

    def log_message(self, form, *args):
        if len(args) > 1 and str(args[1])[0] in "45": super().log_message(form, *args)

http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Preview).serve_forever()
