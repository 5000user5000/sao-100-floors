"""Bundle the four authoritative F054 scores for docs-only hosting. Use --write to regenerate."""
from pathlib import Path
import json,sys
floor=Path(__file__).resolve().parents[1]
target=floor.parents[1]/'docs/demos/floor-054/scores.js'
tracks={name:json.loads((floor/'music'/f'{name}.json').read_text()) for name in ('town','field','tower','boss')}
source=('// Generated from floors/floor-054/music by tests/sync-scores.py --write. CC BY-SA 4.0\n'
        'export const scores='+json.dumps(tracks,ensure_ascii=False,separators=(',',':'))+';\n')
if '--write' in sys.argv:target.write_text(source)
if not target.exists() or target.read_text()!=source:sys.exit('Stale 054 scores. Regenerate with --write.')
print('F054 docs score parity OK',*tracks)
