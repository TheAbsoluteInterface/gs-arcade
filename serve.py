"""Private, loopback-only editor. Serve site/ statically for a read-only build."""
import json, os, webbrowser, sys, re
from http.server import SimpleHTTPRequestHandler, HTTPServer
from pathlib import Path
from threading import Timer
root=Path(__file__).resolve().parent/'site'
os.chdir(root)
address='127.0.0.1:8173'
url='http://'+address
reviews=Path('reviews.json')
class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.send_header('Referrer-Policy','no-referrer')
        super().end_headers()
    def parse_request(self):
        if not super().parse_request():return False
        if self.headers.get('Host')!=address:
            self.send_error(403);return False
        return True
    def list_directory(self,path): self.send_error(404)
    def respond(self,data):
        self.send_response(200);self.send_header('Content-Type','application/json');self.end_headers()
        self.wfile.write(json.dumps(data).encode())
    def do_GET(self):
        if self.path=='/contact.json' and not Path('contact.json').exists():return self.respond('')
        if self.path=='/editor.json':return self.respond(True)
        if self.path=='/reviews.json' and not reviews.exists():return self.respond({})
        if self.path=='/library.json' and not Path('library.json').exists():return self.respond([])
        return super().do_GET()
    def do_POST(self):
        if self.path not in ('/reviews.json','/contact.json') or self.headers.get('Origin')!=url or self.headers.get('Content-Type')!='application/json':return self.send_error(403)
        try:
            n=int(self.headers['Content-Length'])
            if not 0<n<100000:raise ValueError
            item=json.loads(self.rfile.read(n))
            if self.path=='/contact.json':
                if item and not re.fullmatch(r'[a-zA-Z0-9._+-]{1,64}@[a-zA-Z0-9.-]{1,185}\.[A-Za-z]{2,24}',item):raise ValueError
                Path('contact.json').write_text(json.dumps(item))
                return self.respond(item)
            key=str(item['id'])
            if not any(str(g['id'])==key for g in json.loads(Path('library.json').read_text())):raise ValueError
            data=json.loads(reviews.read_text()) if reviews.exists() else {}
            if item.get('remove') is True:data.pop(key,None)
            else:
                text=item['text'].strip();stars=item['stars']
                if type(stars)!=int or not 0<=stars<=5 or len(text)>6000 or not text:raise ValueError
                data[key]={'text':text,'stars':stars}
            tmp=reviews.with_suffix('.json.tmp');tmp.write_text(json.dumps(data,indent=2,ensure_ascii=False));tmp.replace(reviews)
            self.respond(data)
        except (TypeError,ValueError,KeyError,AttributeError):self.send_error(400)
if __name__=='__main__':
    try:server=HTTPServer(('127.0.0.1',8173),Handler)
    except OSError:
        if '--open' in sys.argv:webbrowser.open(url)
        raise
    print(url,flush=True)
    if '--open' in sys.argv:Timer(.4,lambda:webbrowser.open(url)).start()
    server.serve_forever()
