# The picture of Gas Stop. Uses everything in mkmap.py and adds pumps, a diner, a car wash, a garage and the desert around it
import numpy as np, mkmap as K
from mkmap import *
Z=np.pi/2
SURF.update(sand=('sand',0xffffff),pad=('conc',0xcbbfae),check=('check',0xffffff),brick=('brick',0xffffff),cream=('plaster',0xf6e3c2),teal=('metal',0x2a8078),teal2=('corr',0x4f978c),curb=('conc',0xe6d9c2),sign=('metal',0xefe2c6),counter=('metal',0xa93a26),liftp=('metal',0xc98a22),camper=('metal',0xeadfc6),camperb=('metal',0xb3aa9a),fence=('corr',0xa6957c),canopy=('metal',0xf1e8d6),roof=('asph',0xb5a894))
def B(p):
    M=(p['x'],p['z'],p['yaw'],p['y']); return M,(lambda a,b,l,t=0xffffff,s='',**k:box(a,b,l,t,s,M,**k)),(lambda a,b,r,l,t=0xffffff,n=12,c=3,**k:cyl(a,b,r,l,t,n,c,M,**k))
# letters bent from glass tube, lit from inside
GL={'D':[[(0,0),(0,1),(.45,1),(.7,.75),(.7,.25),(.45,0),(0,0)]],'I':[[(.0,0),(.0,1)]],'N':[[(0,0),(0,1),(.65,0),(.65,1)]],'E':[[(.6,1),(0,1),(0,0),(.6,0)],[(0,.5),(.5,.5)]],'R':[[(0,0),(0,1),(.45,1),(.65,.82),(.65,.65),(.45,.48),(0,.48)],[(.35,.48),(.68,0)]],'A':[[(0,0),(.36,1),(.72,0)],[(.13,.36),(.59,.36)]],'T':[[(0,1),(.7,1)],[(.35,1),(.35,0)]],'O':[[(.2,0),(0,.25),(0,.75),(.2,1),(.5,1),(.7,.75),(.7,.25),(.5,0),(.2,0)]],'P':[[(0,0),(0,1),(.45,1),(.65,.82),(.65,.65),(.45,.48),(0,.48)]]}
WD=dict(I=.0,E=.6,N=.65,R=.68,A=.72,T=.7,D=.7,O=.7,P=.65)
def neon(t,o,u,h,c,g=2.2,w=.055,gap=.34,out=(0,0,0)):
    o,u=np.array(o,float),np.array(u,float); L=sum(WD[k] for k in t)+gap*(len(t)-1); s=-L/2
    for k in t:
        for st in GL[k]:
            for a,b in zip(st[:-1],st[1:]): 
                p,q=[o+u*(s+a_[0])*h+np.array([0,a_[1]*h,0]) for a_ in(a,b)]; e=(q-p)/np.linalg.norm(q-p)*w*.4; tube(p-e,q+e,w,c,g)
        s+=WD[k]+gap
def tube(p,q,w,c,g):
    ax=q-p; L=np.linalg.norm(ax);ax/=L; s=np.cross(ax,[0,1.,0] if abs(ax[1])<.9 else [1.,0,0]);s/=np.linalg.norm(s);v=np.cross(s,ax); c4=[s*a*w/2+v*b*w/2 for a,b in((1,-1),(1,1),(-1,1),(-1,-1))]
    for i in range(4): face(p+c4[i],q-p,c4[(i+1)%4]-c4[i],'plain',c,g=g,d=.5)
def pump(p):
    M,b,c=B(p); b((-.36,0,-.26),(.36,.12,.26),'metal',0x55524c,'B'); b((-.33,.12,-.22),(.33,1.25,.22),'metal',0xc23a22); b((-.33,1.25,-.24),(.33,1.72,.24),'metal',0xefe2c6)
    for z,s in((.221,'N'),(-.226,'S')): b((-.26,.22,z),(.26,.98,z+.005),'metal',0xefe2c6,s,d=.5)
    for z,s in((.241,'N'),(-.246,'S')): b((-.25,1.32,z),(.25,1.64,z+.005),'plain',0x10181c,s,d=.5); b((-.2,1.50,z+(.003 if z>0 else -.003)),(.02,1.59,z+(.008 if z>0 else .002)),'plain',(.95,.80,.45),s,d=.5,g=1.2)
    b((-.24,1.72,-.1),(.24,1.98,.1),'plain',(1.,.86,.62),'B',g=2.0,d=.5)
    for z in(.27,-.27): b((-.42,.9,z-.05),(-.33,1.18,z+.05),'dark',0xffffff,d=.4)
    for s in(1,-1): # the hose hangs in a loop
        q=[(-.37,1.5,s*.12),(-.47,1.15,s*.2),(-.50,.55,s*.27),(-.46,.38,s*.31),(-.41,.55,s*.31),(-.38,.95,s*.27)]
        for a,e in zip(q[:-1],q[1:]): c(a,e,.02,'dark',0xffffff,6,0,d=.3)
