#!/usr/bin/env python3
"""Static dev server for the Pixel 5 workspace.

Usage: python3 serve.py [port]
Serves the exact Reply.Bot landing page with its local GLB + Draco decoder.
"""
import http.server
import socketserver
import sys
import time
import urllib.parse

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/delay.png":
            q = urllib.parse.parse_qs(parsed.query)
            ms = min(30000, int(q.get("ms", ["2200"])[0]))
            time.sleep(ms / 1000)
            self.send_response(200)
            self.send_header("Content-Type", "image/png")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        return super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length)
        if parsed.path == "/err":
            print("JSERR:", body.decode("utf8", "replace")[:800], flush=True)
            self.send_response(200)
            self.end_headers()
            return
        if parsed.path == "/capture":
            with open("/tmp/opencode/canvas_capture.png", "wb") as f:
                f.write(body)
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"ok")
            return
        if parsed.path == "/dump":
            name = urllib.parse.parse_qs(parsed.query).get("name", ["dump"])[0].replace("/", "_")
            with open(f"/tmp/opencode/geom_{name}.bin", "wb") as f:
                f.write(body)
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"ok")
            return
        self.send_error(404)
        return

    def log_message(self, fmt, *args):
        print(fmt % args, flush=True)


if __name__ == "__main__":
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(("127.0.0.1", PORT), Handler) as httpd:
        print(f"Pixel 5 workspace running at http://127.0.0.1:{PORT}/")
        httpd.serve_forever()
