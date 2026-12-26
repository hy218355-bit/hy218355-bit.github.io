# 写真のホルンを、質感をそのままに切り抜く。塗り替え・輪郭の強調・つやの足し込みはしない。色合いと明るさだけを、夕方の部屋へ寄せる
import sys;sys.path.append('/Users/yh/Library/Python/3.9/lib/python/site-packages')
import numpy as np
from PIL import Image
from scipy import ndimage as nd
O='/private/tmp/claude-501/s/653392796811/scratchpad/horn';ANG=float(sys.argv[1])
I=np.asarray(Image.open(O+'/horn-full.png')).astype(np.float32)/255;H,W=I.shape[:2]
A=np.asarray(Image.open(O+'/mask.png').convert('L')).astype(np.float32)/255
R,G,B=I[...,0],I[...,1],I[...,2];yy,xx=np.mgrid[0:H,0:W].astype(np.float32);x,y=xx/2,yy/2
lum=.3*R+.59*G+.11*B
bell=((x<745)&(y<250))|((x<625)&(y<520))|(x<545)
def guided(g,p,r,e):
    m=lambda v:nd.uniform_filter(v,2*r+1);mg,mp=m(g),m(p);k=(m(g*p)-mg*mp)/(m(g*g)-mg*mg+e);b=mp-k*mg;return m(k)*g+m(b)
a=np.clip(guided(.55*R+.05*G-.3*B+.3,A,9,2e-4),0,1);a=np.clip((a-.32)/.5,0,1)*(nd.maximum_filter(A,9)>.25)
warm=nd.gaussian_filter((R-G)/(I.max(2)+.05),1.6)
hole=np.clip((.17-warm)/.09,0,1)*(1-np.clip((lum-.62)/.15,0,1));hole=np.where(bell|(x>1335),0,hole);a=a*(1-nd.grey_opening(hole,size=(9,9)))
ab=np.clip((nd.gaussian_filter(A,2.4)-.45)/.3,0,1);w=nd.gaussian_filter(bell.astype(np.float32),12);a=a*(1-w)+ab*w
rr=np.hypot(x-800,y-561);a=a*np.clip((rr-19.5)/2.5,0,1)
dk=np.clip((.13-lum)/.05,0,1)*np.clip((.22-warm)/.08,0,1)*(x>610)*(x<1330);a=a*(1-.85*dk)
a=nd.gaussian_filter(a,.9)
core=nd.minimum_filter(a,5)>.93;ix=nd.distance_transform_edt(~core,return_distances=False,return_indices=True);F=np.where(core[...,None],I,I[ix[0],ix[1]])
q=np.array([(270,220),(345,212),(440,265),(482,335),(497,430),(440,510)],float)/6+[740,350];M=np.c_[2*q,np.ones(6)];cx,cy,k=np.linalg.lstsq(M,(q**2).sum(1),rcond=None)[0];rad=(k+cx*cx+cy*cy)**.5
band=np.clip((2.4-np.abs(np.hypot(x-cx,y-cy)-rad))*1.6,0,1)*(x>784)*(y<420);F=np.where((band>0)[...,None]&(a<.9)[...,None],I,F);a=np.maximum(a,band)
# ベル：撮った人の映りこみと下敷きの緑を消す。ベルは回転体なので、つやは縁から奥へ筋になって伸びる。その向きにだけ均す
c=np.array([378,238.]);d=np.array([.357,.934]);e=np.array([.934,-.357])
def at(t,p):return c[0]+t*d[0]+p*e[0],c[1]+t*d[1]+p*e[1]
ts=np.arange(6,300,6.);ps=np.arange(-420,420,1.);L,Rr=[],[]
for t in ts:
    X,Y=at(t,ps);v=nd.map_coordinates(ab,[Y*2,X*2],order=1)>.5;j=np.where(v[:421])[0];L.append(ps[j[0]] if len(j) else np.nan)
    r=420
    while r<len(ps)-1 and v[r]:r+=1
    Rr.append(ps[r])
L,Rr=np.array(L),np.array(Rr);ok=ts<285;pl=np.polyfit(ts[ok],L[ok],5);pr=np.polyfit(ts[ok],Rr[ok],5);T=335.
def ext(t):
    tc=np.clip(t,0,285);sl=np.polyval(np.polyder(pl),285);sr=np.polyval(np.polyder(pr),285);o=np.clip(t-285,0,None);return np.polyval(pl,tc)+sl*o,np.polyval(pr,tc)+sr*o
