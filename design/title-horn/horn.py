# 写真のホルンを切り抜き、下敷きの色を抜き、回して、夕方の真鍮の色へ合わせる
import sys;sys.path.append('/Users/yh/Library/Python/3.9/lib/python/site-packages')
import numpy as np
from PIL import Image
from scipy import ndimage as nd
O='/private/tmp/claude-501/s/653392796811/scratchpad/horn'
im=Image.open(O+'/horn-full.png');W,H=1560,1110
I=np.asarray(im.resize((W,H),Image.LANCZOS)).astype(np.float64)/255
A=np.asarray(Image.open(O+'/mask.png').convert('L').resize((W,H),Image.LANCZOS)).astype(np.float64)/255
R,G,B=I[...,0],I[...,1],I[...,2]
yy,xx=np.mgrid[0:H,0:W]
bell=((xx<745)&(yy<250))|((xx<625)&(yy<520))|(xx<545)               # ベルは下敷きの緑が映っているので、色では抜かない
def guided(g,p,r,e):
    m=lambda x:nd.uniform_filter(x,2*r+1);mg,mp=m(g),m(p);a=(m(g*p)-mg*mp)/(m(g*g)-mg*mg+e);b=mp-a*mg;return m(a)*g+m(b)
g=.55*R+.05*G-.3*B+.3
a=np.clip(guided(g,A,5,2e-4),0,1);a=np.clip((a-.32)/.5,0,1)*(nd.maximum_filter(A,5)>.25)
# 管のすき間に残った緑と影：銅の色（R>G）がない所を抜く
warm=nd.gaussian_filter((R-G)/(I.max(2)+.05),1.0);lum=.3*R+.59*G+.11*B
hole=np.clip((.17-warm)/.09,0,1)*(1-np.clip((lum-.62)/.15,0,1));hole=np.where(bell|(xx>1335),0,hole)
a=a*(1-nd.grey_opening(hole,size=(5,5)))
ab=np.clip((nd.gaussian_filter(A,1.2)-.45)/.3,0,1);w=nd.gaussian_filter(bell.astype(float),8);a=a*(1-w)+ab*w
rr=np.hypot(xx-800,yy-561);a=np.where(rr<24,a*np.clip((warm-.2)/.1,0,1),a)   # プルリングの内側
dk=np.clip((.13-lum)/.05,0,1)*np.clip((.22-warm)/.08,0,1)*(xx>610)*(xx<1330);a=a*(1-.85*dk)
a=nd.gaussian_filter(a,.6)
core=nd.minimum_filter(a,3)>.93;idx=nd.distance_transform_edt(~core,return_distances=False,return_indices=True)
F=np.where(core[...,None],I,I[idx[0],idx[1]])
# 左上の細い引き輪：写真の輪の上の6点から楕円を合わせて、その帯だけ写真から戻す
q=np.array([(270,220),(345,212),(440,265),(482,335),(497,430),(440,510)],float)/6+[740,350];M=np.c_[2*q,np.ones(6)];cx,cy,k=np.linalg.lstsq(M,(q**2).sum(1),rcond=None)[0];rad=(k+cx*cx+cy*cy)**.5
band=np.clip(2.6-np.abs(np.hypot(xx-cx,yy-cy)-rad),0,1)*(xx>784)*(yy<420);F=np.where((band>0)[...,None]&(a<.9)[...,None],I*[1.05,1,.9],F);a=np.maximum(a,band)
# 色の見本：同じ部屋の光で描かせたホルン（whole）の、ベルと管それぞれの明るさ順の平均色
wh=np.asarray(Image.open(O+'/gen/whole/whole.png').convert('RGB')).astype(np.float64)/255;pt=np.asarray(Image.open(O+'/gen/plate/plate.png').convert('RGB')).astype(np.float64)/255
W3=np.array([.3,.59,.11]);dm=nd.gaussian_filter(np.abs(wh-pt).sum(2),1.5)>.3
def lutof(x0,y0,x1,y1):
    p=wh[y0:y1,x0:x1][dm[y0:y1,x0:x1]];l=(p*W3).sum(1);k=(p[:,0]-p[:,2]>.1)|(l<.2);p,l=p[k],l[k];q=np.array_split(p[np.argsort(l)],64)
    return nd.gaussian_filter1d(np.array([c.mean(0) for c in q]),2,axis=0,mode='nearest')
LB,LT=lutof(1000,380,1180,600),lutof(1230,430,1460,690)
def smooth(x,r,e):
    m=lambda v:nd.uniform_filter(v,2*r+1);mu=m(x);va=m(x*x)-mu*mu;k=va/(va+e);return m(k)*x+m((1-k)*mu)
raw=(F*W3).sum(2);wb=nd.gaussian_filter(((xx<560)|((xx<745)&(yy<250))).astype(float),14)
fl=smooth(raw,2,.0012)*(1-wb)+smooth(smooth(raw,5,.005),3,.002)*wb     # 絵の筆づかいに寄せて、ベルのよごれと写真のざらつきをならす
def tone(L,on,g):
    v=np.sort(fl[on]);v=v[::max(1,len(v)//2000)];t=np.interp(fl,v,np.linspace(0,1,len(v)))**g*63
    return np.dstack([np.interp(t,np.arange(64),L[:,k]) for k in range(3)])
CB=tone(LB,(a>.8)&(wb>.6),1.0);CT=tone(LT,(a>.8)&(wb<.4),1.12);C=CB*wb[...,None]+CT*(1-wb[...,None])
det=fl-nd.gaussian_filter(fl,7);C=C*(1+(.75*(1-wb)+.7*wb)[...,None]*det[...,None])
hi=np.clip((fl-np.percentile(fl[a>.8],95.5))/.16,0,1)[...,None];C=np.clip(C*(1-.42*hi)+np.array([1,.88,.6])*.42*hi,0,1)
im=Image.fromarray((np.dstack([C*a[...,None],a])*255).round().clip(0,255).astype('uint8'))   # 縁がにじまないよう、先に透明度を掛けておく
r=im.resize((W*2,H*2),Image.LANCZOS).rotate(float(sys.argv[1]),Image.BICUBIC,expand=True);bb=r.getchannel(3).point(lambda v:255 if v>40 else 0).getbbox();r=r.crop(bb);r.save(O+'/horn-lit.png');print(r.size)
z=np.asarray(r).astype(float)/255;v=z[...,:3]+(np.array([.22,.17,.14])*(1-z[...,3:]));Image.fromarray((v*255).clip(0,255).astype('uint8')).resize((r.width//2,r.height//2),Image.LANCZOS).save(O+'/horn-lit-view.png')
