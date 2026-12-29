"""Build a standalone HTML preview without changing the Pages entry point."""
from pathlib import Path
import argparse
import hashlib
import json
import base64
import re
import urllib.request

ROOT = Path(__file__).resolve().parents[3]
DEMO = ROOT / 'docs' / 'demos' / 'floor-040'
THREE_SHA256 = '08fd7545d13d2c7fb65ab691530a802dafefd638596501854f267d0fb13c39e7'
CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0/'


ADDONS = {
    'loaders/GLTFLoader.js': '45139faddd5aaf48ed2d62203d976e5cbd703db1a592de40527f9f6cf58abd44',
    'libs/meshopt_decoder.module.js': '01f48524f4bac6141eaba07e94cc36e7ee56f311796fa6117c159842941b0468',
    'utils/BufferGeometryUtils.js': 'c25b7930e570e9ec56173cd3b866ec8d2e10016630db3937efb439daf1cedbf6',
}
MESHOPT = 'https://cdn.jsdelivr.net/gh/zeux/meshoptimizer@v0.23/'
MODELS = ('player_swordsman.glb', 'ally_rapier_fencer.glb')


def dependency(directory, path, base=CDN):
    if directory:
        return (directory / Path(path).name).read_bytes()
    with urllib.request.urlopen(base + path, timeout=30) as response:
        return response.read()


def build(target, vendor):
    engine = dependency(vendor, 'build/three.module.min.js')
    if hashlib.sha256(engine).hexdigest() != THREE_SHA256:
        raise ValueError('Unexpected Three.js r170 checksum')
    license_text = dependency(vendor, 'LICENSE').decode()
    license_text += '\n' + dependency(vendor, 'LICENSE.md', MESHOPT).decode()
    files = ['../floor-001/frame-budget.js', '../floor-001/aincrad-lighting.js', 'roam.js', 'hud.js', 'hunt.mjs', 'hunting.js', 'humanoid.js', '../floor-001/glb-rig-loader.js', 'world.js', 'meadow.js', 'figures.js', 'jaileum.mjs',
             'encounter.mjs', 'vault.js', 'interior.js', 'entry.js', 'shop.mjs', 'shop-ui.js',
             'weather.mjs', 'flight.mjs', 'score.mjs', 'practice.mjs', 'gallery.js', 'plaza.mjs',
             '../floor-001/town-assets.js', '../floor-001/town-audio.js',
             '../floor-001/audio-engine.js']
    # Newer shared town materials import the palace facade and its geometry helpers.
    # Older checkouts have neither module. Only follow imports the town actually uses.
    for parent, child in [('town-assets.js', 'palace-front.js'),
                          ('palace-front.js', 'architecture.js')]:
        shared_parent = '../floor-001/' + parent
        if shared_parent in files and './' + child in (DEMO / shared_parent).read_text(encoding='utf-8'):
            files.append('../floor-001/' + child)
    # Floor 001 also imports versioned audio modules on newer revisions.
    for child in ('../../shared/models/rig-loader.js', '../floor-001/sfx-bank.js', '../../shared/audio/bgm-player.js'):
        if (DEMO / child).is_file():
            files.append(child)
    aliases = {name: 'demo/' + Path(name).name for name in files}
    modules = {'three': engine}
    for addon, checksum in ADDONS.items():
        source = dependency(vendor, 'examples/jsm/' + addon).replace(b'\r\n', b'\n').rstrip() + b'\n'
        if hashlib.sha256(source).hexdigest() != checksum:
            raise ValueError('Unexpected r170 addon checksum: ' + addon)
        modules['three/addons/' + addon] = source.replace(b"'../utils/", b"'three/addons/utils/")
    simplify = dependency(vendor, 'js/meshopt_simplifier.module.js', MESHOPT).replace(b'\r\n', b'\n').rstrip() + b'\n'
    if hashlib.sha256(simplify).hexdigest() != 'dae9782f72a33887527b5a96d5eeba350858fe540820b287dc8b30901fba85b1':
        raise ValueError('Unexpected meshoptimizer v0.23 checksum')
    modules['meshopt-simplifier'] = simplify
    for name in files:
        source = (DEMO / name).read_text(encoding='utf-8')
        if name == '../floor-001/glb-rig-loader.js':
            # A bundled data: module has no relative URL base. The models
            # themselves are decoded from #models040, never from this path.
            source = source.replace("new URL('./models/', import.meta.url)",
                                    "new URL('https://offline.invalid/models/')")
        for path, specifier in aliases.items():
            original = path if path.startswith('../') else './' + path
            if name.startswith('../floor-001/') and path.startswith('../floor-001/'):
                original = './' + Path(path).name
            for quote in ("'", '"'):
                source = re.sub(re.escape(quote + original) + r'''(?:\?v=[\w.-]+)?''' + quote,
                                quote + specifier + quote, source)
        unresolved = re.findall(r"""(?:from\s*|import\s*\(?\s*)["'](\.[^"']+)["']""", source)
        if unresolved:
            raise ValueError(f"Offline dependency missing in {name}: {unresolved}")
        modules[aliases[name]] = source.encode()
    imports = {key: 'data:text/javascript;base64,' + base64.b64encode(data).decode()
               for key, data in modules.items()}
    html = (DEMO / 'index.html').read_text(encoding='utf-8')
    # Older Floor 001 revisions draw the materials procedurally. Newer ones
    # use WebP maps relative to the Floor 001 entry point.
    shared = DEMO.parent / 'floor-001'
    town = (shared / 'town-assets.js').read_text(encoding='utf-8')
    maps = sorted(set(re.findall(r"""loadPbrMap\(['"]([\w.-]+\.webp)['"]""", town)))
    if maps:
        textures = {name: 'data:image/webp;base64,' + base64.b64encode(
            (shared / 'textures' / 'pbr' / name).read_bytes()).decode() for name in maps}
        html = html.replace('<!-- character-data -->',
                            '<script type="application/json" id="pbr040">' +
                            json.dumps(textures) + '</script><!-- character-data -->')
    folder = DEMO.parent / 'floor-001' / 'models'
    enabled = json.loads((folder / 'manifest.json').read_text(encoding='utf-8'))['enabled']
    data = {name: base64.b64encode((folder / name).read_bytes()).decode() for name in MODELS if name in enabled}
    html = html.replace('<!-- character-data -->', '<script type="application/json" id="models040">' + json.dumps(data) + '</script>')
    css = (DEMO / 'style.css').read_text(encoding='utf-8')
    html = html.replace('<link rel="stylesheet" href="style.css">', '<style>' + css + '</style>')
    html = html.replace("import('./roam.js')", "import('demo/roam.js')")
    html = re.sub(r'<script type="importmap">.*?</script>',
                  '<script type="importmap">' + json.dumps({'imports': imports}) + '</script>',
                  html, flags=re.S)
    project_license = (ROOT / 'LICENSE-CODE').read_text(encoding='utf-8')
    credits = 'SAO 100 Floors · Floor 040 · @chiaomao666 · AI assisted\nhttps://github.com/waterdolphinkiller/sao-100-floors\nContent CC BY-SA 4.0\n'
    html = html.replace('</head>', '<!--\n' + credits + project_license + '\n' + license_text + '\n-->\n</head>')
    with target.open('x', encoding='utf-8') as output:
        output.write(html)
    print(target)


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('output', type=Path, help='New .html file outside the source tree')
    args.add_argument('--vendor', type=Path, help='Local folder with Three.js, Meshoptimizer, their loaders and licenses')
    opts = args.parse_args()
    build(opts.output, opts.vendor)