NS,NT=500,420;sg,tg=np.meshgrid((np.arange(NS)+.5)/NS,(np.arange(NT)+.5)/NT,indexing='ij')
rim=lambda s:-60*np.sqrt(np.clip(1-(2*s-1)**2,0,1))
t=rim(sg)+tg*(T-rim(sg));l,r=ext(t);X,Y=at(t,l+(.012+.976*sg)*(r-l));g3=np.stack([nd.map_coordinates(F[...,i],[Y*2,X*2],order=1,mode='nearest') for i in range(3)],-1)
gl=g3@np.array([.3,.59,.11]);st=nd.gaussian_filter(gl,(1.6,120),mode='nearest')*.62+nd.gaussian_filter(gl,(4,46),mode='nearest')*.38;mm=nd.gaussian_filter(st,(60,1),mode='nearest');st=mm+(st-mm)*1.5
tp=(x-c[0])*d[0]+(y-c[1])*d[1];pp=(x-c[0])*e[0]+(y-c[1])*e[1];l,r=ext(tp);s=np.clip((pp-l)/np.maximum(r-l,1),0,1);u=(tp-rim(s))/(T-rim(s))
BL=nd.map_coordinates(st,[s*NS-.5,np.clip(u,0,1)*NT-.5],order=1,mode='nearest').astype(np.float32)
bw=np.clip((.98-u)/.3,0,1)*np.clip((u+.1)/.05,0,1)*np.clip((u-.012)/.03,0,1)*bell;bw=nd.gaussian_filter(bw.astype(np.float32),3)
fl=F@np.array([.3,.59,.11],np.float32);nl=fl*(1-bw)+(BL+np.clip(.7*(fl-nd.gaussian_filter(fl,1.6)),-.016,.016))*bw
nl=nl*(1+.16*bw)
# 色：写真の色みの違いは残し、全体だけ真鍮へ寄せる。ベルと下敷きの緑はならす
def lab(z):
    z=np.where(z>.04045,((z+.055)/1.055)**2.4,z/12.92)@np.array([[.4124,.2126,.0193],[.3576,.7152,.1192],[.1805,.0722,.9505]],np.float32)/np.array([.9505,1,1.089],np.float32)
    f=np.cbrt(np.clip(z,1e-6,None));return np.stack([116*f[...,1]-16,500*(f[...,0]-f[...,1]),200*(f[...,1]-f[...,2])],-1)
def rgb(q):
    fy=(q[...,0]+16)/116;f=np.stack([fy+q[...,1]/500,fy,fy-q[...,2]/200],-1);z=np.where(f>.2069,f**3,(f-16/116)/7.787)*np.array([.9505,1,1.089])
    z=np.clip(z@np.array([[3.2406,-.9689,.0557],[-1.5372,1.8758,-.2040],[-.4986,.0415,1.0570]]),0,None);return np.where(z>.0031308,1.055*z**(1/2.4)-.055,12.92*z)
Q=lab(F);on=(a>.8);tube=on&(bw<.1)
Ln=lab(np.repeat(np.clip(nl,0,1)[...,None],3,2))[...,0]
ma,mb=np.median(Q[...,1][tube]),np.median(Q[...,2][tube]);print('写真の管の色 a,b',ma,mb,'L',np.percentile(Ln[on],[5,25,50,75,95]))
# 明るさごとの真鍮の色み（暗い所は赤茶、中間は濃い金、いちばん明るい所は淡い金）
ka=np.interp(Ln,[0,20,45,70,90,100],[10,19,22,16,6,2]);kb=np.interp(Ln,[0,20,45,70,90,100],[8,25,43,46,30,13])
va=np.clip(nd.gaussian_filter(Q[...,1],1)-ma,-9,9)*.55*(1-bw);vb=np.clip(nd.gaussian_filter(Q[...,2],1)-mb,-9,9)*.55*(1-bw)
Q2=np.stack([np.interp(Ln,[0,15,50,80,100],[0,9,43,76,97]),ka+va,kb+vb],-1);C=np.clip(rgb(Q2),0,1).astype(np.float32)
im=Image.fromarray((np.dstack([C*a[...,None],a])*255).round().clip(0,255).astype('uint8'))
r=im.rotate(ANG,Image.BICUBIC,expand=True);bb=r.getchannel(3).point(lambda v:255 if v>40 else 0).getbbox();r=r.crop(bb);r.save(O+'/horn-lit3.png');print(r.size)
z=np.asarray(r).astype(np.float32)/255;v=z[...,:3]+np.array([.26,.19,.14],np.float32)*(1-z[...,3:]);Image.fromarray((v*255).clip(0,255).astype('uint8')).resize((r.width//2,r.height//2),Image.LANCZOS).save(O+'/horn-lit3-view.png')
