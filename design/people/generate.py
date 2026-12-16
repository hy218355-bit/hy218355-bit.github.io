"""部員100人の絵を、Codexの画像生成へ1人ずつ頼む。1人につき、表情（3学年×3表情）と全身（3学年）の2枚。

使い方: python3 design/people/generate.py <元の絵を置くフォルダ> [番号...]
できている番号は飛ばすので、途中から続けられる。描き直すときは、その番号のフォルダを消す。
同時に頼む人数は WORKERS（ふつう6）、Codexの週の利用枠がここまで来たら止める割合は LIMIT（ふつう50）。
"""
import json,subprocess,sys,glob,re,os,time,hashlib
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
ROOT=Path(__file__).resolve().parents[2];SRC=Path(__file__).parent/'originals'
C='/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex'
MANIFEST=json.loads((SRC/'manifest.json').read_text())
cast={c['base']:c for c in MANIFEST['cast']}
def portrait(b):
    # 見本にする原画の1人ぶん
    c=cast[b];sheet=MANIFEST['sheets'][c['sheet']];p=Image.open(SRC/sheet['file']).convert('RGB')
    w,h=p.width/sheet['cols'],p.height/sheet['rows'];x,y=c['cell']%sheet['cols'],c['cell']//sheet['cols']
    return p.crop((int(x*w),int(y*h),int(x*w+w),int(y*h+h))).resize((800,800),Image.LANCZOS)
LIMIT=float(os.environ.get('LIMIT','50'));stop=[None]
def pick(a,*k): return a[int(hashlib.sha1('|'.join(map(str,k)).encode()).hexdigest(),16)%len(a)]
KIND={}
for k,v in dict(bob='2 3 13 14 23 31 41 48 50 56 61 67 72 75',mid='7 16 33 36 42 53 57 63',long='1 17 26 28 29 32 38 44 62 70 74',wavy='20 21 46 58 65 68 77',low='5 22 27 30 37 40 49 60 64',high='6 18 55 59 71',braid='8 10 34 45 51 66 73 76',twin='15 25 47',bun='43 52 78',pixie='39 54 69',
 crop='0 11 79 83 86 90 94',curly='19 81',bowl='24 82 92',messy='4 9 12 35 80 84 85 87 88 89 91 93 95 96 97 98 99').items():
    for b in v.split():KIND[int(b)]=k
assert sorted(KIND)==list(range(100))
HAIR=dict(
 bob=[('grown to just touch the shoulders','long and straight, well past the shoulders'),('a little longer, the fringe swept to one side','a neat grown-up bob with one side tucked behind the ear, no straight fringe'),('shoulder length, tied into a short low ponytail','longer, a smooth half-up style'),('grown to the shoulders with a lighter fringe','tied into a neat ponytail, loose strands at the temples')],
 mid=[('longer, past the shoulders','long, in a smooth half-up style'),('tied into a low ponytail','a neat high ponytail'),('longer, loosely gathered over one shoulder','long with the fringe grown out and parted'),('the same length, tidied, fringe swept to one side','cut into a neat grown-up short bob')],
 long=[('tied into a low ponytail','long and loose again, fringe grown out, parted and tucked behind one ear'),('half-up','a neat high ponytail'),('long, in one loose side braid','long and loose with a soft natural wave'),('fringe longer and swept to one side','cut to a neat grown-up shoulder length')],
 wavy=[('longer waves, one side tucked behind the ear','long waves in a half-up style'),('tied into a small low ponytail with wavy ends','longer waves, parted, tidy and grown-up'),('waves tidied, fringe swept to one side','a neat low ponytail with soft wavy strands')],
 low=[('tied a little higher, tidier','worn down, long and straight, parted'),('longer ponytail worn over one shoulder','a neat high ponytail with a clear forehead'),('in a loose low braid','a tidy low bun with soft strands at the temples')],
 high=[('a lower, longer ponytail','worn down, long, fringe swept to one side'),('a tidier high ponytail, longer fringe','a smooth half-up style, long hair at the back'),('a ponytail with a clear forehead','a neat braid from a low ponytail')],
 braid=[('a looser braid, fringe a little longer','worn down with soft waves from the braid'),('tied into a low ponytail instead of the braid','a smooth half-up style, long hair at the back'),('a braid with a tidier parting','a neat high ponytail, long')],
 twin=[('two loose low braids','a single neat ponytail'),('a single low ponytail','worn down, long, tidy fringe')],
 bun=[('a lower, tidier bun','worn down, long, parted'),('a high ponytail','a neat low bun with soft strands at the temples')],
 pixie=[('a soft short bob that covers the ears','a chin-length bob, one side tucked behind the ear'),('slightly longer short hair, soft around the ears','a neat short bob with a side-swept fringe')],
 crop=[('a little longer, short natural fringe','neat short hair, the front lightly raised'),('the same crop, tidier, slightly longer on top','short tidy hair with a side parting')],
 curly=[('curls a little longer on top, tidier at the sides','neatly trimmed curls with the forehead partly visible')],
 bowl=[('fringe thinner and a little longer','side-swept fringe, neat short layers'),('layers added, less round','centre-parted, neat and grown-up')],
 messy=[('a little longer, tidier fringe','parted so the forehead is partly visible, neat'),('cut shorter and tidier','slightly longer again, fringe swept to one side'),('fringe a little longer, soft','neat short layers, the front lightly raised')])
