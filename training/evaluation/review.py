import io, csv, zipfile, json, random, hashlib
from pathlib import Path
from PIL import Image, ImageDraw

out = Path(__file__).resolve().parent
archives = [zipfile.ZipFile(out.parents[1]/'data'/f'ringfir_{k}_full.zip') for k in (1200,2400)]
def read(z):
    assert z.testzip() is None
    cfg=json.loads(z.read('settings.json'))
    print(cfg.pop('adapter'))
    rows=list(csv.DictReader(io.StringIO(z.read('scores.csv').decode())))
    assert len(rows)==150
    for row in rows:
        i=cfg['prompts'].index(row['prompt'])+1
        assert row['file']==f"p{i:02}_seed{row['seed']}_scale{row['strength']}.png"
    return cfg,{r['file'] for r in rows}
cfg,names=read(archives[0])
assert (cfg,names)==read(archives[1])
rng=random.Random(735)
key=[]
hashes=set()
for i,prompt in enumerate(cfg['prompts'],1):
    sheet=Image.new('RGB',(9*180,3*180),'white')
    for j,seed in enumerate(cfg['seeds']):
        group=[]
        for scale in cfg['strengths']:
            name=f'p{i:02}_seed{seed}_scale{scale}.png'
            assert name in names
            for k,z in enumerate(archives):
                im=Image.open(io.BytesIO(z.read(name))).convert('RGB')
                assert im.size==(512,512)
                h=hashlib.sha256(im.tobytes()).hexdigest()
                if not scale and k:
                    assert h==base_hash
                    continue
                if not scale:base_hash=h
                hashes.add(h)
                group.append((im,[i,prompt,seed,1200*(k+1) if scale else 0,scale,name]))
        rng.shuffle(group)
        for col,(im,record) in enumerate(group):
            sheet.paste(im.resize((178,178),Image.Resampling.LANCZOS),(col*180,j*180))
            key.append(record)
    if __import__('os').getenv('REVIEW_SHEETS'):
        sheet.save(out/f'review{i}.jpg',quality=94)
print(len(key),len(hashes))
from statistics import mean
from collections import defaultdict
import base64
ratings=(out/'ratings.txt').read_text().split()
data=[]
for record,code in zip(key,ratings,strict=True):
    assert len(code)==4 and set(code)<=set('12345')
    scores=list(map(int,code))
    data.append(record+scores+[mean(scores)])
data.sort()
groups=defaultdict(list)
for r in data:groups[tuple(r[3:5])].append(r)
assert len(groups)==9 and all(len(g)==30 for g in groups.values())
metrics=['prompt_match','pair_symmetry','detail','geometry','overall']
fields=['id','prompt','seed','checkpoint','strength','file']+metrics
def write(name,header,rows):
    with (out/name).open('w',newline='') as f:
        w=csv.writer(f)
        w.writerow(header)
        w.writerows(rows)
write('scores.csv',fields,data)
def avg(rows):
    return [round(mean(r[i] for r in rows),4) for i in range(6,11)]
def label(k):
    return f'{k[0]:,} / {k[1]}' if k[0] else 'Base SD 1.5'
summary=[[*k,*avg(rows),sum(min(r[6:10])>=4 for r in rows)] for k,rows in groups.items()]
write('summary.csv',['checkpoint','strength',*metrics,'all_four_at_least_4'],summary)
titles=['Hoops','Jhumkas','Peacocks','Butterflies','Lotus','Pearl drops','Hearts','Chandeliers','Triangles','Crescents']
by_prompt=[[titles[i-1],*k,*avg([r for r in rows if r[0]==i])] for k,rows in groups.items() for i in range(1,11)]
write('by_prompt.csv',['design','checkpoint','strength',*metrics],by_prompt)
for n in (1200,2400):
    write(f'scores_{n}.csv',fields,[r[:3]+[n]+r[4:] for r in data if r[3] in (0,n)])
svg=['<svg xmlns="http://www.w3.org/2000/svg" width="1030" height="486" font-family="Arial,sans-serif"><rect width="100%" height="100%" fill="#f6f8fa"/>']
def text(x,y,s,size=14):
    svg.append(f'<text x="{x}" y="{y}" font-size="{size}" fill="#152b40">{s}</text>')