def brush(p):
    M,b,c=B(p); t=[0x58a6d0,0xe2664a][p['c']]; c((0,0,0),(0,2.95,0),.05,'metal',0x9a978f,8,0)
    r=np.random.default_rng(int(abs(p['x']*7)+3)); n=26; th=np.linspace(0,2*np.pi,n+1)
    for k in range(9): # ragged layers of felt
        y0=.10+k*.27;y1=y0+.27; R=.40+.045*np.sin(k*2.1); ra=np.where(np.arange(n+1)%2==0,1.,.86)*R; ra[-1]=ra[0]; g=np.stack([np.stack([np.cos(th)*ra*1.06,0*th+y0,np.sin(th)*ra*1.06],1),np.stack([np.cos(th)*ra*.96,0*th+y1,np.sin(th)*ra*.96],1)],1); nn=np.stack([np.stack([np.cos(th),0*th+.15,np.sin(th)],1)]*2,1); nn/=np.linalg.norm(nn,axis=2,keepdims=True); f=np.cross(g[1,0]-g[0,0],g[0,1]-g[0,0])@nn[0,0]<0; g,nn=(g[::-1],nn[::-1]) if f else (g,nn); patch(tf(M,g),rt(M,nn),g[...,[0,1]]/.45,'bag',tuple(hx(t)*(.8+.25*r.random())),d=.6)
    c((0,2.5,0),(0,2.62,0),.36,'metal',0x77746d,14,3)
def stool(p): M,b,c=B(p); c((0,0,0),(0,.05,0),.2,'metal',0xb8b4aa,14,2);c((0,.05,0),(0,.62,0),.035,'metal',0xd8d4ca,8,0);c((0,.62,0),(0,.72,0),.18,'metal',0xb8b4aa,16,0);c((0,.66,0),(0,.74,0),.185,'plain',0xa8301f,16,2)
def bench(p):
    M,b,c=B(p); b((-.56,0,-.27),(.56,.36,.27),'metal',0x6d6a62,'B'); b((-.56,.36,-.2),(.56,.46,.29),'plain',0xa8301f); b((-.56,.36,-.27),(.56,1.15,-.15),'plain',0xa8301f)
    for x in np.arange(-.42,.43,.28): b((x-.012,.5,-.15),(x+.012,1.1,-.143),'plain',0x5a160d,d=.4)
    b((-.57,1.13,-.28),(.57,1.17,-.14),'metal',0xc8c4ba,d=.5)
def table(p): M,b,c=B(p); b((-.56,.7,-.36),(.56,.76,.36),'plain',0xe8dcc0);b((-.565,.705,-.365),(.565,.75,.365),'metal',0xb8b4aa,'TB',d=.5);b((-.05,.03,-.05),(.05,.7,.05),'metal',0x9a978f);b((-.25,0,-.2),(.25,.03,.2),'metal',0x77746d);c((.12,.76,0),(.12,.9,0),.035,'plain',0xb03020,8,2,d=.4);c((.2,.76,.05),(.2,.88,.05),.03,'plain',0xd8a020,8,2,d=.4);b((-.1,.76,-.08),(.04,.80,.06),'plain',0xe8e4da,d=.4)
def fridge(p):
    M,b,c=B(p); b((-.5,0,-.42),(.5,1.95,.4),'metal',0xd6d2c8,'B')
    for x0,x1 in((-.48,-.01),(.01,.48)): b((x0,.12,.4),(x1,1.9,.425),'metal',0xe2ded4,'N',d=.7)
    for x in(-.06,.04): b((x,.8,.425),(x+.03,1.4,.46),'metal',0x8a867c,d=.4)
