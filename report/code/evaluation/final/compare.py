from pathlib import Path
import csv,json,io,zipfile,random,hashlib,math,statistics
from PIL import Image
out=Path(__file__).resolve().parent
root=out.parents[1]
data=root/'data'
z=zipfile.ZipFile(data/'trial2_comparison.zip')
base=zipfile.ZipFile(data/'ringfir_1200_full.zip')
trained=zipfile.ZipFile(data/'RingFIR_Trial2_SD15_LoRA_1200_steps.zip')
assert z.testzip() is None
cfg=json.loads(z.read('settings.json'))
for name,h in cfg['hashes'].items():
    step=name.split('/')[0].split('_')[1]
    assert hashlib.sha256(trained.read(f'outputs/candidates/{step}/pytorch_lora_weights.safetensors')).hexdigest()==h
rows=list(csv.DictReader(io.StringIO(z.read('images.csv').decode())))
assert len(rows)==120
models=['base','original_1200','trial2_200','trial2_1200']
lookup={(int(r['prompt_id']),int(r['seed']),r['model']):r for r in rows}
rng=random.Random(1908)
review=[]
for i,prompt in enumerate(cfg['prompts'],1):
    sheet=Image.new('RGB',(4*204,3*204),'white')
    for j,seed in enumerate(cfg['seeds']):
        grid=Image.open(io.BytesIO(z.read(f'grid_{i:02}_{seed}.png'))).convert('RGB')
        samples=[]
        for k,m in enumerate(models):
            r=lookup[i,seed,m]
            assert r['prompt']==prompt and (float(r['clip_margin'])>0)==bool(int(r['top1']))
            if k<2:
                raw=base.read(f'p{i:02}_seed{seed}_scale{[0,0.8][k]}.png')
            else:
                raw=z.read(f'{m}_p{i:02}_seed{seed}.png')
            im=Image.open(io.BytesIO(raw)).convert('RGB')
            assert im.resize((384,384)).tobytes()==grid.crop((384*k,32,384*k+384,416)).tobytes()
            samples.append((im,r))
        rng.shuffle(samples)
        for col,(im,r) in enumerate(samples):
            sheet.paste(im.resize((202,202)),(col*204,j*204))
            review.append(r)
    sheet.save(f'/tmp/finalview{i}.jpg',quality=95)
for s in csv.DictReader(io.StringIO(z.read('summary.csv').decode())):
    g=[r for r in rows if r['model']==s['model']]
    for k in ['clip_cosine','clip_margin','top1']:
        assert math.isclose(float(s[k]),statistics.mean(float(r[k]) for r in g),abs_tol=1e-7)
    print(s['model'],[(r['prompt_id'],r['seed']) for r in g if r['top1']=='0'])
fields=['prompt_match','symmetry','detail','geometry']
for row,code in zip(review,(out/'ratings.txt').read_text().split(),strict=True):
    assert len(code)==4 and set(code)<=set('12345')
    row.update(zip(fields,map(int,code)))
    row['overall']=statistics.mean(map(int,code))
def write(name,records):
    with (out/name).open('w',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=records[0],lineterminator='\n')
        writer.writeheader()
        writer.writerows(records)
write('images.csv',rows)
def aggregate(m,batch):
    return dict(model=m,n=len(batch),correct=sum(int(r['top1']) for r in batch),
        **{key:round(statistics.mean(float(r[key]) for r in batch),6) for key in
        ['clip_cosine','clip_margin','top1',*fields,'overall']})
write('summary.csv',[aggregate(m,[r for r in rows if r['model']==m]) for m in models])
write('prompts.csv',[dict(prompt=p,**aggregate(m,[r for r in rows if r['model']==m and r['prompt']==p])) for p in cfg['prompts'] for m in models])
