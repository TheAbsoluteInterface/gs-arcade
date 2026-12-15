"""Import game names, artwork and minutes from a local Linux Steam cache."""
from pathlib import Path
import struct,re,json,collections
from PIL import Image
base=Path.home()/'.steam/steam'
site=Path(__file__).parent/'site'
def apps():
    data=(base/'appcache/appinfo.vdf').read_bytes()
    assert data[:4]==b')DV\x07', 'Expected Steam appinfo v29'
    table=struct.unpack_from('<Q',data,8)[0]
    names=data[table+4:].split(b'\0')
    def marker(key):return b'\x01'+struct.pack('<I',names.index(key))
    def value(block,key):return block.partition(marker(key))[2].split(b'\0')[0].decode(errors='replace')
    pos=16
    while pos+8<table:
        i,n=struct.unpack_from('<II',data,pos)
        if not i:break
        block=data[pos+68:pos+8+n];pos+=8+n
        yield i,value(block,b'name'),value(block,b'type').lower()
def times():
    cfg,=base.glob('userdata/*/config/localconfig.vdf')
    contents=cfg.read_text().split('"apps"',1)[1].split('\n\t\t\t\t}',1)[0]
    return {int(i):int(m.group(1)) for i,s in re.findall(r'\n\t{5}"(\d+)"\s+\{(.*?)\n\t{5}\}',contents,re.S) if (m:=re.search(r'"Playtime"\s+"(\d+)"',s))}
def cover(i):
    out=site/f'covers/{i}.webp'
    if out.exists():return True
    root=base/'appcache/librarycache'/str(i)
    for f in sorted(root.rglob('*header.jpg'),key=lambda f:f.name!='header.jpg'):
        try:
            with Image.open(f) as img:
                if 2.08<img.width/img.height<2.22 and img.width>=300:
                    img.thumbnail((460,215));img.convert('RGB').save(out,quality=83);return True
        except OSError:pass
    return False
def packages():
    data=(base/'appcache/packageinfo.vdf').read_bytes()
    groups=re.findall(b'\x00appids\x00((?:\x02[0-9]+\x00.{4})+)',data,re.S)
    return {struct.unpack('<I',j)[0] for mat in groups for j in re.findall(b'\x02[0-9]+\x00(.{4})',mat,re.S)}
if __name__=='__main__':
    (site/'covers').mkdir(exist_ok=True)
    records={i:(n.strip(),t) for i,n,t in apps()}
    minutes=times();licensed=packages()
    overrides=site.parent/'titles.local.json'
    if overrides.exists():
        for i,n in json.loads(overrides.read_text()).items():records.setdefault(int(i),(n,'demo' if n.endswith('Demo') else 'game'))
    games=[]
    for i in sorted(set(minutes)|licensed):
        name,kind=records.get(i,(f'Steam app {i}','unknown'))
        if kind!='game' and (i not in minutes or kind not in ('demo','beta','unknown','application')):continue
        games.append(dict(id=i,name=name,minutes=minutes.get(i,0),art=cover(i),kind=kind))
    if not games:raise SystemExit('No entries; not replacing library.')
    (site/'library.json').write_text(json.dumps(games,ensure_ascii=False,indent=1))
    print(len(games),'entries;',sum(g['art'] for g in games),'covers;',collections.Counter(g['kind'] for g in games))