def stove(p):
    M,b,c=B(p); b((-.75,0,-.38),(.75,.93,.36),'metal',0xb8b4aa,'B'); b((-.76,.93,-.39),(.76,.96,.38),'metal',0x3a3833); b((-.75,.96,-.39),(.75,1.03,-.35),'metal',0xc8c4ba); b((-.65,.2,.36),(.0,.72,.38),'metal',0x4c4a45,'N');b((-.65,.75,.38),(.0,.78,.42),'metal',0xc8c4ba,d=.4)
    for i in range(4):
        x=-.52+i*.35; 
        for z in(-.15,.15): c((x,.96,z),(x,.975,z),.11,'dark',0xffffff,12,2,d=.4)
        c((x,.86,.36),(x,.86,.4),.025,'dark',0xffffff,8,2,d=.4)
    c((.18,.975,.15),(.18,1.14,.15),.13,'metal',0x9a978f,14,2); b((-.8,2.2,-.42),(.8,2.45,.5),'metal',0xb0aca2); b((-.25,2.45,-.42),(.25,3.4,-.05),'metal',0xb0aca2,'TB')
def tires(p):
    M,b,c=B(p); r=np.random.default_rng(int(abs(p['x']*17+p['z']*5)))
    for i in range(p['n']): dx,dz=r.normal(0,.02,2); y=i*.22; c((dx,y+.01,dz),(dx,y+.21,dz),.355,'dark',0xffffff,18,0);c((dx,y+.02,dz),(dx,y+.205,dz),.2,'dark',0x8a8a8a,14,0,inside=True); ring(M,(dx,y+.21,dz),.2,.355); 
def ring(M,o,r0,r1,l='dark',t=0xffffff):
    th=np.linspace(0,2*np.pi,19); g=np.stack([np.stack([o[0]+np.cos(th)*r,0*th+o[1],o[2]+np.sin(th)*r],1) for r in(r0,r1)],1); nn=np.broadcast_to([0,1.,0],g.shape); f=np.cross(g[1,0]-g[0,0],g[0,1]-g[0,0])[1]<0; g=g[::-1] if f else g; patch(tf(M,g),nn,g[...,[0,2]]/1.5,l,t,d=.6)
def tank(p):
    M,b,c=B(p); h=p['l']/2; t=0x7d3b2c if p.get('c') else 0x5c6b62; c((-h+.12,.97,0),(h-.12,.97,0),.85,'metal',t,20,0)
    for s in(-1,1): c((s*(h-.12),.97,0),(s*h,.97,0),.85,'metal',t,20,2 if s>0 else 2,r1=.62)
    for x in(-h*.55,h*.55): c((x-.04,.97,0),(x+.04,.97,0),.87,'metal',0x3a3833,20,0,d=.6); b((x-.12,0,-.7),(x+.12,.42,.7),'conc',0xb8ae9e,'B')
    c((0,1.8,0),(0,2.6,0),.08,'metal',0x8a4a2c,8,0); c((0,1.8,0),(0,1.86,0),.25,'metal',0x55524c,12,2); decal(6,(-.9,.75,.80),(1.8,0,0),(0,.42,.03),M)
def picnic(p):
    M,b,c=B(p)
    for i in range(4): b((-.9,.7,-.4+i*.2),(.9,.75,-.4+i*.2+.185),'wood',0xc8a878)
    for z in(-.82,-.68,.54,.68): b((-.9,.4,z),(.9,.45,z+.13),'wood',0xc8a878,d=.7)
    for x in(-.62,.62):
        for s in(1,-1): bar((x,0,s*.62),(x,.7,s*.2),.07,'wood',0xa88858,M=M,d=.5)
        b((x-.03,.33,-.78),(x+.03,.4,.78),'wood',0xa88858,d=.5)
def ice(p):
    M,b,c=B(p); b((-.75,.08,-.4),(.75,1.2,.4),'metal',0xe8e6e0,'B'); b((-.7,.0,-.35),(.7,.08,.35),'dark',0xffffff,'TB',d=.4)
    for x in(-.37,.37): b((x-.33,.2,.4),(x+.33,.75,.42),'metal',0xc8ccd0,'N',d=.6)
    decal(7,(-.66,.80,.402),(1.32,0,0),(0,.33,0),M)
def phone(p):
    M,b,c=B(p); gl=0x3d5a60
    for x in(-.42,.36):
        for z in(-.42,.36): b((x,0,z),(x+.06,2.25,z+.06),'metal',0x2d5670,'TB',d=.5)
    b((-.44,2.05,-.44),(.44,2.3,.44),'metal',0x2d5670); b((-.38,.0,-.38),(.38,.04,.38),'metal',0x77746d)
    b((-.36,.5,-.41),(.36,2.05,-.39),'plain',gl,d=.6); b((-.41,.5,-.36),(-.39,2.05,.36),'plain',gl,d=.6); b((.39,.5,-.36),(.41,2.05,.36),'plain',gl,d=.6); b((-.2,1.0,-.38),(.2,1.6,-.2),'dark',0xffffff,d=.6); b((-.14,1.05,-.2),(-.06,1.5,-.13),'dark',0xffffff,d=.4)
    for s in((-.4,2.09,.441,.8,0),(.4,2.09,-.441,-.8,0)): decal(8,s[:3],(s[3],0,0),(0,.19,0),M)
