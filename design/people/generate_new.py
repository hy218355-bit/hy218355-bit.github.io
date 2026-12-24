"""個性のある49人（characters.py）の絵を、Codexの画像生成へ1人ずつ頼む。頼み方の仕組みは generate.py と同じ。

使い方: python3 design/people/generate_new.py <元の絵を置くフォルダ> [番号...]
"""
import sys,os
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
sys.path.insert(0,str(Path(__file__).parent))
import generate as G
from characters import CHARACTERS
IMG=Path(__file__).resolve().parents[2]/'tsukurikata/img/people'
def style_ref(n):
    # 画風だけの見本。今の部員3人の1年の顔を横に並べる
    w=Image.new('RGB',(264*3,264),'white')
    for i,b in enumerate(CHARACTERS[n]['ref']):w.paste(Image.open(IMG/f'f{b:03d}-1.webp').convert('RGB').crop((0,0,264,264)),(264*i,0))
    return w.resize((264*6,264*2),Image.LANCZOS)
def prompt(n):
    c=CHARACTERS[n];girl=c['style']=='female';who=c['who'] or f'a Japanese high-school {"girl" if girl else "boy"}'
    neck='small plain navy ribbon' if girl else 'navy necktie'
    wear='knee-length navy pleated skirt, navy knee socks, dark brown loafers' if girl else 'navy trousers, dark brown loafers'
    h2,h3=c['hair'].split('|');p1,p2,p3=c['pose'].split('|')
    return f'''Make two images with the built-in image_gen tool, one call each, then copy them into the current directory as ./faces.png and ./body.png. Nothing else: no code, no other files, no extra attempts. The attached image shows three existing characters of the same game. Use it ONLY as the reference for the art style (fine ink line, smooth soft painterly colour, warm skin, large clear lively eyes, gentle attractive faces, plain warm ivory background). Do NOT copy any of these three people: design one completely new original character.

THE NEW CHARACTER: {who}, instantly recognisable and very charming. Personality: {c['mood']}.
Look in the first year: {c['look']}.
Trademark kept in all three years, clearly visible: {c['keep']}.
Cuteness comes first: soft, appealing, lovable face with natural teenage charm, as attractive as the most attractive of the three reference faces. Individuality comes from the hair silhouette, the trademark, the expression and the gesture, never from odd or harsh facial features. Fully original, not resembling any existing anime, manga or game character. No makeup.{'' if not c['who'] else ' Draw the skin tone, hair texture and features naturally and respectfully, true to a real teenager of that background and just as attractive as everyone else: no caricature, no costume, no national symbols. Keep the same skin tone in all pictures.'}

=== IMAGE 1: faces.png ===
Expression sheet. Square canvas, perfectly regular grid of 3 columns by 3 rows, nine equal square cells, no borders, no gutters, no text, no numbers. Every cell: the same person, frontal head and upper chest, same head size and same position in the cell, the whole hair and trademark inside the cell with a little empty space above the head. No hands, no props held up, nothing in front of the face or chest. Navy school blazer, white shirt, {neck}.
Columns are the school years, left to right, one person growing up, visible at a glance and still natural:
 left = first year, age 15: hair as described above, soft childish round cheeks;
 middle = second year, age 16: hair {h2}; a little calmer;
 right = third year, age 18: hair {h3}; clearly more grown-up, confident.
Same hair colour in all years. Immediately recognisable as one person in all nine cells.
Rows are the expressions:
 top row = everyday face that shows the personality, friendly and alive, looking at the viewer, clear catchlights, lips closed or barely open;
 middle row = truly happy after winning a gold prize: a warm natural smile that reaches the eyes, eyes still visible and sparkling, mouth slightly open with a small natural row of upper teeth. Never a wide grin, never sharp mouth corners, never a dark red mouth;
 bottom row = frustrated and holding back tears after a disappointing result: inner ends of the brows gently raised, eyes a little moist and lowered, lips lightly pressed together. Restrained and natural, no streaming tears.
Anatomically natural mouths in the same thin ink line as the reference.

=== IMAGE 2: body.png ===
Full-body sheet of the very same person, using IMAGE 1 as the reference: the face and hairstyle of each school year match the corresponding column. Same art style.
Landscape 3:2 canvas, plain warm ivory background, no text, no numbers, no borders, only a tiny soft contact shadow at the shoes. Three full-body standing figures in three equal columns, each centred in its column with clear empty space between them, completely visible from the top of the hair (and any raised hand) to the soles of the shoes, everything inside its own column, no arm stretched far out to the side, all feet on the same line near the bottom.
 left = first year, age 15: slightly large new uniform; pose: {p1};
 middle = second year, age 16: a little taller; pose: {p2};
 right = third year, age 18: a little taller again; pose: {p3}.
Expressive, charming gestures and expressions that show the personality. Realistic teenage proportions, about 6.5 to 7 heads tall, natural build, anatomically correct hands. Plain modest school uniform: navy blazer, white shirt, {neck}, {wear}, plus the trademark. Wholesome everyday student. No musical instrument, no bag; no props except those named above.
'''
G.prompt=prompt;G.portrait=style_ref
if __name__=='__main__':
    G.OUT=Path(sys.argv[1]).resolve();G.OUT.mkdir(parents=True,exist_ok=True)
    todo=[int(x) for x in sys.argv[2:]] or sorted(CHARACTERS)
    with ThreadPoolExecutor(int(os.environ.get('WORKERS','6'))) as ex:r=list(ex.map(G.one,todo))
    print('\n'.join(r),G.used())
