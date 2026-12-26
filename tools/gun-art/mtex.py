# World surfaces, all grown from noise: color, bumps and shine, each one seamless. Order matters: it is the layer number.
import numpy as np, sys
from PIL import Image, ImageDraw
from scipy import ndimage as nd
S=1024; OUT=512; rg=np.random.default_rng(11); yy,xx=np.mgrid[0:S,0:S].astype(np.float32)/S
def nz(s,seed=None):
    r=rg.standard_normal((S,S)) if seed is None else np.random.default_rng(seed).standard_normal((S,S)); a=nd.gaussian_filter(r,s,mode='wrap'); a-=a.mean(); return (a/a.std()).astype(np.float32)
def fb(s,n=5,g=.55): return sum(nz(max(.6,s/2**k))*g**k for k in range(n))/np.sqrt(sum(g**(2*k) for k in range(n)))
def warp(a,d,s): return nd.map_coordinates(a,[(yy*S+nz(s)*d),(xx*S+nz(s)*d)],order=1,mode='wrap')
def vor(n,seed):
    r=np.random.default_rng(seed); p=r.random((n,2)); q=np.concatenate([p+[i,j] for i in(-1,0,1) for j in(-1,0,1)])*S; from scipy.spatial import cKDTree; d,i=cKDTree(q).query(np.stack([yy.ravel()*S,xx.ravel()*S],1),k=2); return (d[:,1]-d[:,0]).reshape(S,S).astype(np.float32),(i[:,0]%n).reshape(S,S)
sm=lambda a,lo,hi:np.clip((a-lo)/(hi-lo),0,1)**2*(3-2*np.clip((a-lo)/(hi-lo),0,1))
col=lambda h:np.array([(h>>16&255),(h>>8&255),(h&255)],np.float32)[None,None]/255
lin=lambda c:c
mixc=lambda a,b,t:a*(1-t[...,None])+b*t[...,None]
L=[]
def layer(name,c,h,r,bump=2.):
    c=np.clip(c,0,1);gy,gx=np.gradient(np.pad(h.astype(np.float32),3,mode='wrap')); gy=gy[3:-3,3:-3];gx=gx[3:-3,3:-3]; N=np.stack([-gx*bump,gy*bump,np.ones_like(gx)],-1);N/=np.linalg.norm(N,axis=-1,keepdims=True); f=lambda a:np.asarray(Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).resize((OUT,OUT),Image.LANCZOS)); L.append((name,f(c),f(np.concatenate([(N*.5+.5)[...,:2],np.clip(r,0,1)[...,None]],-1))))
def cracks(n,seed,w=1.6,keep=.5): d,_=vor(n,seed); d=warp(d,9,9); m=1-sm(d,0,w); return m*sm(fb(90,3),1-2*keep,1.4-2*keep)
speck=lambda s,t:sm(nz(s),t,t+.5)
# 0 asph: old quay concrete with oil, patches and cracks
b=fb(140);g=nz(.9);c=col(0x8b857a)*(1+.07*b+.05*g)[...,None]; oil=sm(warp(fb(60,3),20,40),.9,1.8); st=speck(1.5,1.9); cr=cracks(14,3,2.2,.62); c=mixc(c,col(0x5d5a55),oil*.6); c=mixc(c,col(0xa9a294),st*.5); c=mixc(c,col(0x2e2c29),cr*.85)
j=np.minimum(np.abs(xx-.5),np.abs(yy-.5)); jt=1-sm(j,.0016,.004); c=mixc(c,col(0x3a3833),jt*.8); layer('asph',c,g*.10+b*.25-cr*2.2-jt*2.5+st*.3,.86+.05*b-oil*.38)
# 1 conc: lighter poured concrete
b=fb(110);g=nz(1);pit=speck(2,2.1);c=col(0xa39d92)*(1+.06*b+.035*g)[...,None]; dk=sm(fb(70,4),.7,2.); c=mixc(c,col(0x6d675d),dk*.4);c=mixc(c,col(0x57524a),pit*.7);cr=cracks(9,8,1.6,.45);c=mixc(c,col(0x3b3732),cr*.8); layer('conc',c,g*.08+b*.2-pit*.9-cr*1.8,.8+.06*b)
# 2 cwall: concrete cast against boards, rain streaks from the top
bd=(yy*8)%1; ln=1-sm(np.minimum(bd,1-bd)/8,.0008,.003); bi=(yy*8).astype(int); tone=np.random.default_rng(2).random(8)[bi]-.5; gr=nd.gaussian_filter(rg.standard_normal((S,S)),(1,30),mode='wrap'); gr/=gr.std(); b=fb(120); sk=nd.gaussian_filter(rg.standard_normal((S,S)),(130,5),mode='wrap'); sk=sm(sk/sk.std(),.5,2.2); c=col(0x98928a)*(1+.10*tone+.05*b+.03*gr)[...,None]; c=mixc(c,col(0x4f4a42),sk*.55); ho=np.zeros((S,S),np.float32)
for u in(.125,.375,.625,.875):
    for v in(.25,.75): ho=np.maximum(ho,1-sm(np.hypot((xx-u),(yy-v)),.007,.010))
