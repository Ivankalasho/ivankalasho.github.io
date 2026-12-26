# Turns the list of pieces into the picture of the map: patches with tiled surfaces, each with its own spot in the light map
import json, os, struct, subprocess, sys, numpy as np
D=json.load(open('pieces.json')); LAY={n:i for i,n in enumerate(['asph','conc','cwall','plaster','corr','metal','grate','tile','wood','deck','bag','dark','plain','sand','check','brick'])}; SC=dict(asph=6,conc=4,cwall=3,plaster=3.2,corr=2.24,metal=2.2,grate=1.2,tile=2.5,wood=1.3,deck=6,bag=.45,dark=1.5,plain=2,sand=5,check=2.4,brick=2)
hx=lambda h:np.array([(h>>16&255)/255,(h>>8&255)/255,(h&255)/255])
P=[]  # patches: grid of points, normals, uv, layer, tint, shine change, glow, density
def patch(p,n=None,uv=None,l='conc',t=0xffffff,g=0,d=1.,sg=0):
    p=np.asarray(p,float); 
    if n is None:
        a=np.gradient(p,axis=0);b=np.gradient(p,axis=1);n=np.cross(a,b);n/=np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-9)
    P.append(dict(p=p,n=np.asarray(n,float),uv=np.asarray(uv,float),l=LAY[l],t=hx(t) if isinstance(t,int) else np.asarray(t,float),g=g,d=d,sg=sg))
def face(o,u,v,l,t=0xffffff,rot=False,d=1.,g=0,off=(0,0),nudge=0):
    # flat rectangle: corner o, edges u and v; outward is u x v
    o,u,v=[np.asarray(a,float) for a in (o,u,v)]; lu,lv=np.linalg.norm(u),np.linalg.norm(v)
    if lu<1e-4 or lv<1e-4: return
    n=np.cross(u,v);n/=np.linalg.norm(n); pt=np.array([[o,o+v],[o+u,o+u+v]]); pt=pt+n*nudge; a=u/lu;b=v/lv; s=SC[l]; q=np.array([[[(x@a),(x@b)] for x in r] for r in pt])/s+np.array(off); q=q[...,::-1] if rot else q; patch(pt,np.broadcast_to(n,pt.shape),q,l,t,g,d)
def box(a,b,l,t=0xffffff,skip='',M=None,rot='',d=1.,g=0):
    # upright box, or turned by M=(x,z,yaw,y) with a,b in its own space. skip/rot: faces by letter
    x0,y0,z0=a;x1,y1,z1=b; X,Y,Z=x1-x0,y1-y0,z1-z0
    F=dict(E=((x1,y0,z1),(0,0,-Z),(0,Y,0)),W=((x0,y0,z0),(0,0,Z),(0,Y,0)),S=((x0,y0,z1),(X,0,0),(0,Y,0)),N=((x1,y0,z0),(-X,0,0),(0,Y,0)),T=((x0,y1,z1),(X,0,0),(0,0,-Z)),B=((x0,y0,z0),(X,0,0),(0,0,Z)))
    for k,(o,u,v) in F.items():
        if k in skip: continue
        if M is not None: o=tf(M,o);u=rt(M,u);v=rt(M,v)
        face(o,u,v,l,t,k in rot,d,g)
def rt(M,v): c,s=np.cos(M[2]),np.sin(M[2]); v=np.asarray(v,float); return np.stack([v[...,0]*c+v[...,2]*s,v[...,1],-v[...,0]*s+v[...,2]*c],-1)
def tf(M,p): return rt(M,p)+np.array([M[0],M[3],M[1]])
def cyl(p0,p1,r,l,t=0xffffff,seg=10,caps=3,M=None,r1=None,d=1.,g=0,a0=0,a1=2*np.pi,inside=False):
    p0,p1=np.asarray(p0,float),np.asarray(p1,float); ax=p1-p0;L=np.linalg.norm(ax);ax/=L;u=np.cross(ax,[0,0,1.] if abs(ax[2])<.9 else [1.,0,0]);u/=np.linalg.norm(u);v=np.cross(ax,u);r1=r if r1 is None else r1
    th=np.linspace(a0,a1,seg+1);R=np.cos(th)[:,None]*u+np.sin(th)[:,None]*v; pt=np.stack([p0+R*r,p1+R*r1],1); n=np.stack([R,R],1); s=SC[l]; uv=np.stack([np.stack([th*r,th*r],1),np.stack([0*th,0*th+L],1)],-1)/s
    flip=np.cross(pt[1,0]-pt[0,0],pt[0,1]-pt[0,0])@n[0,0]<0
    if inside: n=-n;flip=not flip
    if flip: pt,n,uv=pt[::-1],n[::-1],uv[::-1]
    if M is not None: pt=tf(M,pt);n=rt(M,n)
    patch(pt,n,uv,l,t,g,d)
    for k,(c,rr,sg) in enumerate(((p0,r,-1),(p1,r1,1))):
        if caps>>k&1 and rr>1e-3:
            q=np.stack([np.repeat(c[None],seg+1,0),c+R*rr],1); nn=np.broadcast_to(ax*sg,q.shape); w=np.stack([np.stack([0*th,np.cos(th)*rr],1),np.stack([0*th,np.sin(th)*rr],1)],-1)/s
            if np.cross(q[1,1]-q[0,0],q[0,1]-q[0,0])@(ax*sg)>0: q,w=q[::-1],w[::-1]
            if np.cross(q[1,1]-q[0,1],q[0,0]-q[0,1])@(ax*sg)<0: q,w=q[::-1],w[::-1]
            if M is not None: q=tf(M,q);nn=rt(M,nn)
            patch(q,nn,w,l,t,g,d)
def bar(p0,p1,w,l,t=0xffffff,h=None,M=None,d=.7):
    # straight square bar between two points
    p0,p1=np.asarray(p0,float),np.asarray(p1,float);ax=p1-p0;L=np.linalg.norm(ax);ax/=L;up=np.array([0,1.,0]) if abs(ax[1])<.95 else np.array([1.,0,0]);s=np.cross(ax,up);s/=np.linalg.norm(s);u=np.cross(s,ax);h=h or w; c=[s*a*w/2+u*b*h/2 for a,b in ((1,-1),(1,1),(-1,1),(-1,-1))]
    if M is not None: p0,p1=tf(M,p0),tf(M,p1); c=[rt(M,q) for q in c]
    for i in range(4): face(p0+c[(i+1)%4],c[i]-c[(i+1)%4],p1-p0,l,t,True,d) if 0 else face(p0+c[i],p1-p0,c[(i+1)%4]-c[i],l,t,False,d)
    face(p0+c[3],c[0]-c[3],c[2]-c[3],l,t,d=d);face(p1+c[0],c[3]-c[0],c[1]-c[0],l,t,d=d)
COL=[0x9a3b2a,0x2f5d7c,0x3f6b4a,0xb0702c,0x7d7f80,0x24506b]; DEC=[]  # decals: picture index, corner, u, v
def decal(k,o,u,v,M=None):
    if M is not None: o=tf(M,np.asarray(o,float));u=rt(M,u);v=rt(M,v)
    DEC.append((k,np.asarray(o,float),np.asarray(u,float),np.asarray(v,float)))