P1=['hands lightly together in front, a little shy','arms straight at the sides, slightly tense shoulders, a little nervous','one hand lightly holding the other forearm, shy','hands behind the back, curious look','fingers of one hand lightly touching the hem of the new blazer, a little awkward']
P2={'female':['hands loosely behind the back, relaxed','a small friendly wave with one hand at chest height','one hand lightly on the other wrist in front, relaxed','arms relaxed at the sides, weight on one leg'],
    'male':['one hand in the trouser pocket, relaxed','a small friendly wave with one hand at chest height','arms relaxed at the sides, weight on one leg','hands loosely behind the back, relaxed']}
P3=['arms relaxed at the sides, straight confident posture','one small encouraging fist held at chest height, straight posture','hands folded calmly in front, straight dignified posture','one hand resting lightly on the hip, reliable and open','arms loosely crossed, calm and reliable']
# 原画どおりだと男の子に見える女の子は、1年生の髪だけ少し女の子らしくする
FIRST={39:'a soft short girl\'s cut like the reference but a little longer and rounder, smooth side locks reaching below the ears, a small plain hair clip',54:'a soft short girl\'s cut like the reference but a little longer, rounded at the nape, side locks tucked behind the ears with a small plain hair clip'}
def prompt(b):
    c=cast[b];g=c['style'];girl=g=='female'
    neck='small plain navy ribbon' if girl else 'navy necktie'
    wear='knee-length navy pleated skirt, navy knee socks, dark brown loafers' if girl else 'navy trousers, dark brown loafers'
    look=('Good-looking in the same natural way as the reference.' if c['standout'] else 'An ordinary, individually lovable everyday student, not a glamorous idol; do not beautify.')
    h2,h3=pick(HAIR[KIND[b]],b,'hair')
    if KIND[b]=='pixie':look+=' She is clearly a girl with a short haircut: softer jaw, gentle rounded eyes, fine brows and slim neck; she must never look like a boy.'
    who=f'a Japanese high-school {"girl" if girl else "boy"}'
    return f'''Make two images with the built-in image_gen tool, one call each, then copy them into the current directory as ./faces.png and ./body.png. Nothing else: no code, no other files, no extra attempts. The attached portrait shows the character, {who}; use it as the edit reference for both images.

=== IMAGE 1: faces.png ===
Original character expression sheet for a Japanese high-school wind ensemble game. Keep exactly this person's identity (face shape, eye shape and spacing, brows, nose, mouth shape, skin tone, hair colour and hair type, glasses if and only if the reference has them) and exactly the same art style (fine ink line, smooth soft painterly colour, plain warm ivory background, navy school blazer, white shirt, {neck}).
Square canvas, perfectly regular grid of 3 columns by 3 rows, nine equal square cells, no borders, no gutters, no text, no numbers. Every cell: the same person, frontal head and upper chest, same head size and same position in the cell, the whole hair inside the cell.
Columns are the school years, left to right, one person growing up. The growth must be visible at a glance and still natural:
 left = first year, age 15: as in the reference, hair {FIRST.get(b,'exactly as in the reference')}, soft childish round cheeks, short chin;
 middle = second year, age 16: hair {h2}; cheeks a little slimmer, calmer;
 right = third year, age 18: hair {h3}; noticeably more grown-up: longer and better defined face, slimmer cheeks, firmer brows, confident and reliable look.
Same hair colour and hair type in all years. The build stays similar: a sturdy person stays sturdy, a slim person stays slim; small eyes stay small. Immediately recognisable as one person in all nine cells. No makeup. {look}
Rows are the expressions:
 top row = everyday face: friendly and alive, looking at the viewer, eyes naturally open with clear catchlights, brows relaxed, lips closed with the corners very slightly up. Never blank, sleepy, bored or stern;
 middle row = truly happy after winning a gold prize: a warm natural smile that reaches the eyes, brows relaxed and slightly raised, cheeks gently lifted, eyes still visible and sparkling, mouth slightly open showing a small natural row of upper teeth. Never a wide grin, never sharp mouth corners, never a dark red mouth, never stern brows;
 bottom row = frustrated and holding back tears after a disappointing result: inner ends of the brows gently raised and drawn together, eyes a little moist and lowered, lips lightly pressed together. Restrained and natural, no exaggerated frown, no streaming tears.
Anatomically natural mouths in the same thin ink line as the reference.

=== IMAGE 2: body.png ===
Full-body sheet of the very same person, using the attached portrait and IMAGE 1 as references: the face and hairstyle of each school year match the corresponding column of IMAGE 1. Same art style.
Landscape 3:2 canvas, plain warm ivory background, no text, no numbers, no borders, only a tiny soft contact shadow at the shoes. Three full-body standing figures in three equal columns, each centred in its column with clear empty space between them, completely visible from the top of the hair to the soles of the shoes, all feet on the same line near the bottom.
 left = first year, age 15: slightly large new uniform; pose: {pick(P1,b,1)};
 middle = second year, age 16: a little taller; pose: {pick(P2[g],b,2)};
 right = third year, age 18: a little taller again; pose: {pick(P3,b,3)}.
Everyday friendly expressions as in the top row of IMAGE 1. Realistic teenage proportions, about 6.5 to 7 heads tall, natural build that matches the face, anatomically correct hands. Plain modest school uniform: navy blazer, white shirt, {neck}, {wear}. Wholesome everyday student. No instrument, no bag, no props.
'''
def used():
    for f in sorted(glob.glob(os.path.expanduser('~/.codex/sessions/*/*/*/rollout-*.jsonl')),key=os.path.getmtime)[::-1][:6]:
        m=re.findall(r'"used_percent":([0-9.]+)',open(f,errors='ignore').read())
        if m:return float(m[-1])
    return None
