# Late sun over the harbor: my own sky with two layers of clouds. Saves an HDR copy for the light and a picture for the game
import numpy as np
from PIL import Image
from scipy import ndimage as nd
SUN=np.array([-.62,.50,-.60]);SUN/=np.linalg.norm(SUN)
W,H=2048,768; LO,HI=-8.,90.  # degrees up, rows from top (90) to bottom (-8)
az=(np.arange(W)+.5)/W*2*np.pi-np.pi; el=np.radians(HI-(np.arange(H)+.5)/H*(HI-LO)); A,E=np.meshgrid(az,el); d=np.stack([np.sin(A)*np.cos(E),np.sin(E),-np.cos(A)*np.cos(E)],-1); mu=(d*SUN).sum(-1); y=np.clip(d[...,1],0,1)
v=lambda *a:np.array(a,np.float32); mix=lambda a,b,t:a*(1-t[...,None])+b*t[...,None]; sm=lambda a,lo,hi:(lambda t:t*t*(3-2*t))(np.clip((a-lo)/(hi-lo),0,1))
near=sm(mu,-.35,1.); zen=v(.115,.235,.50); hor=mix(np.broadcast_to(v(.42,.50,.62),d.shape),v(1.25,.80,.44),near**1.6); g=np.exp(-y*4.2); base=mix(np.broadcast_to(zen,d.shape),hor,g); base+= (np.exp((mu-1)*9)*.42)[...,None]*v(1.,.62,.30)+(np.exp((mu-1)*70)*1.3)[...,None]*v(1.,.75,.45)
r=np.random.default_rng(5); N=1024; nz=lambda s:(lambda a:(a-a.mean())/a.std())(nd.gaussian_filter(r.standard_normal((N,N)),s,mode='wrap')); fb=sum(nz(80/2**k)*.56**k for k in range(7)); fb/=fb.std(); f2=sum(nz((22/2**k,90/2**k))*.6**k for k in range(6)); f2/=f2.std()
S=lambda a,x,z:nd.map_coordinates(a,[(z*N)%N,(x*N)%N],order=1,mode='wrap')
up=np.maximum(d[...,1],.0)+.055; px,pz=d[...,0]/up,d[...,2]/up; fade=sm(d[...,1],.0,.10)
def cloud(tex,sc,ox,cover,soft,step,base,thick,lit,shade):
    global sky
    q=S(tex,px*sc+ox,pz*sc); de=sm(q,cover,cover+soft); s2=SUN[[0,2]]/np.linalg.norm(SUN[[0,2]]); occ=sum(np.maximum(S(tex,px*sc+ox+s2[0]*step*k,pz*sc+s2[1]*step*k)-cover,0) for k in(1,2,3,5))/4; li=np.exp(-occ*1.5); rim=np.clip(1-de,0,1)*de*4; a=(de*thick*fade)[...,None]
    c=mix(np.broadcast_to(shade,d.shape)*(.75+.5*near)[...,None],np.broadcast_to(lit,d.shape)*(1+1.1*near**4)[...,None],np.clip(li*.95+rim*.25*near,0,1)); hz=np.exp(-y*9)*.55; c=mix(c,hor,hz); return c,a
sky=base
c,a=cloud(f2,.09,.37,.35,2.1,.004,None,.42,v(1.35,1.12,.92),v(.62,.60,.68)); sky=sky*(1-a)+c*a
c,a=cloud(fb,.15,.30,.30,1.0,.012,None,.94,v(1.75,1.22,.80),v(.30,.32,.42)); sky=sky*(1-a)+c*a
below=sm(-d[...,1],0,.02); sky=mix(sky,hor*.75,below); disc=sm(mu,np.cos(np.radians(1.15)),np.cos(np.radians(.75))); game=sky+disc[...,None]*v(30,22,12)*.6
sky.astype('<f4').tofile('sky.f32'); np.array([W,H,LO,HI],np.int32).tofile('sky.dim')
aces=lambda x:np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1)
# the game keeps it as sqrt(color/4) so bright parts survive
e=np.sqrt(np.clip(game/4,0,1)); Image.fromarray((e*255+.5).astype(np.uint8)).save('out/sky.webp',quality=88,method=6)
Image.fromarray((aces(sky*.9)**(1/2.2)*255).astype(np.uint8)).save('sky_look.png'); print('mean radiance',(sky*np.maximum(d[...,1:2],0)*np.cos(E)[...,None]).sum((0,1))/(np.maximum(d[...,1:2],0)*np.cos(E)[...,None]).sum())