def container(c):
    L,H,W=D['CONT'];M=(c['x'],c['z'],c['yaw'],c['y']);t=COL[c['c']];dk=tuple(hx(t)*.72);e=.10;op=c.get('open',0)
    # sides, roof, frame
    face(*[tf(M,(-L/2,0,W/2-.03)),rt(M,(L,0,0)),rt(M,(0,H,0))],'corr',t);face(*[tf(M,(L/2,0,-W/2+.03)),rt(M,(-L,0,0)),rt(M,(0,H,0))],'corr',t);face(*[tf(M,(-L/2,H-.02,W/2)),rt(M,(L,0,0)),rt(M,(0,0,-W))],'corr',t,off=(.3,.1))
    for x in(-1,1):
        for z in(-1,1): box((x*(L/2)-(e if x>0 else 0),0,z*(W/2)-(e if z>0 else 0)),(x*(L/2)+(0 if x>0 else e),H,z*(W/2)+(0 if z>0 else e)),'metal',dk,'TB',M,d=.7)
    for z in(-1,1):
        for y in(0,H-.12): box((-L/2+e,y,z*W/2-(e if z>0 else 0)),(L/2-e,y+.12,z*W/2+(0 if z>0 else e)),'metal',dk,'EW',M,d=.7)
    for x in(-1,1):
        for y in(0,H-.12): box((x*L/2-(e if x>0 else 0),y,-W/2+e),(x*L/2+(0 if x>0 else e),y+.12,W/2-e),'metal',dk,'NS',M,d=.7)
        for y in(0,H-.18): # corner blocks
            for z in(-1,1): box((x*(L/2+.012)-(.17 if x>0 else 0),y,z*(W/2+.012)-(.17 if z>0 else 0)),(x*(L/2+.012)+(0 if x>0 else .17),y+.181,z*(W/2+.012)+(0 if z>0 else .17)),'metal',0x55524c,'',M,d=.5)
    if op:
        face(tf(M,(L/2,0,W/2-.10)),rt(M,(-L,0,0)),rt(M,(0,H,0)),'corr',tuple(hx(t)*.8));face(tf(M,(-L/2,0,-W/2+.10)),rt(M,(L,0,0)),rt(M,(0,H,0)),'corr',tuple(hx(t)*.8));face(tf(M,(-L/2,.14,W/2)),rt(M,(L,0,0)),rt(M,(0,0,-W)),'wood',0xb8a890);face(tf(M,(-L/2,H-.12,-W/2)),rt(M,(L,0,0)),rt(M,(0,0,W)),'corr',tuple(hx(t)*.8))
        for x in(-1,1): # doors swung right round
            for z in(-1,1): a=(x*L/2,z*(W/2+.02)); box((min(a[0],a[0]-x*1.15),.12,min(a[1],a[1]+z*.05)),(max(a[0],a[0]-x*1.15),H-.12,max(a[1],a[1]+z*.05)),'metal',t,'',M)
    else:
        face(tf(M,(-L/2+.03,0,-W/2)),rt(M,(0,0,W)),rt(M,(0,H,0)),'corr',t)
        for z0,z1 in((-W/2+e,-.012),(.012,W/2-e)):
            box((L/2-.05,.12,z0),(L/2-.005,H-.12,z1),'metal',t,'W',M)
            for zz in(z0+.24,z1-.24):
                cyl((L/2+.022,.10,zz),(L/2+.022,H-.10,zz),.018,'metal',0xb4b0a8,6,0,M,d=.5)
                for y in(.25,1.0,2.3): box((L/2-.005,y,zz-.05),(L/2+.045,y+.07,zz+.05),'metal',0x8d8a84,'W',M,d=.5)
                box((L/2+.03,1.05,min(zz,zz+.3)),(L/2+.05,1.1,max(zz,zz+.3)),'metal',0xb4b0a8,'',M,d=.5)
    k=c['c']; r=np.random.default_rng(int(abs(c['x']*31+c['z']*17+c['y']*7))); 
    if r.random()<.8: s=1.1; w=3.6; decal(k%6,(-w/2+.4,1.05,W/2-.0),(w,0,0),(0,w/4,0),M)
    if r.random()<.8: w=3.6; decal(k%6,(w/2-.4,1.05,-W/2),(-w,0,0),(0,w/4,0),M)
    decal(6+int(r.integers(4)),(L/2-1.5,2.12,W/2),(1.25,0,0),(0,.31,0),M);decal(6+int(r.integers(4)),(-L/2+1.5,2.12,-W/2),(-1.25,0,0),(0,.31,0),M)
    if not op: decal(6+int(r.integers(4)),(L/2,1.75,-.15),(0,0,-.9),(0,.225,0),M)