def ok(p,ratio):
    try:
        i=Image.open(p);i.load();return min(i.size)>=700 and abs(i.width/i.height-ratio)<.12
    except Exception:return False
def one(b):
    d=OUT/f'{b:03d}';d.mkdir(exist_ok=True)
    for attempt in range(2):
        if ok(d/'faces.png',1) and ok(d/'body.png',1.5):return f'{b:03d} ok'
        if stop[0]:return f'{b:03d} stopped'
        u=used()
        if u is not None and u>=LIMIT:stop[0]=f'used {u}';return f'{b:03d} stopped {stop[0]}'
        portrait(b).save(d/'ref.png')
        t=time.time()
        with open(d/'log.jsonl','w') as o,open(d/'err.txt','w') as e:
            try:subprocess.run([C,'exec','--json','--skip-git-repo-check','-C',str(d),'-s','workspace-write','-c','model_reasoning_effort="low"','-i','ref.png','-'],input=prompt(b),text=True,stdout=o,stderr=e,cwd=d,timeout=900)
            except subprocess.TimeoutExpired:pass
        print(f'{b:03d} {time.time()-t:.0f}s used={used()} faces={ok(d/"faces.png",1)} body={ok(d/"body.png",1.5)}',flush=True)
    return f'{b:03d} '+('ok' if ok(d/'faces.png',1) and ok(d/'body.png',1.5) else 'FAILED')
if __name__=='__main__':
    OUT=Path(sys.argv[1]).resolve();OUT.mkdir(parents=True,exist_ok=True)
    todo=[int(x) for x in sys.argv[2:]] or list(range(100))
    with ThreadPoolExecutor(int(os.environ.get('WORKERS','6'))) as ex:r=list(ex.map(one,todo))
    print('\n'.join(x for x in r if not x.endswith('ok')) or 'all ok',len(r),used())
