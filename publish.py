"""Build and publish the read-only portfolio. No editor or Steam config on Pages."""
from pathlib import Path
import json, os, re, shutil, subprocess, tempfile

ROOT = Path(__file__).resolve().parent
SITE = ROOT / 'site'
REMOTE = 'https://github.com/TheAbsoluteInterface/gs-arcade.git'
BRANCH = 'gh-pages'

def read(name, fallback):
    path = SITE / name
    return json.loads(path.read_text()) if path.is_file() else fallback


def build(out, contact=False):
    library = read('library.json', [])
    if not library:
        raise ValueError('No Steam snapshot. Run sync.py first.')
    reviews = read('reviews.json', {})
    ids = {str(g['id']) for g in library}
    if not set(reviews).issubset(ids):
        raise ValueError('Missing game metadata for a saved review. Refresh Steam before publishing.')
    projects = read('projects.json', json.loads((ROOT/'projects.default.json').read_text()))
    files = set()
    for project in projects:
        if re.fullmatch(r'banners/[a-f0-9]{64}\.webp', project['image']):
            files.add(project['image'])
    for game in library:
        if type(game['id']) is not int:
            raise ValueError('Invalid game ID')
        if game['art']:
            files.add(f"covers/{game['id']}.webp")
    for review in reviews.values():
        for part in review.get('blocks', []):
            if 'image' in part:
                if not re.fullmatch(r'media/[0-9a-f]{64}\.webp',part['image']):
                    raise ValueError('Unexpected image name')
                files.add(part['image'])
    files.update(['style.css','app.js','reader.js'])
    files.update(f'art/{name}.png' for name in ['globe','heart','lamp','logo','mouse','ruby','sync','wheel'])
    files.update(['fonts/Monocraft.ttf','fonts/Monocraft-Bold.ttf','fonts/Monocraft-OFL.txt'])
    out.mkdir(parents=True,exist_ok=True)
    for name in sorted(files):
        src = SITE / name
        if src.resolve() != src or not src.is_file():
            raise ValueError('Missing or invalid site asset: '+name)
        (out/name).parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(src,out/name)
    for page in ['index.html','game.html']:
        html = (SITE/page).read_text()
        html = re.sub(r'<!-- local:start -->.*?<!-- local:end -->','',html,flags=re.S)
        html = html.replace('src="game.js"','src="reader.js"')
        html = html.replace('<meta name="robots" content="noindex,nofollow" />','')
        if any(x in html for x in ('publish.js','id="writer"','id="edit"','noindex')):
            raise ValueError('Editor markup in static build')
        (out/page).write_text(html)
    for name, value in [('projects',projects),('reviews',reviews), ('library',library), ('contact',read('contact.json','') if contact else '')]:
        (out/f'{name}.json').write_text(json.dumps(value,ensure_ascii=False))
    (out/'.nojekyll').touch()


def publish(contact=False):
    # Use a separate index and staging directory, never the user's working tree.
    with tempfile.TemporaryDirectory(prefix='arcade-') as folder:
        out=Path(folder)/'public'
        build(out, contact)
        env=dict(os.environ,GIT_TERMINAL_PROMPT='0',GIT_INDEX_FILE=str(Path(folder)/'index'))
        def git(*args):
            return subprocess.run(['git',*args], cwd=ROOT,env=env,check=True,
                capture_output=True,text=True,timeout=90).stdout.strip()
        if git('remote','get-url','--push','origin') != REMOTE:
            raise ValueError('Unexpected publishing remote')
        parent=git('ls-remote','--heads','origin',BRANCH).split()
        args=[]
        if parent:
            git('fetch','--no-tags','origin',BRANCH)
            args=['-p',parent[0]]
        git('--work-tree='+str(out),'add','-f','--all','--','.')
        tree=git('write-tree')
        if parent and tree==git('rev-parse',parent[0]+'^{tree}'):
            return 'Already up to date.'
        commit=git('commit-tree',tree,*args,'-m','Publish portfolio and Steam journal')
        git('push','origin',commit+':refs/heads/'+BRANCH)
        return 'Published to GitHub. Pages usually updates in a minute or two.'

if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument('--contact',action='store_true',help='Make the saved contact email public')
    parser.add_argument('--preview',type=Path,help='Build to a new directory without pushing')
    options=parser.parse_args()
    if options.preview:
        options.preview.mkdir()
        build(options.preview,options.contact)
    else:
        print(publish(options.contact))