SURF=dict(asph=('asph',0xffffff),floor=('conc',0xd0c8bc),tile=('tile',0xffffff),conc=('conc',0xffffff),wet=('conc',0x8c867c),cwall=('cwall',0xffffff),corr=('corr',0x8fa0a4),grate=('grate',0xffffff),metal=('metal',0x5a6468),plaster=('plaster',0xffffff),roof=('asph',0x9c958a),crane=('metal',0xc98a22),deck=('deck',0xffffff),hull=('metal',0x8c8a84),white=('metal',0xe6e2d8),hatch=('metal',0x5b7a66),rail=('metal',0xc9a227),rail2=('metal',0xb8b4aa))
def main():
    for b in D['boxes']:
        if b['m'] in('air','seen'): continue
        a,c=np.array(b['a']),np.array(b['b']); l,t=SURF.get(b['m'],('conc',0xffffff))
        if b.get('k')=='rail':
            ax=0 if b['ax']=='x' else 2; m=(a+c)/2; n=max(1,round((c[ax]-a[ax])/1.6)); y0,y1=a[1],c[1]; q=lambda s,y:np.array([s,y,m[2]]) if ax==0 else np.array([m[0],y,s])
            for i in range(n+1): s=a[ax]+.03+(c[ax]-a[ax]-.06)*i/n; bar(q(s,y0),q(s,y1),.05,l,t,d=.5)
            for y in(y1-.02,y0+.55*(y1-y0)): bar(q(a[ax],y),q(c[ax],y),.045,l,t,d=.5)
            if b['m']=='rail' and y0>.5: bar(q(a[ax],y0+.05),q(c[ax],y0+.05),.012,l,t,.1,d=.5)
            continue
        if b.get('tower'):
            box(a,c,l,t,'B'); n=3 if b['tower']==1 else 1; W=a[0]
            for f in range(n):
                y=a[1]+1.0+f*2.0+(.5 if b['tower']==2 else 0)
                for z in np.arange(a[2]+.6,c[2]-.8,1.25 if b['tower']==1 else .95): box((W-.03,y,z),(W+.01,y+.8,z+.75),'plain',0x1d2c38,'E',d=.6);box((W-.05,y-.05,z-.05),(W,y,z+.8),'metal',0xe6e2d8,'E',d=.4)
                for x in np.arange(a[0]+.6,c[0]-.8,1.25): box((x,y,c[2]-.01),(x+.75,y+.8,c[2]+.03),'plain',0x1d2c38,'N',d=.6)
                box((a[0]-.5,a[1]+2.1+f*2,a[2]-.3),(c[0]+.3,a[1]+2.18+f*2,c[2]+.5),'metal',0xd8d4ca,d=.5) if b['tower']==1 else None
            continue
        if b['m'] in('crane',):
            for y in np.arange(a[1],c[1]-.1,1.5): pass
        if b['m']=='top': box(a,c,'asph',0xb5a894,'NSEWB'); box(a,c,'plaster',0xf6e3c2,'T'); continue  # a flat roof with a painted ceiling
        if b['m']=='corr' and c[1]-a[1]<.3: box(a,c,l,0x7d8a8c); continue
        box(a,c,l,t,rot='TB' if b['m']=='x' else '')
        if b['m']=='hatch':
            for x in np.arange(a[0]+.6,c[0],1.4): box((x,a[1],a[2]-.06),(x+.1,c[1],a[2]),'metal',0x4b6656,'S',d=.4);box((x,a[1],c[2]),(x+.1,c[1],c[2]+.06),'metal',0x4b6656,'N',d=.4)
    for r in D['ramps']:
        up=1 if r['to']>r['from'] else -1; L=abs(r['to']-r['from']);H=r['yb']-r['ya']; l,t=SURF[r['m']]
        def pt(s,y,c): x=r['from']+up*s; return np.array([x,y,c]) if r['ax']=='x' else np.array([c,y,x])
        def bx(s0,s1,y0,y1,c0,c1,l,t,sk='',d=1.): p,q=pt(s0,y0,c0),pt(s1,y1,c1); box(np.minimum(p,q),np.maximum(p,q),l,t,sk,d=d)
        if r['k']=='plank':
            w=.12; n=np.array([0,1.,0]); c0,c1=r['c0'],r['c1']; A=[pt(0,r['ya'],c0),pt(0,r['ya'],c1),pt(L,r['yb'],c1),pt(L,r['yb'],c0)]; Q=lambda a,b,c_,l_,t_:face(a,b-a,c_-a,l_,t_) 
            def quad(a,b,c_,l_,t_,out):
                if np.cross(b-a,c_-a)@np.array(out)<0: b,c_=c_,b
                face(a,b-a,c_-a,l_,t_)
            dn=np.array([0,-w,0]); quad(A[0],A[1],A[3],'grate',0xffffff,(0,1,0)); quad(A[0]+dn,A[1]+dn,A[3]+dn,'metal',0x5a6468,(0,-1,0)); sd=(A[0]-A[1]);quad(A[0]+dn,A[0],A[3]+dn,'metal',0x5a6468,sd);quad(A[1]+dn,A[1],A[2]+dn,'metal',0x5a6468,-sd)
            for s in np.arange(.5,L-.2,.5): y=r['ya']+H*s/L; bx(s,s+.05,y,y+.035,c0+.04,c1-.04,'metal',0x9a978f,'B',.4)
        elif r['k']=='metal':
            n=round(H/.2); 
            for i in range(n): s=L*(i+.5)/n;y=r['ya']+H*(i+1)/n; bx(s-L/n*.62,s+L/n*.55,y-.045,y,r['c0']+.05,r['c1']-.05,'grate',0xffffff,d=.7)
            for c in(r['c0']+.02,r['c1']-.02): bar(pt(0,r['ya']-.05,c),pt(L,r['yb']-.13,c),.05,'metal',0x5a6468,.26,d=.6)
        else:
            n=round(abs(H)/.19)
            for i in range(n): bx(L*i/n,L,r['ya']+H*i/n,r['ya']+H*(i+1)/n,r['c0'],r['c1'],l,t,'B' if r['ya']<0 else '',.8)
    for c in D['conts']: container(c)
    for p in D['props']: PROP[p['k']](p)
    outside()
LAMPS=[]
PY=[-2,1,2.4,4.6,6,8.3]
def frame(p):
    w=.07;o=p['th']/2+.025; M=(0,0,0,0)
    def f(s0,s1,y0,y1): a,b=((s0,y0,p['at']-o),(s1,y1,p['at']+o)) if p['ax']=='x' else ((p['at']-o,y0,s0),(p['at']+o,y1,s1)); box(a,b,'metal',0x6d6a62,d=.5)
    f(p['s']-.01,p['s']+w,p['y0'],p['y1']);f(p['e']-w,p['e']+.01,p['y0'],p['y1']);f(p['s'],p['e'],p['y1']-w,p['y1']+.01)
    if not p['door']: 
        f(p['s'],p['e'],p['y0']-.01,p['y0']+w); 
def lamp(p):
    c=dict(amber=(1.,.62,.28),red=(1.,.12,.06),white=(1.,.93,.8))[p['c']]; x,y,z=p['x'],p['y'],p['z']; box((x-.32,y-.02,z-.09),(x+.32,y+.02,z+.09),'metal',0x55524c,d=.4); box((x-.27,y-.09,z-.06),(x+.27,y-.02,z+.06),'plain',c,'T',g=9,d=.5); LAMPS.append((x,y-.16,z,*[q*p.get('e',5.) for q in c]))
def pipes(p):
    for k,(dy,r,t) in enumerate(((0,.09,0x6b6f6e),(.24,.05,0x8a4a2c),(-.2,.035,0x55524c))): cyl((p['x0'],p['y']+dy*.8,p['z']),(p['x1'],p['y']+dy*.8,p['z']),r,'metal',t,7,0,d=.5)
    for x in np.arange(p['x0']+1,p['x1'],3): box((x,p['y']-.35,p['z']-.12),(x+.06,p['y']+.3,p['z']-.02),'metal',0x4c4a45,d=.4)
def srail(p):
    n=max(2,round(abs(p['e']-p['s'])/1.1)); q=lambda f,h:(lambda s,y:np.array([s,y,p['at']]) if p['ax']=='x' else np.array([p['at'],y,s]))(p['s']+(p['e']-p['s'])*f,p['ya']+(p['yb']-p['ya'])*f+h)
    for i in range(n+1): bar(q(i/n,0),q(i/n,.95),.045,'metal',0xc9a227,d=.5)
    bar(q(0,.95),q(1,.95),.045,'metal',0xc9a227,d=.5);bar(q(0,.5),q(1,.5),.035,'metal',0xc9a227,d=.5)
def truss(p):
    y=p['y'];t=0x6a6f70
    for z in np.linspace(p['z0']+1.7,p['z1']-1.7,5):
        bar((p['x0'],y,z),(p['x1'],y,z),.10,'metal',t);bar((p['x0'],y+.46,z),(p['x1'],y+.46,z),.10,'metal',t); n=12
        for i in range(n): a=p['x0']+(p['x1']-p['x0'])*i/n;b=p['x0']+(p['x1']-p['x0'])*(i+1)/n; bar((a,y+(0 if i%2 else .46),z),(b,y+(.46 if i%2 else 0),z),.05,'metal',t,d=.4)
    for x in(-5.2,3.4):
        for z in(-3,3.6): bar((x,y,z),(x,y-1.0,z),.02,'metal',0x333333,d=.3); cyl((x,y-1.25,z),(x,y-1.0,z),.24,'metal',0x3e4644,10,2,r1=.07); cyl((x,y-1.26,z),(x,y-1.25,z),.17,'plain',(1.,.9,.7),10,1,g=5); LAMPS.append((x,y-1.4,z,3.2,2.7,1.9))