c=mixc(c,col(0x2c2a27),np.maximum(ln*.6,ho*.8)); layer('cwall',c,gr*.10+tone*.8-ln*1.8-ho*3+b*.15,.82+.05*b-sk*.1)
# 3 plaster: painted wall, chipped to grey, grimy
b=fb(130);ch=sm(warp(fb(60,5),14,12),1.25,1.38);ed=np.clip(nd.gaussian_filter(ch,3)*2-ch,0,1); sk=nd.gaussian_filter(rg.standard_normal((S,S)),(110,8),mode='wrap');sk=sm(sk/sk.std(),.6,2.4); c=np.broadcast_to(col(0xd8cfbe),(S,S,3))*(1+.045*b+.02*nz(1.2))[...,None];c=mixc(c,col(0x8a7c66),sk*.45);c=mixc(c,col(0x8f8a82)*(1+.1*nz(2)[...,None]),ch);c=mixc(c,col(0xefe8da),ed*(1-ch)*.5); cr=cracks(7,21,1.3,.4);c=mixc(c,col(0x5b5347),cr*.7); layer('plaster',c,nz(1.6)*.10+fb(20,3)*.15-ch*2.4-cr*1.2,.88-.0*b)
# (rust on 4 and 5 is drawn by the game itself so it never repeats)
# 4 corr: pressed steel, trapezoid waves, grey so it can be painted any color; rust in the feet and scratches
w=(xx*8)%1; tr=np.interp(w,[0,.14,.32,.50,.68,1],[0,0,1,1,0,0]).astype(np.float32); b=fb(120); ru=sm(warp(fb(50,5),10,10),1.95,2.25); dn=nd.gaussian_filter(ru,(26,1.2),mode='wrap'); dn=sm(dn,.04,.4)*.55; ru=ru*0; dn=dn*0; c=np.broadcast_to(np.array([.80,.80,.80],np.float32),(S,S,3))*(1+.05*b+.02*nz(1.3))[...,None]*(1-.10*(1-tr))[...,None]; sc=speck(1.2,2.5)*.6; c=mixc(c,col(0x6e3d1f),dn);c=mixc(c,col(0x59301a)*(1+.25*nz(2)[...,None]),ru);c=mixc(c,col(0xd8d4cc),sc*(1-ru)*.35); layer('corr',c,tr*13+ru*nz(1.5)*.6+nz(40)*.8,.52+.38*np.maximum(ru,dn)+.05*b,1.35)
# 5 metal: flat painted steel, chips at random, rust runs
b=fb(120);ru=sm(warp(fb(40,5),12,9),2.05,2.3);dn=sm(nd.gaussian_filter(ru,(30,1.5),mode='wrap'),.04,.4)*.5;ru=ru*0;dn=dn*0;c=np.broadcast_to(np.array([.80,.80,.80],np.float32),(S,S,3))*(1+.05*b+.02*nz(1.5))[...,None];c=mixc(c,col(0x6e3d1f),dn);c=mixc(c,col(0x4c2a18)*(1+.25*nz(2)[...,None]),ru); layer('metal',c,-ru*1.2+ru*nz(1.4)*.8+nz(30)*.35+nz(1.2)*.05,.46+.42*np.maximum(ru,dn)+.05*b)
# 6 grate: steel walkway plate with raised tread marks
u=xx*10;v=yy*10; a=((u.astype(int)+v.astype(int))%2); fu=u%1-.5;fv=v%1-.5; p=np.where(a==0,(fu+fv)*.707,(fu-fv)*.707);q=np.where(a==0,(fu-fv)*.707,(fu+fv)*.707); tr=1-sm(np.hypot(p/.40,q/.105),.75,1.05); b=fb(90);ru=sm(fb(50,5),.6,2.);c=col(0x6f6e6b)*(1+.08*b+.05*nz(1.2))[...,None];c=mixc(c,col(0x6b4128),ru*.55);c=mixc(c,col(0xa5a29b),tr*.45*(1-ru)); layer('grate',c,tr*2.6+nz(1.2)*.08,.52+.3*ru-.12*tr)
# 7 tile: office floor
n=5;fu=np.minimum((xx*n)%1,1-(xx*n)%1);fv=np.minimum((yy*n)%1,1-(yy*n)%1);gt=1-sm(np.minimum(fu,fv),.010,.022);ti=np.random.default_rng(6).random((n,n))[(yy*n).astype(int),(xx*n).astype(int)]-.5;b=fb(100);dr=sm(fb(45,4),.2,2.);ve=1-sm(np.abs(warp(fb(60,3),20,20)),.0,.12);c=col(0xa8a295)*(1+.08*ti+.03*b)[...,None];c=mixc(c,col(0x8f8778),ve*.35);c=mixc(c,col(0x5b5244),dr*.5);c=mixc(c,col(0x4a443a),gt*.85);layer('tile',c,-gt*2.2+ti*.5+nz(1.5)*.03,.42+.35*dr+.3*gt)
# 8 wood: planks with nails
n=6;pi_=(xx*n).astype(int);fu=(xx*n)%1;gp=1-sm(np.minimum(fu,1-fu),.012,.03);r8=np.random.default_rng(8);tn=r8.random(n)[pi_]-.5;gr=nd.gaussian_filter(rg.standard_normal((S,S)),(60,1.1),mode='wrap');gr/=gr.std();g2=nd.gaussian_filter(rg.standard_normal((S,S)),(90,5),mode='wrap');g2/=g2.std();c=col(0x9c7a52)*(1+.22*tn+.08*gr+.10*g2)[...,None];dr=sm(fb(80,4),.5,2.);c=mixc(c,col(0x5a452e),dr*.5);na=np.zeros((S,S),np.float32)
for i in range(n):
    for v in(.06,.56):
        for d in(-.03,.03): na=np.maximum(na,1-sm(np.hypot(xx-(i+.5)/n-d,yy-v),.0025,.0045))
