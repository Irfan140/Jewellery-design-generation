import csv
import io
import json
import zipfile
from pathlib import Path
from statistics import mean

out = Path(__file__).resolve().parent
ratings = (out / 'ratings.txt').read_text().split()
fields = ['prompt_match', 'symmetry', 'detail', 'plausibility']
with zipfile.ZipFile(out.parents[1] / 'data/ringfir_final_ad6iby5m.zip') as z:
    assert z.testzip() is None
    cfg = json.loads(z.read('settings.json'))
    key = json.loads(z.read('key.json'))
    scores = list(csv.DictReader(io.StringIO(z.read('scores.csv').decode())))
    lookup = {(r['case'], r['side']): r for r in scores}
    assert len(lookup) == len(scores) == len(ratings) == 120
    rows = []
    for i, prompt in enumerate(cfg['prompts'], 1):
        for seed in cfg['seeds']:
            case = f'p{i:02}_{seed}'
            assert set(key[case].values()) == set(cfg['hashes'])
            for side in 'AB':
                r = lookup[case, side]
                assert r['model'] == key[case][side]
                assert f'{case}_{side}.png' in z.namelist()
                values = list(map(int, ratings[len(rows)]))
                assert len(values) == 4 and all(1 <= v <= 5 for v in values)
                rows.append(dict(r, prompt=prompt, **dict(zip(fields, values)), overall=mean(values)))

def save(name, records):
    with (out / name).open('w', newline='') as f:
        writer = csv.DictWriter(f, records[0], lineterminator='\n')
        writer.writeheader()
        writer.writerows(records)

save('images.csv', rows)
summary = []
for model in cfg['hashes']:
    subset = [r for r in rows if r['model'] == model]
    metrics = fields + ['overall', 'top1', 'clip_cosine', 'clip_margin']
    summary.append(dict(model=model, **{k: round(mean(float(r[k]) for r in subset), 6) for k in metrics}))
save('summary.csv', summary)
a,b = [[r['overall'] for r in rows if r['model']==m] for m in cfg['hashes']]
print(sum(x>y for x,y in zip(a,b)),sum(x<y for x,y in zip(a,b)))