def tanker(p):
    M,b,c=B(p); st=0xd8d4ca; n=26; th=np.linspace(0,2*np.pi,n+1); pr=np.stack([np.sin(th)*1.18,2.18-np.cos(th)*1.22],1); x0,x1=-4.2,1.55
    g=np.stack([np.stack([0*th+x,pr[:,1],pr[:,0]],1) for x in(x0,x1)],1); nn=np.stack([np.stack([0*th,-np.cos(th),np.sin(th)],1)]*2,1); f=np.cross(g[1,0]-g[0,0],g[0,1]-g[0,0])@nn[0,0]<0; g,nn=(g[::-1],nn[::-1]) if f else (g,nn); patch(tf(M,g),rt(M,nn),np.stack([np.repeat(th[:,None]*1.2,2,1),g[...,0]],-1)/2.2,'metal',st)
    for x,s in((x0,-1),(x1,1)): c((x,2.18,0),(x+s*.12,2.18,0),1.19,'metal',st,n,2,r1=.95)
    for x in(-4.0,-2.6,-1.2,.2,1.4): c((x-.04,2.18,0),(x+.04,2.18,0),1.225,'metal',0x9a978f,n,0,d=.5)
    b((-4.1,3.36,-.5),(1.4,3.42,.5),'grate',0xffffff); 
    for x in(-3.2,-.4): c((x,3.42,0),(x,3.5,0),.3,'metal',0x77746d,12,2)
    b((-4.2,.62,-.95),(3.6,1.0,.95),'metal',0x33312e,d=.6); decal(0,(-3.6,1.95,1.225),(3.6,0,0),(0,.9,0),M); decal(0,(1.0,1.95,-1.225),(-3.6,0,0),(0,.9,0),M)
    b((-1.85,.16,-.93),(1.7,.64,.93),'metal',0x45423c,'T')
    for z in(.931,-.936): b((-1.7,.22,z),(-.15,.58,z+.005),'metal',0x5c5850,d=.5);b((0,.22,z),(1.55,.58,z+.005),'metal',0x5c5850,d=.5)
    b((-4.15,.3,-.6),(-1.9,.64,.6),'metal',0x33312e,'T',d=.6); b((1.7,.2,-.9),(3.6,.62,.9),'metal',0x2c2a27,'T',d=.6)
    cab=0x1f6f68; b((1.8,.62,-1.12),(3.75,1.5,1.12),'metal',cab); face(tf(M,(3.75,1.5,1.12)),rt(M,(0,0,-2.24)),rt(M,(-.27,.86,0)),'plain',0x18222b); face(tf(M,(1.8,2.36,1.12)),rt(M,(1.68,0,0)),rt(M,(0,0,-2.24)),'metal',cab); face(tf(M,(1.8,1.5,-1.12)),rt(M,(0,0,2.24)),rt(M,(0,.86,0)),'metal',cab)
    for z,s in((1.12,1),(-1.12,-1)):
        q=np.array([[(1.8,1.5,z),(1.8,2.36,z)],[(3.75,1.5,z),(3.48,2.36,z)]],float); q=q if s>0 else q[::-1]; patch(tf(M,q),np.broadcast_to(rt(M,(0,0,s)),q.shape),q[...,:2]/2,'metal',cab); b((2.25,1.55,min(z,z+s*.012)),(3.2,2.2,max(z,z+s*.012)),'plain',0x18222b,d=.5); b((1.8,1.1,min(z,z+s*.012)),(3.75,1.25,max(z,z+s*.012)),'plain',0xefe2c6,d=.5)
    b((3.75,.7,-.75),(3.79,1.3,.75),'dark',0xffffff,'W');b((3.75,.42,-1.17),(3.93,.66,1.17),'metal',0xc8c4ba,d=.6)
    for z in(-.98,.76): b((3.77,.85,z),(3.81,1.08,z+.22),'plain',0xfff4d8,'W',d=.4)
    for x in(-3.5,-2.45,2.8):
        for z in(-1,1): c((x,.48,z*.72),(x,.48,z*1.12),.48,'dark',0xffffff,16,3);c((x,.48,z*1.12),(x,.48,z*1.13),.24,'metal',0x9a978f,10,3,d=.5)