text(25,38,'RingFIR  /  Visual review by design',23)
text(25,65,'Mean of four ratings across three seeds. Darker cells indicate higher ratings on a 1–5 scale.')
text(25,102,'Steps / strength')
for i,t in enumerate(titles+['Overall']):text(146+79*i,102,t,12)
for j,(k,g) in enumerate(groups.items()):
    y=115+j*37
    text(25,y+22,label(k))
    for i,v in enumerate([r[-1] for r in by_prompt if tuple(r[1:3])==k]+[avg(g)[-1]]):
        x=144+i*79
        svg.append(f'<rect x="{x}" y="{y}" width="76" height="33" fill="#009e91" fill-opacity="{max(.06,(v-2.8)/3):.3f}" rx="4"/>')
        text(x+23,y+22,f'{v:.2f}')
text(25,470,'AI visual ratings of thumbnails   /   30 outputs per setting   /   270 distinct images',13)
svg.append('</svg>')
chart=''.join(svg)
(out/'comparison.svg').write_text(chart)
items=[]
for r in data:
    z=archives[int(r[3]==2400)]
    b=io.BytesIO()
    Image.open(io.BytesIO(z.read(r[5]))).convert('RGB').save(b,'JPEG',quality=87)
    items.append([r[0],r[1],r[2],label(r[3:5]),r[6:],base64.b64encode(b.getvalue()).decode()])
html="""<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>RingFIR | Visual evaluation</title>
<style>body{max-width:1030px;margin:3% auto;padding:0 15px;color:#152b40;font:16px/1.5 system-ui}svg,img{width:100%;height:auto}select,button{padding:7px;font:inherit}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:16px}article{background:#f6f8fa;padding:10px}small{display:block}summary{cursor:pointer}</style>
<h1>Choosing a RingFIR adapter</h1>
<p>Start with <b>1,200 steps at 0.7</b>. It tied 1.0 on the overall score and scored slightly higher on prompt match. For jhumkas, compare 2,400 steps at 1.0. Inspect each seed before deciding.</p>
CHART
<h2>Compare the same prompt and seed</h2>
<label>Design <select id="design"></select></label> <label>Seed <select id="seed"><option>44</option><option>123</option><option>789</option></select></label>
<p id="prompt"></p><p>Scores below each sample follow this order — prompt match, pair symmetry, detail and geometry. Click an image for a larger view.</p>
<section></section><dialog><button onclick="this.parentElement.close()">Close</button><img alt="Selected earrings"></dialog>
<h2>Method and limits</h2><p>One AI reviewer scored shuffled, unlabeled thumbnails at 178 × 178 pixels. The viewer uses larger JPEG previews. Ratings range from 1 (poor) through 3 (partial) to 5 (strong). Overall is the unweighted mean. This exploratory comparison covers ten prompts and three seeds under one inference setup. Small differences may reflect subjective scoring or seed selection. Confirm with independent reviewers and fresh prompts before drawing general conclusions.</p>
<script>
const rows=ROWS, titles=TITLES, design=document.querySelector('#design'),seed=document.querySelector('#seed');
titles.forEach((t,i)=>design.add(new Option(t,i+1)));
function show(){
 const grid=document.querySelector('section');grid.replaceChildren();
 for(const [n,p,s,k,v,img] of rows){
 if(n!=design.value||s!=seed.value)continue;
 document.querySelector('#prompt').textContent=p;
 const a=document.createElement('article');a.innerHTML='<b>'+k+' · '+v[4].toFixed(2)+'/5</b><img alt="Earring sample"><small>'+v.slice(0,4).join(' &nbsp; / &nbsp; ')+'</small>';
 const pic=a.querySelector('img');pic.src='data:image/jpeg;base64,'+img;
 pic.onclick=()=>{document.querySelector('dialog img').src=pic.src;document.querySelector('dialog').showModal()};grid.append(a);
 }}
design.onchange=seed.onchange=show;show()
</script>"""
(out/'compare.html').write_text(html.replace('CHART',chart).replace('TITLES',json.dumps(titles)).replace('ROWS',json.dumps(items)))