def crate(p):
    s=p['s'];M=(p['x'],p['z'],p['yaw'],p['y']);h=s/2;i=.03;t=[0xffffff,0xd9cbb4,0xb9c0a6][int(abs(p['x']*7+p['z']*3))%3]; box((-h+i,.0,-h+i),(h-i,s-i,h-i),'wood',t,'B',M);w=.09*s/1.1+.02
    for x in(-1,1):
        for z in(-1,1): box((x*h-(w if x>0 else 0),0,z*h-(w if z>0 else 0)),(x*h+(0 if x>0 else w),s,z*h+(0 if z>0 else w)),'wood',0xc9b692,'B',M,d=.6)
    for z in(-1,1):
        for y in(0,s-w): box((-h+w,y,z*h-(i if z>0 else 0)),(h-w,y+w,z*h+(0 if z>0 else i)),'wood',0xc9b692,'',M,rot='SNTB',d=.6);box((z*h-(i if z>0 else 0),y,-h+w),(z*h+(0 if z>0 else i),y+w,h-w),'wood',0xc9b692,'',M,rot='EWTB',d=.6)
    for z in(-1,1): box((-h,s-i,z*(h-w/2)-w/2),(h,s,z*(h-w/2)+w/2),'wood',0xc9b692,'B',M,d=.6)
    decal(10+int(abs(p['x']*5))%2,(-s*.3,s*.35,h-i+.001),(s*.6,0,0),(0,s*.3,0),M);decal(10+int(abs(p['z']*5))%2,(h-i+.001,s*.35,s*.3),(0,0,-s*.6),(0,s*.3,0),M)
def drums(p):
    r=np.random.default_rng(int(abs(p['x']*13+p['z']*7))); cs=[0x2f5d7c,0x9a3b2a,0x6b6d3a,0x8a8a86,0xb0702c]
    for i,(x,z) in enumerate(((-.31,-.3),(.32,-.28),(-.02,.31))):
        M=(p['x'],p['z'],p['yaw'],p['y']);t=cs[r.integers(5)];R=.29
        cyl((x,0,z),(x,.88,z),R,'metal',t,14,2,M)
        for y in(.0,.29,.58,.855): cyl((x,y,z),(x,y+.03,z),R+.012,'metal',t,14,2 if y>.8 else 0,M,d=.5)
        cyl((x+.13,.88,z),(x+.13,.9,z),.035,'metal',0x55524c,8,2,M,d=.4)
def pallets(p):
    M=(p['x'],p['z'],p['yaw'],p['y']);n=round(p['h']/.15);r=np.random.default_rng(3)
    for i in range(n):
        y=i*p['h']/n;j=r.normal(0,.02,2);s=p['h']/n
        for z in(-.45,0,.45): box((-.6+j[0],y,z-.05+j[1]),(.6+j[0],y+s*.62,z+.05+j[1]),'wood',0xb8a27e,'',M,rot='SNTB',d=.5)
        for k in range(6): x=-.6+k*.216+j[0]; box((x,y+s*.62,-.5+j[1]),(x+.12,y+s*.97,.5+j[1]),'wood',0xc4ae8a,'',M,d=.5)
def barrier(p):
    M=(p['x'],p['z'],p['yaw'],p['y']);pr=[(.30,0),(.30,.09),(.17,.34),(.10,.95),(-.10,.95),(-.17,.34),(-.30,.09),(-.30,0)];L=1.5
    for i in range(7): a,b=pr[i],pr[i+1]; face(tf(M,(-L,a[1],a[0])),rt(M,(2*L,0,0)),rt(M,(0,b[1]-a[1],b[0]-a[0])),'conc',0xd8d0c4)
    for sx in(-1,1):
        for i in range(3): # end caps in three strips
            y0,y1=pr[i][1],pr[i+1][1];w0,w1=pr[i][0],pr[i+1][0]; g=np.array([[(sx*L,y0,-sx*-w0),(sx*L,y1,-sx*-w1)],[(sx*L,y0,sx*-w0),(sx*L,y1,sx*-w1)]],float); patch(tf(M,g),np.broadcast_to(rt(M,(sx,0,0)),g.shape),g[...,[2,1]]/SC['conc'],'conc',0xd8d0c4,d=.6)
    decal(12,(-1.2,.40,.165),(2.4,0,0),(0,.42,-.065),M);decal(12,(1.2,.40,-.165),(-2.4,0,0),(0,.42,.065),M)
def sand(p):
    M=(p['x'],p['z'],p['yaw'],p['y']);r=np.random.default_rng(int(abs(p['x']*9)))
    for row in range(6):
        n=6 if row%2==0 else 5
        for i in range(n):
            for z in(-.15,.17) if row<4 else(0,):
                cx=(i-(n-1)/2)*.5+r.normal(0,.015);cy=.09+row*.172;w=.27;h=.105;d=.17 if row<4 else .2;th=np.linspace(0,2*np.pi,11);u=np.linspace(-1,1,7);X=np.array([[(cx+w*q*(1+.06*np.cos(2*a)),cy+h*np.sin(a)*(1-abs(q)**3.2*.85),z+d*np.cos(a)*(1-abs(q)**4*.5)) for q in u] for a in th]);ro=r.normal(0,.06);X[...,2]+=(X[...,0]-cx)*ro
                a_,b_=np.meshgrid(th*.17/SC['bag'],u*w/SC['bag'],indexing='ij');n_=np.cross(np.gradient(X,axis=1),np.gradient(X,axis=0));n_/=np.maximum(np.linalg.norm(n_,axis=2,keepdims=True),1e-9);n_[0]=n_[-1]=(n_[0]+n_[-1])/2; c=X.mean((0,1)); s=np.sign(((X-c)*n_).sum()); 
                if s<0: X,n_,a_,b_=X[::-1],-n_[::-1],a_[::-1],b_[::-1]
                patch(tf(M,X),rt(M,n_),np.stack([a_,b_],-1),'bag',0xffffff if r.random()<.6 else 0xe0d6c0,d=.55)
def truck(p):
    M=(p['x'],p['z'],p['yaw'],p['y']);bx=lambda a,b,l,t,s='',**k:box(a,b,l,t,s,M,**k)
    bx((-4.2,1.0,-1.2),(1.6,3.5,1.2),'corr',0xcfcabd); 
    for x in(-4.2,1.52): 
        for z in(-1.23,1.15): bx((x,1.0,z),(x+.08,3.52,z+.08),'metal',0x8e8b83,d=.5)
    for z in(-1.23,1.17): bx((-4.2,3.44,z),(1.6,3.53,z+.06),'metal',0x8e8b83,d=.5);bx((-4.2,.95,z),(1.6,1.06,z+.06),'metal',0x4c4a45,d=.5)
    bx((-4.15,.72,-.45),(3.6,.95,.45),'metal',0x33312e,d=.6); cab=0x7c2f25
    bx((1.78,.62,-1.1),(3.72,1.5,1.1),'metal',cab); g=[(1.78,1.5),(3.72,1.5),(3.45,2.38),(1.78,2.38)]
    face(tf(M,(3.72,1.5,1.1)),rt(M,(0,0,-2.2)),rt(M,(-.27,.88,0)),'plain',0x18222b); face(tf(M,(1.78,2.38,1.1)),rt(M,(1.67,0,0)),rt(M,(0,0,-2.2)),'metal',cab); face(tf(M,(1.78,1.5,-1.1)),rt(M,(0,0,2.2)),rt(M,(0,.88,0)),'metal',cab)
    for z,s in((1.1,1),(-1.1,-1)):
        q=np.array([[(1.78,1.5,z),(1.78,2.38,z)],[(3.72,1.5,z),(3.45,2.38,z)]],float); q=q if s>0 else q[::-1]; patch(tf(M,q),np.broadcast_to(rt(M,(0,0,s)),q.shape),q[...,:2]/2,'metal',cab); bx((2.25,1.55,z-.01*(s>0)-(0 if s>0 else .012)),(3.2,2.2,z+.012*(s>0)+(.01 if s<0 else 0)),'plain',0x18222b,d=.5); bx((3.3,1.6,z if s>0 else z-.2),(3.36,2.1,z+.2 if s>0 else z),'dark',0xffffff,d=.4)
    bx((3.72,.7,-.75),(3.76,1.3,.75),'dark',0xffffff,'W');bx((3.72,.45,-1.15),(3.9,.68,1.15),'metal',0x9a978f,d=.6)
    for z in(-.95,.75): bx((3.74,.85,z),(3.78,1.08,z+.2),'plain',0xfff4d8,'W',d=.4)
    for x in(-3.3,-2.2,2.75):
        for z in(-1,1): cyl((x,.48,z*.72),(x,.48,z*1.12),.48,'dark',0xffffff,16,3,M);cyl((x,.48,z*1.12),(x,.48,z*1.13),.24,'metal',0x9a978f,10,3,M,d=.5)