def roofsign(p):
    y=p['y']; 
    for x in(-2.1,2.1): bar((x,y,-.6),(x,y+1.1,-.1),.07,'metal',0x55524c)
    for z,s in((.17,1),(-.17,-1)):
        decal(0,(-s*2.15,y+.2,z),(s*4.3,0,0),(0,1.02,0))
        for a,b_ in(((-2.3,.1),(2.3,.1)),((2.3,.1),(2.3,1.32)),((2.3,1.32),(-2.3,1.32)),((-2.3,1.32),(-2.3,.1))): tube(np.array([a[0],y+a[1],z+s*.03]),np.array([b_[0],y+b_[1],z+s*.03]),.05,(1.,.38,.12),2.6)
def dinersign(p):
    x,y,z=p['x'],p['y'],p['z']; bx=lambda *a,**k:box(*a,**k)
    neon('DINER',(x+.33-.4,y+1.03,z),(0,0,-1),.78,(1.,.24,.10),2.6,.075); neon('DINER',(-9.78-.06,y+1.03,z),(0,0,1),.78,(1.,.24,.10),2.6,.075)
    for q in(-3.45,2.65): tube(np.array([x-.02+.1,y+.92,q]),np.array([x-.02+.1,y+1.92,q]),.05,(.15,.9,.8),2.2)
    for h in(.92,1.94): tube(np.array([x+.08,y+h,-3.45]),np.array([x+.08,y+h,2.65]),.05,(.15,.9,.8),2.2)
    for q in(-3.2,2.4): bar((-9.6,y,q),(-9.6,y+.9,q),.1,'metal',0x55524c)
    decal(5,(-9.38,3.13-.72,1.9+.9),(0,0,-2.0),(0,.42,0)); decal(15,(-9.38,2.5,-.98+1.6),(0,0,-1.6),(0,.4,0)); decal(9,(-14.48,2.32,-.4),(0,0,-2.0),(0,.5,0))
    box((-13.2,1.0,-4.16),(-12.5,1.045,1.36),'metal',0xd8d4ca)
    # striped awning over the big windows, chrome band all the way round
    for z0,z1 in((-5.9,-1.8),(1.3,5.1)):
        n=round((z1-z0)/.4)
        for i in range(n): a=z0+(z1-z0)*i/n;b=z0+(z1-z0)*(i+1)/n; t=0xd8412a if i%2 else 0xf2e6cc; g=lambda w:face(np.array([-9.35,2.95,b]) if w else np.array([-9.35,2.93,a]),np.array([0,0,a-b]) if w else np.array([0,0,b-a]),np.array([.85,-.45,0]) if 0 else np.array([.85,-.42,0]),'bag',t,d=.7); quad2((-9.36,2.98,a),(-9.36,2.98,b),(-8.5,2.55,b),(-8.5,2.55,a),'bag',t)
    for a,b in(((-9.36,.55,-6.6),(-9.33,.72,-1.2)),((-9.36,.55,.8),(-9.33,.72,5.6))): box(a,b,'metal',0x2a8078,'W',d=.6)
def quad2(a,b,c,d,l,t):
    # a sheet you see from both sides
    a,b,c,d=[np.array(q,float) for q in(a,b,c,d)]; n=np.cross(b-a,d-a);n/=np.linalg.norm(n); o=[a,b,d,c] if n[1]>0 else [b,a,c,d]
    if n[1]<0: n=-n
    X=np.array([[o[0],o[2]],[o[1],o[3]]]); uv=np.array([[(0,0),(0,1)],[(1,0),(1,1)]],float); patch(X+n*.012,np.broadcast_to(n,X.shape),uv,l,t,d=.7); patch(X[::-1]-n*.012,np.broadcast_to(-n,X.shape),uv,l,t,d=.7)
def strips(p):
    n=9; z0,z1=p['z0'],p['z1']; r=np.random.default_rng(int(abs(p['x']*5))+2)
    for i in range(n): a=z0+(z1-z0)*(i+.08)/n;b=z0+(z1-z0)*(i+.92)/n; y=p['y']-.55-.25*r.random(); box((p['x']-.01,y,a),(p['x']+.01,p['y'],b),'plain',[0xb0452c,0x2f6f8f][i%2],d=.5)
    box((p['x']-.05,p['y']-.03,z0),(p['x']+.05,p['y']+.05,z1),'metal',0x77746d,d=.5)
