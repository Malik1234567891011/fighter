"""tiny localhost receiver: POST /<name> with a body saves it to assets_src/concepts/<name> (for blob images in browser tabs)"""
import http.server, os, sys
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets_src', 'concepts')
class H(http.server.BaseHTTPRequestHandler):
    def cors(self):
        self.send_header('Access-Control-Allow-Origin', '*'); self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS'); self.send_header('Access-Control-Allow-Headers', '*')
        self.send_header('Access-Control-Allow-Private-Network', 'true')
    def do_OPTIONS(self): self.send_response(204); self.cors(); self.end_headers()
    def do_POST(self):
        n = os.path.basename(self.path.strip('/')) or 'img.png'; b = self.rfile.read(int(self.headers['Content-Length']))
        open(os.path.join(OUT, n), 'wb').write(b); self.send_response(200); self.cors(); self.end_headers(); self.wfile.write(str(len(b)).encode())
http.server.HTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 5399), H).serve_forever()