def car(p):
    M=(p['x'],p['z'],p['yaw'],p['y']);b=p.get('dark');t=0x3a322c if b else p.get('c',0x54707e);l='dark' if b else 'metal';pr=[(-2.15,.32),(-2.18,.72),(-2.05,.90),(-1.25,.95),(-.72,1.40),(.42,1.42),(1.05,.96),(1.95,.86),(2.16,.68),(2.14,.32)];W=.88
    for i in range(len(pr)-1):
        a,c=pr[i],pr[i+1];gl=i in(3,5);w=W-(.12 if a[1]>1.2 else 0);w2=W-(.12 if c[1]>1.2 else 0); q=np.array([[(a[0],a[1],w),(c[0],c[1],w2)],[(a[0],a[1],-w),(c[0],c[1],-w2)]],float); n=np.cross(q[1,0]-q[0,0],q[0,1]-q[0,0]);m=np.array([(a[0]+c[0])/2,(a[1]+c[1])/2-.7,0]); 
        if n@m<0: q=q[::-1];n=-n
        n/=np.linalg.norm(n); patch(tf(M,q),np.broadcast_to(rt(M,n),q.shape),q[...,[2,1]]/2+q[...,[0,0]]*.2,'plain' if gl and not b else l,0x141c22 if gl else (0xffffff if b else t))
    for s in(1,-1):
        lo=[(x,.32) for x,_ in pr];
        for i in range(len(pr)-1):
            a,c=pr[i],pr[i+1]; y0=.32; za=W-(.12*(np.clip((a[1]-.95)/.45,0,1)));zc=W-(.12*(np.clip((c[1]-.95)/.45,0,1))); 
            if abs(a[0]-c[0])<.05: continue
            mid=.95; q=np.array([[(a[0],y0,s*W),(a[0],min(a[1],mid),s*W)],[(c[0],y0,s*W),(c[0],min(c[1],mid),s*W)]],float); q=q if s>0 else q[::-1]; patch(tf(M,q),np.broadcast_to(rt(M,(0,0,s)),q.shape),q[...,:2]/2,l,0xffffff if b else t)
            if max(a[1],c[1])>.96: q=np.array([[(a[0],mid,s*W),(a[0],max(a[1],mid),s*za)],[(c[0],mid,s*W),(c[0],max(c[1],mid),s*zc)]],float); q=q if s>0 else q[::-1]; patch(tf(M,q),np.broadcast_to(rt(M,(0,.2,s)),q.shape),q[...,:2]/2,'plain' if not b else 'dark',0x141c22 if not b else 0x8a7a6a)
        for x in(-1.32,1.32): cyl((x,.31,s*.66),(x,.31,s*.90),.31,'dark',0xffffff,14,3,M);cyl((x,.31,s*.90),(x,.31,s*.905),.19,'metal',0x9a978f if not b else 0x5a4030,10,3,M,d=.5)
        box((-.18,.36,s*W-.004*(s<0)),(-.165,.94,s*W+.004),'dark',0xffffff,'',M,d=.3)
def dump(p):
    M=(p['x'],p['z'],p['yaw'],p['y']);t=0x3d5a44; box((-1.6,.12,-.85),(1.6,1.25,.85),'metal',t,'',M); box((-1.66,1.25,-.9),(1.66,1.34,.9),'metal',0x2c4031,'',M,d=.6);box((-1.55,1.34,-.8),(-.03,1.45,.8),'dark',0xffffff,'B',M);box((.03,1.34,-.8),(1.55,1.45,.8),'dark',0xffffff,'B',M)
    for x in np.arange(-1.3,1.4,.52): box((x-.04,.12,.85),(x+.04,1.25,.91),'metal',t,'N',M,d=.5);box((x-.04,.12,-.91),(x+.04,1.25,-.85),'metal',t,'S',M,d=.5)
    for x in(-1.4,1.4):
        for z in(-.6,.6): cyl((x-.05,.08,z),(x+.05,.08,z),.08,'dark',0xffffff,8,3,M,d=.4)
def spool(p):
    M=(p['x'],p['z'],p['yaw'],p['y']); cyl((0,0,0),(0,.1,0),.7,'wood',0xd0bd98,18,3,M);cyl((0,1.1,0),(0,1.2,0),.7,'wood',0xd0bd98,18,3,M);cyl((0,.1,0),(0,1.1,0),.42,'dark',0xffffff,16,0,M)
    for i in range(9): cyl((0,.14+i*.105,0),(0,.20+i*.105,0),.45,'dark',0x8a8a8a,16,3,M,d=.5)
def coil(p):
    M=(p['x'],p['z'],p['yaw'],p['y'])
    for i in range(5): cyl((.03*(i%2),.1*i,0),(.03*(i%2),.1*i+.095,0),.6-.02*i,'bag',0xffffff,16,2,M,d=.7)
def ac(p):
    M=(p['x'],p['z'],p['yaw'],p['y']); box((-1.1,.08,-.75),(1.1,1.12,.75),'metal',0xcfcabd,'B',M)
    for x in(-.5,.5): cyl((x,1.12,0),(x,1.16,0),.42,'metal',0x77746d,14,2,M);cyl((x,1.16,0),(x,1.165,0),.35,'dark',0xffffff,14,2,M,d=.5)
    for i in range(8): box((-.95,.22+i*.1,.75),(.95,.27+i*.1,.77),'metal',0x8e8b83,'N',M,d=.4)
def dish(p):
    M=(p['x'],p['z'],p['yaw'],p['y']); cyl((0,0,0),(0,1.0,0),.05,'metal',0x9a978f,8,2,M);box((-.3,0,-.3),(.3,.06,.3),'metal',0x77746d,'B',M); cyl((0,1.05,0),(.35,1.35,-.25),.05,'metal',0xd8d4ca,14,0,M,r1=.6);cyl((0,1.05,0),(.35,1.35,-.25),.05,'metal',0xd8d4ca,14,0,M,r1=.6,inside=True)
def rack(p):
    M=(p['x'],p['z'],p['yaw'],p['y']);r=np.random.default_rng(int(abs(p['x']*11)+3))
    for x in(-1.9,0,1.84):
        for z in(-.45,.39): box((x,0,z),(x+.06,3.0,z+.06),'metal',0x2f5d7c,'B',M,d=.5)
    for y in(.1,1.05,2.0,2.9):
        for z in(-.45,.40): box((-1.9,y,z),(1.9,y+.09,z+.05),'metal',0xc9722a,'',M,d=.5)
        box((-1.84,y+.09,-.42),(1.84,y+.12,.42),'wood',0xb8a27e,'',M)
        if y<2.8:
            x=-1.75
            while x<1.5: w=r.uniform(.35,.62);h=r.uniform(.3,.72); box((x,y+.12,-.36),(x+w,y+.12+h,.34),'plain',[0xa8855a,0x9a7a52,0xb6946a][r.integers(3)],'B',M);x+=w+r.uniform(.03,.25)
