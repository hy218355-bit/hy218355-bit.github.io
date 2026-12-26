import sys;sys.path.append('/Users/yh/Library/Python/3.9/lib/python/site-packages')
from PIL import Image,ImageOps
O='/private/tmp/claude-501/s/653392796811/scratchpad/horn'
i=ImageOps.exif_transpose(Image.open(O+'/src/horn.jpg')).convert('RGB');print(i.size)
i.save(O+'/horn-full.png');i.resize((1560,round(i.height*1560/i.width)),Image.LANCZOS).save(O+'/ref.png')
r=Image.open('/Users/yh/.codex/generated_images/01a175a5-1e3d-71b0-810a-8797cdde01e1/exec-3a030d8c-b44b-45cf-b690-eabf7e6e8e4e.png');print('room',r.size,r.mode);r.convert('RGB').save(O+'/room.png')
