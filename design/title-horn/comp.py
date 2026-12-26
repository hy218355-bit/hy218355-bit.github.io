# 空のいすの絵に、写真から切り抜いたホルンを置く。座面の影・映りこみ・夕方の光を足す
import sys;sys.path.append('/Users/yh/Library/Python/3.9/lib/python/site-packages')
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
O='/private/tmp/claude-501/s/653392796811/scratchpad/horn';SC=float(sys.argv[1]);TX=int(sys.argv[2]);TY=int(sys.argv[3]);out=sys.argv[4]
Z=2;PW,PH=1672*Z,940*Z
P=np.asarray(Image.open(O+'/gen/plate/plate.png').convert('RGB').resize((PW,PH),Image.LANCZOS)).astype(np.float64)/255
h=Image.open(O+'/horn-lit3.png');h=h.resize((round(h.width*SC*Z/2),round(h.height*SC*Z/2)),Image.LANCZOS)
L=Image.new('RGBA',(PW,PH));x0,y0=TX*Z,TY*Z-h.height;L.paste(h,(x0,y0));L=np.asarray(L).astype(np.float64)/255;C,a=L[...,:3],L[...,3]
hw,hh=h.size;yy,xx=np.mgrid[0:PH,0:PW];u=np.clip((xx-x0)/hw,0,1);v=np.clip((yy-y0)/hh,0,1)
# 座面だけに影を落とす
m=Image.new('L',(PW,PH));k=1672/1200*Z;ImageDraw.Draw(m).polygon([(q*k,r*k) for q,r in [(701,487),(706,475),(724,469),(905,455),(1052,491),(1050,499),(884,540),(866,547),(838,543),(704,496)]],fill=255);seat=nd.gaussian_filter(np.asarray(m)/255.,1.5*Z)
def squash(f,dx,dy):      # 縦をつぶして、座面へ寝かせた影
    yb=TY*Z-.012*hh;Y=yb-(yb-yy-dy*Z*0)/f;X=xx+(yy-yb)*dx
    return nd.map_coordinates(a,[np.where((yy<=yb+dy*Z),yb+(yy-yb-dy*Z)/f,-9),X],order=1,mode='constant')
# 接している所：ベルの下の縁と胴の下。奥から手前へ、窓と反対の左前へ影が伸びる
low=np.where(a.any(0),PH-1-np.argmax(a[::-1]>.5,0),0)           # 各列でいちばん下の高さ
gap=yy-low[None,:];con=np.where(low[None,:]>0,np.exp(-np.clip(gap,0,None)/(11*Z)),0)*(gap>-6*Z)
con=nd.gaussian_filter(con,(1.5*Z,4*Z))
body=nd.gaussian_filter(np.maximum(squash(.16,1.1,16),squash(.24,1.9,30)),6*Z)
s=np.clip(1-(1-.86*np.clip(con*1.25,0,1))*(1-.7*np.clip(body,0,1)),0,.88)*seat
B=P*(1-s[...,None]*np.array([.62,.72,.8]))
flip=np.zeros_like(C);fy=2*(TY*Z-4*Z)-yy;ok=(fy>0)&(fy<PH);flip=C[np.clip(fy,0,PH-1),xx]*ok[...,None];flip=np.dstack([nd.gaussian_filter(flip[...,i],(7*Z,3*Z)) for i in range(3)])
fade=np.clip(1-(yy-TY*Z)/(46*Z),0,1);B=B+flip*seat[...,None]*(.2*fade)[...,None]
# 窓の光は右の奥から。左下は少し落とし、上の縁を明るく
al=np.clip(a,1e-3,1)[...,None];H=C/al;gain=.86+.22*u+.12*(1-v);gain=np.where(v>.9,gain*(1-.35*(v-.9)/.1),gain);H=H*gain[...,None]
rim=np.clip(a-nd.shift(a,(2.2*Z,-1.2*Z),order=1),0,1);H=H+rim[...,None]*np.array([1,.84,.55])*.12
R=B*(1-a[...,None])+np.clip(H,0,1)*a[...,None]
hi=np.clip(H@np.array([.3,.59,.11])-.72,0,1)*a;bl=nd.gaussian_filter(hi,9*Z);R=R+bl[...,None]*np.array([1,.78,.45])*.22
R=np.clip(R,0,1);im=Image.fromarray((R*255).round().astype('uint8')).resize((1600,900),Image.LANCZOS);im.save(out)
c=im.crop((900,250,1560,720));c.resize((1320,940),Image.LANCZOS).save(out.replace('.png','-crop.png'))