def forklift(p):
    M=(p['x'],p['z'],p['yaw'],p['y']);t=0xc98a22;bx=lambda a,b,l,c,s='',**k:box(a,b,l,c,s,M,**k); bx((-1.1,.25,-.55),(.75,.85,.55),'metal',t);bx((-1.15,.35,-.52),(-.6,1.15,.52),'metal',0x3a3833);bx((-.45,.85,-.3),(.1,1.0,.3),'dark',0xffffff);bx((-.52,1.0,-.3),(-.42,1.5,.3),'dark',0xffffff)
    for x in(-.75,.55):
        for z in(-.52,.47): bx((x,.85,z),(x+.05,2.05,z+.05),'metal',0x33312e,d=.4)
    bx((-.8,2.05,-.55),(.65,2.1,.55),'metal',0x33312e)
    for z in(-.3,.24): bx((.85,.08,z),(.95,2.1,z+.07),'metal',0x4c4a45,d=.5)
    bx((.95,.12,-.4),(1.0,.75,.4),'metal',0x4c4a45,d=.5)
    for z in(-.32,.2): bx((1.0,.05,z),(2.1,.1,z+.12),'metal',0x77746d,d=.5)
    for x,rr in((-.7,.25),(.5,.3)):
        for z in(-.6,.45): cyl((x,rr,z),(x,rr,z+.16),rr,'dark',0xffffff,14,3,M)
def desk(p):
    M=(p['x'],p['z'],p['yaw'],p['y']); box((-.8,.72,-.4),(.8,.76,.4),'wood',0xc8b08a,'',M,rot='SNTB'); box((-.78,0,-.36),(-.36,.72,.36),'metal',0x8e8b83,'TB',M);box((.72,0,-.38),(.77,.72,.38),'metal',0x8e8b83,'T',M,d=.5)
    for y in(.1,.32,.54): box((-.74,y,.36),(-.40,y+.17,.38),'metal',0xa8a59d,'N',M,d=.4)
    box((-.1,.76,-.12),(.5,.80,.1),'dark',0xffffff,'B',M,d=.4);box((-.12,.86,-.22),(.52,1.24,-.18),'dark',0xffffff,'',M,d=.5);box((-.10,.88,-.181),(.50,1.22,-.176),'plain',0x1a242c,'N',M,d=.5);box((.15,.78,-.24),(.25,.95,-.2),'dark',0xffffff,'',M,d=.3); box((-.7,.76,-.2),(-.42,.82,.15),'plain',0xd9d4c6,'B',M,d=.4)
    box((-.05,.44,.65),(.43,.5,1.1),'dark',0xffffff,'',M,d=.5);box((-.05,.5,1.06),(.43,1.0,1.12),'dark',0xffffff,'',M,d=.5);cyl((.19,.05,.87),(.19,.44,.87),.035,'metal',0x77746d,7,0,M,d=.4);cyl((.19,.0,.87),(.19,.05,.87),.27,'dark',0xffffff,10,2,M,d=.4)
def shelf(p):
    M=(p['x'],p['z'],p['yaw'],p['y']);r=np.random.default_rng(int(abs(p['z']*11)+5)); box((-.6,0,-.2),(.6,1.9,-.17),'metal',0x8e8b83,'',M)
    for x in(-.6,.57): box((x,0,-.2),(x+.03,1.9,.2),'metal',0x8e8b83,'',M,d=.5)
    for y in(.05,.5,.95,1.4,1.86):
        box((-.57,y,-.17),(.57,y+.03,.2),'metal',0x9a978f,'',M,d=.5)
        if y<1.8:
            x=-.55
            while x<.45: w=r.uniform(.05,.09) if r.random()<.75 else r.uniform(.12,.2);h=r.uniform(.25,.36); box((x,y+.03,-.12),(x+w-.004,y+.03+h,.14),'plain',[0x6b2f28,0x2d4a63,0xc9c2b0,0x3d5a44,0xb08a3c,0x4a4744][r.integers(6)],'B',M,d=.4);x+=w+(.1 if r.random()<.15 else 0)
def sofa(p):
    M=(p['x'],p['z'],p['yaw'],p['y']);t=0x5b4636
    for a,b in(((-.95,.08,-.42),(.95,.42,.42)),((-.95,.42,-.42),(.95,.84,-.18)),((-.95,.42,-.18),(-.75,.62,.42)),((.75,.42,-.18),(.95,.62,.42)),((-.73,.42,-.16),(-.01,.52,.40)),((.01,.42,-.16),(.73,.52,.40))): box(a,b,'bag',t,'',M)
def hut(p):
    M=(p['x'],p['z'],p['yaw'],p['y']);t=0xffffff;bx=lambda a,b,l='plaster',c=0xe4dcc8,s='':box(a,b,l,c,s,M)
    bx((-1.95,0,-1.95),(-1.75,2.6,1.95)); bx((1.75,0,-1.95),(1.95,1.0,1.95));bx((1.75,2.1,-1.95),(1.95,2.6,1.95));bx((1.75,1,-1.95),(1.95,2.1,-1.45));bx((1.75,1,1.45),(1.95,2.1,1.95)); bx((-1.95,0,-1.95),(1.95,1.0,-1.75));bx((-1.95,2.1,-1.95),(1.95,2.6,-1.75));bx((-1.95,1,-1.95),(-.85,2.1,-1.75));bx((.85,1,-1.95),(1.95,2.1,-1.75)); bx((-1.95,0,1.75),(-.55,2.6,1.95));bx((.55,0,1.75),(1.95,2.6,1.95));bx((-.6,2.2,1.75),(.6,2.6,1.95)); bx((-2.1,2.6,-2.1),(2.1,2.75,2.1),'corr',0x7d4a34)
    lamp(dict(x=p['x'],y=2.58,z=p['z'],c='white',e=2.4))