c=mixc(c,col(0x2a2018),np.maximum(gp*.9,na*.8));layer('wood',c,gr*.22-gp*3.5-na*1.5+tn*1.0,.74+.06*gr)
# 9 deck: ship paint, worn to primer and rust
b=fb(130);w1=sm(warp(fb(70,5),16,12),.55,.75);w2=sm(warp(fb(60,5),12,12),1.25,1.5);c=np.broadcast_to(col(0x4f6157),(S,S,3))*(1+.06*b+.03*nz(1.3))[...,None];c=mixc(c,col(0x7d5a45),w1*.75);c=mixc(c,col(0x5a3522)*(1+.2*nz(2)[...,None]),w2);wl=1-sm(np.abs(yy-.5),.002,.005);c=mixc(c,col(0x3a3f3a),wl*.5);layer('deck',c,-w1*.5-w2*.9+nz(1.6)*.16+wl*1.4,.62+.2*w1+.12*w2)
# 10 bag: rough cloth
wv=np.sin(xx*S*np.pi/3.0)*np.sin(yy*S*np.pi/3.0);b=fb(80);c=col(0xa8926a)*(1+.09*wv+.09*b+.05*nz(1))[...,None];layer('bag',c,wv*.35+nz(14)*1.2,.95+0*b)
# 11 dark: rubber, engine parts, soot
b=fb(80);c=col(0x2a2826)*(1+.18*b+.08*nz(1.2))[...,None];layer('dark',c,nz(1.5)*.2,.78+.05*b)
# 12 glass-like and screens: smooth neutral
b=fb(120);c=np.broadcast_to(np.array([.8,.8,.8],np.float32),(S,S,3))*(1+.03*b)[...,None];layer('plain',c,nz(30)*.1,.5+.03*b)
# 13 sand: packed desert dirt with ripples, pebbles and a few dry cracks
b=fb(150);b2=fb(40,6);rp=np.sin((yy*22+warp(fb(120,3),30,60)*.55)*2*np.pi)*sm(fb(130,3),-.2,1.2);pe=sm(nz(1.7),2.0,2.7);p2=sm(nz(3.6),2.3,2.9);e,ii=vor(70,21);cr=(1-sm(e,.8,2.6))*sm(fb(140,3),.3,1.3);c=col(0xc09a6c)*(1+.10*b+.07*b2+.05*nz(1.1))[...,None];c=mixc(c,col(0xa87a4e),sm(fb(90,4),.2,1.8)*.5);c=mixc(c,col(0x8d7a64)*(1+.3*nz(2)[...,None]),np.maximum(pe*.6,p2*.8));c=mixc(c,col(0x7a5a3a),cr*.55);layer('sand',c,b2*.7+rp*.5+pe*1.0+p2*2.2-cr*1.4+nz(1.2)*.18,.93-.12*p2)
# 14 check: diner floor, black and cream squares, waxed long ago
n=8;ix=(xx*n).astype(int);iy=(yy*n).astype(int);fu=np.minimum((xx*n)%1,1-(xx*n)%1);fv=np.minimum((yy*n)%1,1-(yy*n)%1);gt=1-sm(np.minimum(fu,fv),.008,.02);ti=np.random.default_rng(31).random((n,n))[iy,ix]-.5;b=fb(110);dr=sm(fb(50,5),.3,2.);sc=speck(1.1,2.6)*.5;c=np.where(((ix+iy)%2)[...,None]==0,col(0xd9ccb0),col(0x2b2724))*(1+.10*ti+.05*b)[...,None];c=mixc(c,col(0x6b5a45),dr*.42);c=mixc(c,col(0xb8ab96),sc*.3);c=mixc(c,col(0x3d352b),gt*.8);layer('check',c,-gt*1.8+ti*.4+nz(1.6)*.03,.30+.42*dr+.3*gt)
# 15 brick: painted once, sun-bleached, with worn joints
nr=16;nc=8;row=(yy*nr).astype(int);u=(xx*nc+.5*(row%2))%nc;ci=u.astype(int);fu=np.minimum(u%1,1-u%1)/nc;fv=np.minimum((yy*nr)%1,1-(yy*nr)%1)/nr;jo=1-sm(np.minimum(fu,fv)+nz(3)*.0006,.0035,.0085);ti=np.random.default_rng(41).random((nr,nc))[row,ci]-.5;t2=np.random.default_rng(42).random((nr,nc))[row,ci];b=fb(90);g=nz(1.4);c=mixc(np.broadcast_to(col(0x9c5a40),(S,S,3))*(1+.30*ti)[...,None],col(0x7a4434),sm(t2,.70,.95)*.8);c=c*(1+.07*b+.06*g)[...,None];pt_=sm(warp(fb(70,5),14,12),.05,.55);c=mixc(c,col(0xd8c8a8)*(1+.05*b)[...,None],pt_*.62*(1-jo*.4));c=mixc(c,col(0x8f8372)*(1+.08*g)[...,None],jo*.85);layer('brick',c,-jo*3.2+ti*.9+g*.22+nz(9)*.4,.84+.08*jo)
A=np.concatenate([a for _,a,_ in L]);N=np.concatenate([n for _,_,n in L]); H=13*OUT  # the first 13 are shared by every map, the rest are only for Gas Stop
Image.fromarray(A[:H]).save('out/world.webp',quality=82,method=6);Image.fromarray(N[:H]).save('out/world_n.webp',quality=84,method=6);Image.fromarray(A[H:]).save('out/more.webp',quality=84,method=6);Image.fromarray(N[H:]).save('out/more_n.webp',quality=86,method=6); print([n for n,_,_ in L],A.shape); W=np.concatenate([np.concatenate([L[i][1] if i<len(L) else L[0][1]*0 for i in range(r*5,r*5+5)],1) for r in range(4)]); Image.fromarray(W).resize((1500,1200)).save('world_look.png')