def washsign(p):
    x,y,z=p['x'],p['y'],p['z']; decal(1,(-2.1,y+.02,z-.045+.0),(4.2,0,0),(0,.72,0)) if 0 else None
    box((-2.3,3.35,z-.12),(2.3,4.4,z+.02),'metal',0x1f6f68); decal(1,(-2.15,3.42,z+.021),(4.3,0,0),(0,.92,0)); L=[((-2.36,3.3),(2.36,3.3)),((2.36,3.3),(2.36,4.45)),((2.36,4.45),(-2.36,4.45)),((-2.36,4.45),(-2.36,3.3))]
    for a,b in L: tube(np.array([a[0],a[1],z+.03]),np.array([b[0],b[1],z+.03]),.05,(.2,.75,1.),2.2)
    for x in(-1.9,1.9): bar((x,3.3,z-.6),(x,4.2,z-.12),.06,'metal',0x55524c)
    for a in(-6.6,3.2): decal(14,(a+.6,.45,-9.099),(2.0,0,0),(0,.4,0))
    # pipes with nozzles along the walls inside
    for zz in(-13.2,-9.45): cyl((-7.8,2.7,zz),(7.8,2.7,zz),.04,'metal',0x9a978f,7,0,d=.5)
    for xx in(-4.2,.6,4.4):
        for zz in(-13.15,-9.5): cyl((xx,.4,zz),(xx,2.95,zz),.045,'metal',0xc98a22,7,0,d=.5)
        cyl((xx,2.95,-13.15),(xx,2.95,-9.5),.045,'metal',0xc98a22,7,0,d=.5)
def garagesign(p):
    x,y,z=p['x'],p['y'],p['z']; decal(2,(x-.03,3.42,4.9),(0,0,-.0001),(0,.01,0)) if 0 else None
    box((9.2,3.35,-.4),(9.34,4.12,5.0),'metal',0x7d2a1c); decal(2,(9.199,3.38,-.3),(0,0,5.2),(0,.71,0))
    # roller doors, rolled up
    for a,b in((-5.9,-2.4),(-.6,2.9)): cyl((9.72,2.86,a+.05),(9.72,2.86,b-.05),.17,'corr',0xc8c4ba,12,3,d=.6); [box((9.52,0,q-.04),(9.6,3,q+.04),'metal',0x55524c,'B',d=.5) for q in(a+.02,b-.02)]
def arms(p):
    x,y,z=p['x'],p['y'],p['z']
    for px in(11.3,13.6):
        for dz in(-1.25,1.25): bar((px,y+.22,z),(12.45+(px-12.45)*.45,y+.22,z+dz),.12,'metal',0xc98a22,.1); cyl((12.45+(px-12.45)*.45,y+.2,z+dz),(12.45+(px-12.45)*.45,y+.36,z+dz),.09,'dark',0xffffff,8,3,d=.4)
        box((px-.3,0,z-.35),(px+.3,.03,z+.35),'metal',0x77746d,'B',d=.5)
    box((x-.8,y+.29,z-2.1),(x+.8,y+.35,z+2.1),'dark',0xffffff,'T')
    bar((11.3,2.96,z),(13.6,2.96,z),.1,'metal',0xc98a22)
    # tools on the wall and a workbench look on the back wall
    for i,zz in enumerate(np.arange(-3.0,1.4,.42)): box((18.28,1.5,zz),(18.32,1.5+.25+.12*(i%3),zz+.06),'metal',0xb8b4aa,'E',d=.4)
    box((18.29,1.35,-3.3),(18.31,2.3,1.6),'wood',0xc8b08a,'E')
def campbits(p):
    x0,x1,z0,z1=p['x0'],p['x1'],p['z0'],p['z1']
    for z,s in((z0,-1),(z1,1)):
        w=(z-.012,z) if s<0 else (z,z+.012)
        for a,b in(((x0,7.2),(8.4,x1)) if s<0 else ((x0,x1),)): box((a,.95,w[0]),(b,1.15,w[1]),'plain',0xd8662a,d=.5);box((a,.72,w[0]),(b,.85,w[1]),'plain',0x1f6f68,d=.5)
        for x in(7.75 if s>0 else 9.0,11.2 if s>0 else 11.9): cyl((x,.33,z-s*.25),(x,.33,z+s*.03),.33,'dark',0xffffff,16,3);cyl((x,.33,z+s*.03),(x,.33,z+s*.035),.18,'metal',0xb8b4aa,10,3,d=.5)
    bar((x0,.25,11.2),(x0-1.1,.35,11.2),.1,'metal',0x55524c); cyl((x0-1.0,0,11.2),(x0-1.0,.35,11.2),.05,'metal',0x77746d,8,3)
    box((6.55,.35,10.2),(7.05,1.2,12.2),'wood',0xc8a878,'B',d=.7) if 0 else None
    # awning over the door, held by two poles
    n=8
    for i in range(n): a=6.6+i*.5; quad2((a,2.72,10.0),(a+.5,2.72,10.0),(a+.5,2.35,8.75),(a,2.35,8.75),'bag',0x2a8078 if i%2 else 0xf2e6cc)
    for x in(6.65,10.55): bar((x,0,8.8),(x,2.35,8.8),.035,'metal',0xb8b4aa,d=.5)