def crane(p):
    t=0xc98a22;x0,x1,z0,z1,y=p['x0'],p['x1'],p['z0'],p['z1'],p['y']
    for x in(x0,x1): bar((x,y-.5,z0),(x,y-.5,z1),.5,'metal',t);bar((x,3.2,z0+.3),(x,3.2,z1-.3),.22,'metal',t);bar((x,3.2,z0+.3),(x,y-.7,(z0+z1)/2),.16,'metal',t);bar((x,3.2,z1-.3),(x,y-.7,(z0+z1)/2),.16,'metal',t); box((x-.6,0,z0-.7),(x+.6,.5,z0+.7),'metal',0x4c4a45);box((x-.6,0,z1-.7),(x+.6,.5,z1+.7),'metal',0x4c4a45)
    for z in(z0,z1): bar((x0,y-.5,z),(x1,y-.5,z),.4,'metal',t)
    # tower and boom reaching over the ship
    c=((x0+x1)/2,(z0+z1)/2-1.0); H=y+9
    for dx in(-1.1,1.1):
        for dz in(-1.1,1.1): bar((c[0]+dx,y-.3,c[1]+dz),(c[0]+dx*.6,H,c[1]+dz*.6),.2,'metal',t)
    for k in range(5):
        f0,f1=k/5,(k+1)/5; g=lambda f,dx,dz:np.array([c[0]+dx*(1.1-.44*f),y-.3+(H-y+.3)*f,c[1]+dz*(1.1-.44*f)])
        for a,b in(((-1,-1),(1,-1)),((1,-1),(1,1)),((1,1),(-1,1)),((-1,1),(-1,-1))): bar(g(f0,*a),g(f1,*b),.09,'metal',t,d=.4);bar(g(f1,*a),g(f1,*b),.09,'metal',t,d=.4)
    box((c[0]-1.3,H,c[1]-1.6),(c[0]+1.3,H+2.2,c[1]+2.4),'metal',t); box((c[0]-1.31,H+.8,c[1]-1.62),(c[0]+1.31,H+1.7,c[1]-.4),'plain',0x18222b)
    tip=np.array([c[0]+2,H+10,c[1]-21]);bs=np.array([c[0],H+1.2,c[1]-1.6]); n=12
    for dx,dy in((-.5,0),(.5,0),(0,.8)): bar(bs+[dx,dy,0],tip+[dx*.3,dy*.3,0],.13,'metal',t)
    for i in range(n):
        a=bs+(tip-bs)*i/n;b=bs+(tip-bs)*(i+1)/n;k0=1-.7*i/n;k1=1-.7*(i+1)/n
        for dx in(-1,1): bar(a+[dx*.5*k0,0,0],b+[0,.8*k1,0],.05,'metal',t,d=.3);bar(a+[0,.8*k0,0],b+[dx*.5*k1,0,0],.05,'metal',t,d=.3)
        bar(a+[-.5*k0,0,0],b+[.5*k1,0,0],.05,'metal',t,d=.3)
    bar((c[0],H+2.2,c[1]+1.8),(c[0],H+5.5,c[1]+1.2),.2,'metal',t);bar((c[0],H+5.5,c[1]+1.2),tip,.05,'dark');bar((c[0],H+5.5,c[1]+1.2),(c[0],H+1,c[1]+2.4),.06,'dark');bar(tip,tip-[0,9,0],.05,'dark');box(tip-[.3,9.9,.2],tip+[.3,-9,.2],'metal',0x9a3b2a);cyl(tip-[0,10.4,0],tip-[0,9.9,0],.12,'metal',0x55524c,8,3)
    box((-13.2,y,-14.1),(-11.4,y+1.15,-13.6),'metal',0x6d7476)
def hull(p):
    x0,x1,z0,z1,y=p['x0'],p['x1'],p['z0'],p['z1'],p['y']; r=0x7c2f25;g=0x2b3338
    # sides with a curved bow at the west end and a flat stern
    n=14; pts=[(x1,z1)]+[(x,z1) for x in np.linspace(x1-6,x0,8)]+[(x0-9*np.sin(a),(z0+z1)/2+(z1-z0)/2*np.cos(a)**.8) for a in np.linspace(.12,np.pi/2,8)]; q=pts+[(x,z0+z1-z) for x,z in pts[::-1]]
    for (a,b) in zip(q[:-1],q[1:]):
        if abs(a[0]-b[0])+abs(a[1]-b[1])<.01: continue
        for lo,hi,t in((-1.9,.0,r),(.0,y-.28,g)):
            fl=lambda p_,h:(np.array([(p_[0]-(x0))*(1-.10*(y-h)/4)+x0 if p_[0]<x0 else p_[0],h,p_[1]])); X=np.array([[fl(b,lo),fl(b,hi)],[fl(a,lo),fl(a,hi)]]); n_=np.cross(X[1,0]-X[0,0],X[0,1]-X[0,0]);n_/=max(np.linalg.norm(n_),1e-9); m=(X.mean((0,1))-np.array([0,X.mean((0,1))[1],(z0+z1)/2])); 
            if n_@np.array([m[0]*.02 if abs(m[0])<x1 else m[0],0,m[2]])<0: X=X[::-1];n_=-n_
            uv=np.array([[(X[i,j,0]+X[i,j,2],X[i,j,1]) for j in(0,1)] for i in(0,1)])/2.2; patch(X,np.broadcast_to(n_,X.shape),uv,'metal',t,d=.6)
    # bow deck and its rail
    th=np.linspace(-np.pi/2,np.pi/2,15); R=np.array([[(x0,y-.01,(z0+z1)/2+(z1-z0)/2*np.sin(a)),(x0-9*np.cos(a),y-.01,(z0+z1)/2+(z1-z0)/2*np.sign(np.sin(a))*abs(np.sin(a))**.8)] for a in th]); R=R if np.cross(R[1,1]-R[0,0],R[0,1]-R[0,0])[1]>0 else R[::-1]; R=R if np.cross(R[8,1]-R[7,1],R[7,0]-R[7,1])[1]>0 else R[::-1]; patch(R,np.broadcast_to([0,1.,0],R.shape),R[...,[0,2]]/6,'deck')
    for a,b in zip(R[:-1,1],R[1:,1]): X=np.array([[a,a+[0,1,0]],[b,b+[0,1,0]]]); 
    for i in range(14):
        a,b=R[i,1],R[i+1,1]; 
        for s in(1,-1):
            X=np.array([[a,a+[0,1.,0]],[b,b+[0,1.,0]]]);X=X if s>0 else X[::-1]; n_=np.cross(X[1,0]-X[0,0],X[0,1]-X[0,0]);n_/=np.linalg.norm(n_); patch(X+n_*.03,np.broadcast_to(n_,X.shape),X[...,[2,1]]/2.2,'metal',0x8c8a84,d=.6)
    cyl((x0-4,y,-25.8),(x0-4,y+5,-25.8),.12,'metal',0xe6e2d8,8,2); cyl((20.9,y+8.6,-26.2),(20.9,y+13.6,-26.2),.12,'metal',0xe6e2d8,8,2); box((19.3,y+12,-26.3),(22.5,y+12.15,-26.1),'metal',0xe6e2d8); cyl((22.6,y+6,-29.2),(22.6,y+10.5,-29.2),.8,'metal',0x9a3b2a,14,2); cyl((22.6,y+9.2,-29.2),(22.6,y+10,-29.2),.82,'metal',0xe6e2d8,14,0)
    decal(13,(-13,.6,z1+.02),(9,0,0),(0,2.25,0))
def outside():
    # what lies beyond the walls: container stacks, sheds, cranes and the far shore. Cheap, but it sells the place
    r=np.random.default_rng(12); L,H,W=D['CONT']
    def stack(x,z,n,yaw):
        for k in range(n):
            M=(x,z,yaw,k*H); t=COL[r.integers(6)]; box((-L,0,-W/2),(L,H-.03,W/2),'corr',t,'B',M,d=.45)
    for z in np.arange(-18,18,2.7): stack(37.5,z,int(r.integers(2,5)),0)
    for x in np.arange(-26,29,2.7):
        if abs(x-2)>4: stack(x,27.5,int(r.integers(2,4)),np.pi/2)
    box((-46,0,-16),(-31,9,14),'corr',0x7d6a58,'B',d=.4);box((-46.5,9,-16.5),(-30.5,9.4,14.5),'corr',0x6b6f6e,d=.4);box((31,0,20),(55,11,44),'corr',0x6f7d80,'B',d=.4);box((-30,0,36),(6,10,50),'cwall',0xffffff,'B',d=.4);box((10,0,38),(28,13,50),'plaster',0xb8ad98,'B',d=.4)
    face((-70,-.02,60),(140,0,0),(0,0,-79.9),'asph',d=.12)
    face((-70,-1.9,-19.95),(140,0,0),(0,1.9,0),'cwall',d=.5)
    for x,z in((-40,-46),(46,-60)): # far quay cranes, dark against the sky
        for dx in(-4,4):
            for dz in(-3,3): bar((x+dx,-2,z+dz),(x+dx,22,z+dz),.7,'metal',0x6a4a30,d=.2)
        bar((x,22,z+4),(x+2,24,z-26),1.1,'metal',0x6a4a30,d=.2);bar((x,22,z-3),(x,34,z-1),.7,'metal',0x6a4a30,d=.2);bar((x,34,z-1),(x+2,24,z-24),.2,'metal',0x6a4a30,d=.2);box((x-5,20,z-4),(x+5,23,z+5),'metal',0x6a4a30,d=.2)
    for i in range(26): x=-190+i*15+r.uniform(-4,4);h=r.uniform(6,30);w=r.uniform(8,16); box((x,-2,-175),(x+w,h,-165),'plain',0x8c8276,'BN',d=.06)
    box((-260,-2.5,-190),(260,1.5,-160),'conc',0x7d7568,'B',d=.05)
