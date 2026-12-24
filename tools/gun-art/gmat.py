# Seamless close-up surfaces for the guns: color, bumps, shine. All made from noise.
import numpy as np
from PIL import Image
from scipy import ndimage as nd
S=512; rg=np.random.default_rng(5)
def nz(s,ax=None): a=nd.gaussian_filter(rg.standard_normal((S,S)),s,mode='wrap'); a-=a.mean(); return a/a.std()
def scratches(n,l=(20,120),ang=None):
    m=np.zeros((S,S),np.float32)
    for _ in range(n):
        x,y=rg.random(2)*S;a=rg.random()*np.pi if ang is None else ang+rg.normal()*.15;L=rg.uniform(*l);t=np.arange(0,L,.5); xi=(x+np.cos(a)*t+np.sin(t/L*3)*rg.normal()*2).astype(int)%S; yi=(y+np.sin(a)*t).astype(int)%S; m[yi,xi]=np.maximum(m[yi,xi],rg.uniform(.3,1))
    return nd.gaussian_filter(m,.5,mode='wrap')
def save(k,c,h,r,m,bump=1.5):
    gy,gx=np.gradient(np.pad(h,2,mode='wrap')); gy=gy[2:-2,2:-2];gx=gx[2:-2,2:-2]; N=np.stack([-gx*bump,gy*bump,np.ones_like(gx)],-1);N/=np.linalg.norm(N,axis=-1,keepdims=True)
    sv=lambda a,f,q:Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(f,quality=q,method=6); sv(c,f'out/g_{k}.webp',86); sv(np.concatenate([(N*.5+.5)[...,:2],np.clip(r,0,1)[...,None]],-1),f'out/g_{k}_n.webp',86)
col=lambda *c:np.array(c,np.float32)[None,None]
v=nz(40)*.5+nz(12)*.3+nz(3)*.2; s=scratches(260); g=nz(.8)
save('steel',col(.235,.24,.25)*(1+.10*v+.05*g)[...,None]+s[...,None]*.10,g*.06-s*.25,.44+.07*v+.05*g-s*.12,1)
save('bright',col(.50,.50,.51)*(1+.07*v)[...,None]+s[...,None]*.12,g*.03-s*.2,.27+.07*v+s*.12,1)
st=nd.gaussian_filter(rg.random((S,S)),1.1,mode='wrap'); st=(st-st.mean())/st.std(); save('poly',col(.075,.076,.080)*(1+.10*v+.10*st)[...,None]+scratches(60)[...,None]*.05,st*.13,.60+.05*v,0)
save('dark',col(.022,.022,.024)*(1+.1*v)[...,None],st*.2,.75+.05*v,0)
# oiled walnut: long grain, pores and slow colour drift
yy,xx=np.mgrid[0:S,0:S]/S; w=lambda f:np.sin(2*np.pi*(yy*f+.35*np.sin(2*np.pi*xx)*.25+nd.gaussian_filter(rg.standard_normal((S,S)),(18,90),mode='wrap')*60)); gr=.5+.5*w(9); fine=nd.gaussian_filter(rg.standard_normal((S,S)),(.7,16),mode='wrap'); fine/=fine.std(); po=np.clip(nd.gaussian_filter(rg.standard_normal((S,S)),(.6,7),mode='wrap')*9-1.1,0,1); c=col(.30,.135,.055)*(1-gr[...,None])+col(.155,.062,.026)*gr[...,None]; c=c*(1+.12*fine+.10*nz(30))[...,None]*(1-.55*po)[...,None]; save('wood',c,-po*.8+fine*.05,.40+.18*po+.06*v,0,1.2)
save('green',col(.19,.205,.12)*(1+.08*v+.06*g)[...,None]+scratches(80)[...,None]*.08,g*.12+st*.1,.62+.05*v,0)