def billboard(p):
    x,z=p['x'],p['z']; box((x-3.6,2.9,z-.05),(x+3.6,5.6,z+.12),'wood',0xb89a70); face((x+3.45,3.05,z-.06),(-6.9,0,0),(0,2.4,0),'metal',0xf0e2c2); decal(4,(x+3.0,4.2,z-.062),(-6.0,0,0),(0,1.2,0)); decal(3,(x+3.1,3.1,z-.062),(-6.2,0,0),(0,1.05,0))
def outside():
    r=np.random.default_rng(12)
    # the desert floor, with a hole where the map is, and the road going on for ever
    for o,u,v in(((-300,-.03,-14),(600,0,0),(0,0,-286)),((-300,-.03,8.2),(281,0,0),(0,0,-22.2)),((19,-.03,8.2),(281,0,0),(0,0,-22.2)),((-300,-.03,300),(600,0,0),(0,0,-287))): 
        o,u,v=map(np.array,(o,u,v)); n=max(1,int(round(np.linalg.norm(u)/100))); m=max(1,int(round(np.linalg.norm(v)/100)))
        for i in range(n):
            for j in range(m): face(o+u*i/n+v*j/m,u/n,v/m,'sand',d=.1)
    for a,b in((-300,-19),(19,300)):
        for i in range(3): face((a+(b-a)*i/3,-.02,13),((b-a)/3,0,0),(0,0,-4.8),'asph',d=.2)
        for x in np.arange(a+2,b-4,6.): 
            if abs(x)<120: face((x,-.012,10.68),(3,0,0),(0,0,-.16),'plain',0xd8a832,d=.15)
    for x in np.arange(-17,17,6.): face((x,.004,10.68),(2.4,0,0),(0,0,-.16),'plain',0xb89030,d=.6)
    # telephone poles with their wires
    X=np.arange(-150,151,30.)+7
    for x in X:
        cyl((x,-.1,17),(x,8.2,17),.13,'wood',0x8a6a48,8,2,r1=.1,d=.4); bar((x,7.6,16),(x,7.6,18),.12,'wood',0x8a6a48,d=.4)
    for x in X[:-1]:
        for z in(16.1,17.9):
            q=[np.array([x+30*f,7.75-1.1*(1-(2*f-1)**2),z]) for f in np.linspace(0,1,7)]
            for a,b in zip(q[:-1],q[1:]): bar(a,b,.03,'dark',d=.1)
    # a water tower, a wind pump and rocks
    for dx in(-2,2):
        for dz in(-2,2): bar((-34+dx*1.3,0,-30+dz*1.3),(-34+dx*.8,12,-30+dz*.8),.24,'metal',0x7a6a58,d=.3)
    cyl((-34,12,-30),(-34,16.5,-30),3.0,'corr',0xb8a890,20,1,d=.5);cyl((-34,16.5,-30),(-34,18,-30),3.15,'corr',0x9a5a3c,20,0,r1=.2,d=.5);ringb=0
    c=(30,-34)
    for a in range(4): t=a*Z+.78; bar((c[0]+1.6*np.cos(t),0,c[1]+1.6*np.sin(t)),(c[0]+.2*np.cos(t),11,c[1]+.2*np.sin(t)),.11,'metal',0x6a6258,d=.3)
    for a in range(10): t=a*np.pi/5; e=np.array([np.cos(t),np.sin(t),0]); quad2(np.array([c[0],11,c[1]+.6])+e*.5+np.array([-e[1],e[0],0])*.1,np.array([c[0],11,c[1]+.6])+e*.5-np.array([-e[1],e[0],0])*.1,np.array([c[0],11,c[1]+.7])+e*2-np.array([-e[1],e[0],0])*.35,np.array([c[0],11,c[1]+.6])+e*2+np.array([-e[1],e[0],0])*.35,'metal',0xb8b4aa) if abs(np.cross(e,[0,1,0])).max()>.05 else None
    def rock(x,z,R,h,t):
        n=10; th=np.linspace(0,2*np.pi,n+1); L=[]; q=1+.28*r.standard_normal(n+1);q[-1]=q[0]
        for k,(f,g) in enumerate(((0,1.12),(.45,.95),(.86,.72),(1,.35),(1.02,0.01))): j=1+.06*r.standard_normal(n+1);j[-1]=j[0]; L.append(np.stack([x+np.cos(th)*R*g*q*j,0*th+h*f-.1,z+np.sin(th)*R*g*q*j],1))
        X=np.stack(L,1); a=np.gradient(X,axis=0);b=np.gradient(X,axis=1);nn=np.cross(b,a);nn[0]=nn[-1]=(nn[0]+nn[-1])/2;nn/=np.maximum(np.linalg.norm(nn,axis=2,keepdims=True),1e-9); s=np.sign(((X-np.array([x,h*.3,z]))*nn).sum()); X,nn=(X,nn) if s>0 else (X[::-1],-nn[::-1]); patch(X,nn if s>0 else nn,np.stack([X[...,0]+X[...,2],X[...,1]*1.4],-1)/5,'sand',t,d=.35)
    for i in range(46):
        a=r.uniform(0,2*np.pi);R=r.uniform(27,110);x,z=np.cos(a)*R*1.2,np.sin(a)*R
        if 5<z<19: continue
        s=r.uniform(.4,2.2)*(1+R/70); rock(x,z,s,s*r.uniform(.5,.9),0xd8b48a)
    def cactus(x,z,h):
        t=0x4f6a42; cyl((x,0,z),(x,h,z),.24,'bag',t,9,2,d=.4)
        for s,y in((1,.42),(-1,.55)): cyl((x,h*y,z),(x+s*.75,h*y+.1,z),.15,'bag',t,8,0,d=.3);cyl((x+s*.75,h*y,z),(x+s*.75,h*(y+.32),z),.16,'bag',t,8,3,d=.3)
    for x,z,h in((-24,-9,3.6),(-26,3,2.6),(24,-18,3.9),(26,-4,2.8),(-12,-20,3.4),(5,-24,4.2),(14,-19,2.7),(-22,20,3.6),(-3,22,3.1),(12,24,4.),(25,21,3.),(38,-12,4.),(-42,-14,4.2),(-52,22,4.4),(50,26,4.),(30,3,2.4)): cactus(x,z,h)
    # flat topped mountains, one row behind the other
    for row,(D_,hh,t,n) in enumerate(((165,20,0xb0714a,9),(225,34,0xa87a62,8),(280,52,0x9c8478,7))):
        for i in range(n):
            a=i*2*np.pi/n+row*.5+r.uniform(-.12,.12); x,z=np.cos(a)*D_,np.sin(a)*D_
            if abs(z-10)<22 and row<2: continue
            w=r.uniform(24,44)*(1+row*.3); h=hh*r.uniform(.6,1.1); n2=14; th=np.linspace(0,2*np.pi,n2+1); q=1+.22*r.standard_normal(n2+1);q[-1]=q[0]; L=[np.stack([np.clip(x+np.cos(th)*w*g*q,-320,320),0*th+h*f-1,np.clip(z+np.sin(th)*w*g*q,-320,320)],1) for f,g in((0,1.7),(.42,1.1),(.5,1.02),(.97,.86),(1,.8),(1,.01))]; X=np.stack(L,1); a_=np.gradient(X,axis=0);b_=np.gradient(X,axis=1);nn=np.cross(b_,a_);nn[0]=nn[-1]=(nn[0]+nn[-1])/2;nn/=np.maximum(np.linalg.norm(nn,axis=2,keepdims=True),1e-9); s=np.sign(((X-np.array([x,h*.3,z]))*nn).sum()); X,nn=(X,nn) if s>0 else (X[::-1],-nn[::-1]); patch(X,nn,np.stack([X[...,0]+X[...,2],X[...,1]*2.2],-1)/18,'sand',t,d=.03)
PROP.update(pump=pump,brush=brush,stool=stool,bench=bench,table=table,fridge=fridge,stove=stove,tires=tires,tank=tank,picnic=picnic,ice=ice,phone=phone,tanker=tanker,roofsign=roofsign,dinersign=dinersign,strips=strips,washsign=washsign,garagesign=garagesign,arms=arms,campbits=campbits,billboard=billboard)
K.outside=outside; K.PY[:]=[-2,1,2.4,4.4,5.6,7.6]; K.GRID.update(x0=-20,z0=-15,step=1.5,nx=28,nz=21)
if __name__=='__main__': build()