PROP=dict(frame=frame,lamp=lamp,pipes=pipes,srail=srail,truss=truss,crate=crate,drums=drums,pallets=pallets,barrier=barrier,sand=sand,truck=truck,car=car,dump=dump,spool=spool,coil=coil,ac=ac,dish=dish,rack=rack,forklift=forklift,desk=desk,shelf=shelf,sofa=sofa,hut=hut,crane=crane,hull=hull)
GRID=dict(x0=-28,z0=-30,step=2,nx=29,nz=25)
def build():
    main(); AT=1024; DN=float(sys.argv[1]) if len(sys.argv)>1 else 5.0
    # give every patch a rectangle of light dots
    cells=[]
    for q in P:
        p=q['p']; lu=np.linalg.norm(np.diff(p,axis=0),axis=2).sum(0).max(); lv=np.linalg.norm(np.diff(p,axis=1),axis=2).sum(1).max(); dn=DN*q['d']; q['w']=int(np.clip(round(lu*dn)+1,2,AT-4)); q['h']=int(np.clip(round(lv*dn)+1,2,AT-4)); q['sw']=q['h']>q['w']
        if q['sw']: q['w'],q['h']=q['h'],q['w']
    order=sorted(range(len(P)),key=lambda i:(-P[i]['h'],-P[i]['w'])); x=y=rowh=0
    for i in order:
        q=P[i]; w,h=q['w']+1,q['h']+1
        if x+w>AT: x=0;y+=rowh;rowh=0
        q['x'],q['y']=x,y;x+=w;rowh=max(rowh,h)
    used=y+rowh; print('patches',len(P),'light rows',used,'of',AT,'lamps',len(LAMPS),'decals',len(DEC))
    if used>AT: sys.exit('light map too small')
    pos=[];nor=[];uv=[];lm=[];lay=[];tin=[];glo=[];idx=[];tex=[];base=0
    for q in P:
        p,n=q['p'],q['n']; a,b=p.shape[:2]; s,t=np.meshgrid(np.linspace(0,1,a),np.linspace(0,1,b),indexing='ij'); W,H=(q['h'],q['w']) if q['sw'] else (q['w'],q['h']); lu=q_u=.5+s*(W-1);lv=.5+t*(H-1); 
        if q['sw']: lu,lv=lv,lu
        pos.append(p.reshape(-1,3));nor.append(n.reshape(-1,3));uv.append(q['uv'].reshape(-1,2));lm.append(np.stack([(q['x']+lu)/AT,(q['y']+lv)/AT],-1).reshape(-1,2));k=a*b;lay.append(np.full(k,q['l']));tin.append(np.broadcast_to(q['t'],(k,3)));glo.append(np.full(k,q['g'])); I=np.arange(k).reshape(a,b)+base; idx.append(np.concatenate([np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,3)])); base+=k
        # dots: where each one sits in the world
        iu,iv=np.meshgrid(np.arange(W),np.arange(H),indexing='ij'); fs=iu/(W-1)*(a-1);ft=iv/(H-1)*(b-1); i0=np.minimum(fs.astype(int),a-2);j0=np.minimum(ft.astype(int),b-2);fs=fs-i0;ft=ft-j0; bl=lambda A:(A[i0,j0]*((1-fs)*(1-ft))[...,None]+A[i0+1,j0]*(fs*(1-ft))[...,None]+A[i0,j0+1]*((1-fs)*ft)[...,None]+A[i0+1,j0+1]*(fs*ft)[...,None]); pp=bl(p);nn=bl(n);nn/=np.maximum(np.linalg.norm(nn,axis=2,keepdims=True),1e-9); 
        # pull dots at the very edge in a little, so they are not inside the wall next door
        c=pp.mean((0,1)); pp=pp+(0. if max(a,b)>2 else 1.)*(c-pp)*np.minimum(.03/np.maximum(np.linalg.norm(c-pp,axis=2,keepdims=True),1e-6),.3); X,Y=(q['x']+iv,q['y']+iu) if q['sw'] else (q['x']+iu,q['y']+iv); tex.append(np.concatenate([pp,nn,(Y*AT+X)[...,None]],-1).reshape(-1,7))
    pos,nor,uv,lm,lay,tin,glo,idx,tex=[np.concatenate(a) for a in(pos,nor,uv,lm,lay,tin,glo,idx,tex)]
    fn=np.cross(pos[idx[:,1]]-pos[idx[:,0]],pos[idx[:,2]]-pos[idx[:,0]]); bad=(fn*nor[idx].mean(1)).sum(1)<0; print('corners',len(pos),'triangles',len(idx),'inside out',int(bad.sum()),'light dots',len(tex)); idx[bad]=idx[bad][:,::-1]
    # average color of each surface, for the light that bounces off it
    from PIL import Image
    A=np.concatenate([np.asarray(Image.open('out/'+f)) for f in('world.webp','more.webp') if os.path.exists('out/'+f)]).astype(np.float32)/255; n=A.shape[0]//512; mean=np.array([((A[i*512:(i+1)*512])**2.2).mean((0,1)) for i in range(n)]); al=np.clip(mean[lay[idx[:,0]]]*(tin[idx[:,0]]**2.2),0,.9)
    pos[idx].astype('<f4').tofile('m.tri'); np.concatenate([lm[idx].reshape(-1,6),al,glo[idx[:,0]][:,None]*(tin[idx[:,0]]**2.2),],1).astype('<f4').tofile('m.sur'); tex.astype('<f4').tofile('m.dot'); np.array(LAMPS,'<f4').tofile('m.lamp'); np.array([(GRID['x0']+GRID['step']*i,y,GRID['z0']+GRID['step']*k) for y in PY for k in range(GRID['nz']) for i in range(GRID['nx'])],'<f4').tofile('m.prb'); json.dump(dict(GRID,ys=PY),open('probe.json','w'))
    np.savez('map.npz',pos=pos,nor=nor,uv=uv,lm=lm,lay=lay,tin=tin,glo=glo,idx=idx,tex=tex,dk=np.array([d[0] for d in DEC]),dq=np.array([[d[1],d[2],d[3]] for d in DEC]),lamps=np.array(LAMPS),rect=np.array([[q['x'],q['y'],q['w'],q['h']] for q in P]),sw=np.array([q['sw'] for q in P]),flat=np.array([q['p'].shape[:2]==(2,2) for q in P]),p0=np.array([q['p'][0,0] for q in P]),ps=np.array([q['p'][-1,0]-q['p'][0,0] for q in P]),pt=np.array([q['p'][0,-1]-q['p'][0,0] for q in P]),pn=np.array([q['n'][0,0] for q in P]))
if __name__=='__main__': build()
