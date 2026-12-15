"""Private, loopback-only editor. Serve site/ statically for a read-only build."""
import base64, hashlib, io, json, os, re, sys, webbrowser
from http.server import SimpleHTTPRequestHandler, HTTPServer
from pathlib import Path
from threading import Timer
from PIL import Image
from urllib.parse import urlsplit
from publish import publish
import subprocess

root = Path(__file__).resolve().parent / 'site'
os.chdir(root)
address = '127.0.0.1:8173'
url = 'http://' + address
reviews = Path('reviews.json')
media = Path('media')


def prepare_image(src, allowed, pending):
    if src in allowed:
        return src
    if not src.startswith('data:image/webp;base64,'):
        raise ValueError
    raw = base64.b64decode(src.split(',', 1)[1], validate=True)
    if len(raw) > 6_000_000:
        raise ValueError
    with Image.open(io.BytesIO(raw), formats=['WEBP']) as im:
        if max(im.size) > 2400 or im.is_animated:
            raise ValueError
        im.load()
        if im.info.get('exif') or im.info.get('xmp') or im.info.get('icc_profile'):
            clean = io.BytesIO()
            im.save(clean, format="WEBP", quality=94, exif=b"", icc_profile=b"", xmp=b"")
            raw = clean.getvalue()
    name = f'media/{hashlib.sha256(raw).hexdigest()}.webp'
    pending[name] = raw
    return name


def attachments(entry):
    return {p['image'] for p in entry.get('blocks', []) if 'image' in p}


def update(item):
    key = str(item['id'])
    if not any(str(g['id']) == key for g in json.loads(Path('library.json').read_text())):
        raise ValueError
    data = json.loads(reviews.read_text()) if reviews.exists() else {}
    old = attachments(data.get(key, {}))
    pending = {}
    if item.get('remove') is True:
        data.pop(key, None)
    else:
        stars = item['stars']
        if type(stars) != int or not 0 <= stars <= 5:
            raise ValueError
        blocks = []
        for part in item.get('blocks', [{'text':item.get('text','')}]):
            if 'text' in part:
                if not isinstance(part['text'], str):
                    raise ValueError
                blocks.append({'text':part['text']})
            else:
                name = prepare_image(part['image'], old, pending)
                blocks.append({'image': name, 'caption': str(part.get('caption',''))[:500]})
        if not any(b.get('image') or b.get('text','').strip() for b in blocks):
            raise ValueError
        if len(blocks)>201 or sum(len(b.get('text','')) for b in blocks)>250000:
            raise ValueError
        data[key] = {'blocks':blocks,'stars':stars}
    if pending:
        media.mkdir(exist_ok=True)
        for name, content in pending.items():
            Path(name).write_bytes(content)
    tmp = reviews.with_suffix('.json.tmp')
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False))
    tmp.replace(reviews)
    used = set().union(*(attachments(entry) for entry in data.values()))
    for path in old - used:
        if re.fullmatch('media/[0-9a-f]{64}\\.webp',path):
            Path(path).unlink(missing_ok=True)
    return data


def projects():
    path = Path('projects.json')
    if not path.exists():
        path = root.parent / 'projects.default.json'
    return json.loads(path.read_text())


def update_projects(item):
    rows = projects()
    index = item.get('index')
    previous = None
    if index is not None:
        if type(index) is not int or not 0 <= index < len(rows):
            raise ValueError
        previous = rows[index]
        if previous['url'] != item.get('original'):
            raise ValueError
    if item.get('remove') is True:
        if previous is None:
            raise ValueError
        rows.pop(index)
    else:
        name, url, summary = (item[k].strip() for k in ('name','url','summary'))
        tags = [t.strip() for t in item['tags'].split(',') if t.strip()]
        parsed = urlsplit(url)
        if (not name or len(name)>72 or len(summary)>250 or len(url)>2000 or
                not re.match(r'^https?://', url) or not parsed.hostname or parsed.username or
                any(c.isspace() for c in url) or len(tags)>6 or any(len(t)>28 for t in tags)):
            raise ValueError
        img = item['image']
        if img.startswith('data:image/webp;base64,'):
            pending = {}
            img = prepare_image(img, set(), pending)
            path = Path('banners') / Path(img).name
            path.parent.mkdir(exist_ok=True)
            path.write_bytes(pending[img])
            img = str(path)
        elif not re.fullmatch(r'art/(mouse|ruby|globe|sync|wheel|lamp)\.png',img):
            if previous is None or img != previous['image']:
                raise ValueError
        row = dict(name=name,url=url,summary=summary,tags=tags,image=img)
        if previous is None:
            rows.append(row)
        else:
            rows[index]=row
    tmp = Path('projects.json.tmp')
    tmp.write_text(json.dumps(rows, ensure_ascii=False, indent=2))
    tmp.replace('projects.json')
    return rows


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Content-Type-Options','nosniff')
        super().end_headers()

    def parse_request(self):
        if not super().parse_request():
            return False
        if self.headers.get('Host') != address:
            self.send_error(403)
            return False
        return True

    def list_directory(self,path):
        self.send_error(404)

    def respond(self,data):
        self.send_response(200)
        self.send_header('Content-Type','application/json')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

    def do_GET(self):
        if self.path == '/editor.json':
            return self.respond(True)
        if self.path == '/projects.json':
            return self.respond(projects())
        for name, default in [('contact.json',''),('reviews.json',{}),('library.json',[])]:
            if self.path == '/'+name and not Path(name).exists():
                return self.respond(default)
        return super().do_GET()

    def do_POST(self):
        if (self.path not in ('/reviews.json','/contact.json','/projects.json','/publish') or
            self.headers.get('Origin') != url or self.headers.get('Content-Type') != 'application/json'):
            return self.send_error(403)
        try:
            n = int(self.headers['Content-Length'])
            if not 0 < n < 40_000_000:
                return self.send_error(413)
            item = json.loads(self.rfile.read(n))
            if self.path == '/projects.json':
                return self.respond(update_projects(item))
            if self.path == '/publish':
                if item.get('confirm') is not True:
                    return self.send_error(400)
                try:
                    return self.respond({'message': publish(contact=True)})
                except (OSError, subprocess.SubprocessError, ValueError):
                    return self.send_error(502, 'Cannot publish the saved snapshot')
            if self.path == '/contact.json':
                if not isinstance(item,str) or (item and not re.fullmatch(r'[a-zA-Z0-9._+-]{1,64}@[a-zA-Z0-9.-]{1,185}\.[A-Za-z]{2,24}',item)):
                    raise ValueError
                Path('contact.json').write_text(json.dumps(item))
                return self.respond(item)
            self.respond(update(item))
        except (TypeError,ValueError,KeyError,AttributeError,OSError,Image.DecompressionBombError):
            self.send_error(400)


if __name__=='__main__':
    server = HTTPServer(('127.0.0.1',8173),Handler)
    print(url,flush=True)
    if '--open' in sys.argv:
        Timer(.4,lambda:webbrowser.open(url)).start()
    server.serve_forever()
