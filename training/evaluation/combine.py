"""Join blinded visual ratings and Kaggle metrics by checkpoint and image."""
import csv
import io
import json
import math
from pathlib import Path
from statistics import mean
from zipfile import ZipFile

root = Path(__file__).resolve().parent
out = root / 'combined'
out.mkdir(exist_ok=True)


def index(rows):
    lookup = {(r['checkpoint'], r['file']): r for r in rows}
    assert len(lookup) == len(rows) == 270
    return lookup


def save(name, records):
    with (out/name).open('w', newline='') as f:
        w = csv.DictWriter(f,fieldnames=records[0],lineterminator='\n')
        w.writeheader()
        w.writerows(records)


with ZipFile(root.parents[1]/'data/ringfir_metrics.zip') as z:
    assert z.testzip() is None
    cfg = json.loads(z.read('settings.json'))
    for k,v in json.loads((root/'quantitative/settings.json').read_text()).items():
        assert cfg[k] == v
    clip = index(list(csv.DictReader(io.StringIO(z.read('images.csv').decode()))))
    summary = list(csv.DictReader(io.StringIO(z.read('summary.csv').decode())))
with (root/'scores.csv').open() as f:
    visual = index(list(csv.DictReader(f)))
with (root/'quantitative/images.csv').open() as f:
    local = index(list(csv.DictReader(f)))
assert visual.keys() == local.keys() == clip.keys()
rows = []
for k,r in clip.items():
    for field in ['prompt','seed','strength']:
        assert r[field] == visual[k][field] == local[k][field]
    assert r['prompt_id'] == visual[k]['id'] == local[k]['prompt_id']
    for field in ['seed_distance','ssim_to_base']:
        assert math.isclose(float(r[field]),float(local[k][field]),abs_tol=1e-5)
    assert -1 <= float(r['clip_cosine']) <= 1
    assert int(r['prompt_top1']) == (float(r['clip_margin']) >= 0)
    rows.append({**r, **{f: visual[k][f] for f in ('prompt_match','pair_symmetry','geometry','detail','overall')}})
save('images.csv',rows)
for level in ('summary','prompts'):
    output = []
    for s in summary:
        for p in ([None] if level=='summary' else range(1,11)):
            batch = [r for r in rows if r['checkpoint']==s['checkpoint'] and r['strength']==s['strength']
                     and (not p or int(r['prompt_id'])==p)]
            assert len(batch)==(3 if p else 30)
            record = dict(checkpoint=s['checkpoint'],strength=s['strength'])
            if p:
                record.update(prompt_id=p,prompt=batch[0]['prompt'])
            record.update(n=len(batch),correct=sum(int(r['prompt_top1']) for r in batch))
            for field in ['overall','prompt_match','pair_symmetry','detail','geometry','clip_cosine','clip_margin','prompt_top1','seed_distance','ssim_to_base']:
                score=mean(float(r[field]) for r in batch)
                if not p and field in s:
                    assert abs(score-float(s[field]))<1e-6
                record[field]=round(score,6)
            output.append(record)
    save(level+'.csv',output)
(out/'settings.json').write_text(json.dumps(cfg,indent=2))
