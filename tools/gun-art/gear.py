# Army gear modelled around the dressed body. Everything here is made by this code.
import numpy as np
from body import *
def tris_of(P,F): return np.concatenate([P[F[:,[0,1,2]]],P[F[:,[0,2,3]]]])
def far(tri,O,D,near=False):
    # distance along each ray to the last (or first) surface it meets
    a=tri[:,0];e1=tri[:,1]-a;e2=tri[:,2]-a; out=np.zeros(len(O))
    for i,(o,d) in enumerate(zip(O,D)):
        p=np.cross(d,e2);det=(e1*p).sum(1);ok=np.abs(det)>1e-12;f=np.where(ok,1/np.where(ok,det,1),0);s=o-a;u=(s*p).sum(1)*f;q=np.cross(s,e1);v=(d*q).sum(1)*f;t=(e2*q).sum(1)*f
        h=t[ok&(u>=0)&(v>=0)&(u+v<=1)&(t>1e-4)]; out[i]=(h.min() if near else h.max()) if len(h) else np.nan
    return out
def smooth(R,n,wrapu=False):
    for _ in range(n):
        Q=np.pad(R,1,mode='edge'); 
        if wrapu: Q[0,1:-1]=R[-1];Q[-1,1:-1]=R[0]
        R=(Q[1:-1,1:-1]*2+Q[:-2,1:-1]+Q[2:,1:-1]+Q[1:-1,:-2]+Q[1:-1,2:])/6
    return R
class Part:
    def __init__(s,P,F,uv,sw,W=None,N=None): s.P=np.asarray(P,float);s.F=np.asarray(F,int).reshape(-1,4);s.uv=np.asarray(uv,float);s.sw=sw;s.W=W;s.N=N
def grid(P,uv,closed=False):
    n,m=P.shape[:2]; I=np.arange(n*m).reshape(n,m); J=np.roll(I,-1,0) if closed else I[1:]; I0=I if closed else I[:-1]
    return P.reshape(-1,3),np.stack([I0[:,:-1],J[:,:-1],J[:,1:],I0[:,1:]],-1).reshape(-1,4),uv.reshape(-1,2)
def facing(p,ref):
    # make sure a surface faces away from ref (one point, or one per corner)
    q=p.P[p.F]; n_=np.cross(q[:,2]-q[:,0],q[:,3]-q[:,1]); c=q.mean(1); r=ref if np.ndim(ref)==1 else ref[p.F].mean(1)
    if (n_*(c-r)).sum()<0: p.F=p.F[:,::-1]
    return p
def plate(tri,O,D,off,sw,rim=.012,sm=4,uv=None,flip=False,dep=None,pre=0):
    # a padded panel lying on the body: O,D are n x m rays
    n,m=O.shape[:2]; R=far(tri,O.reshape(-1,3),D.reshape(-1,3)).reshape(n,m)
    if np.isnan(R).any(): R=np.where(np.isnan(R),np.nanmedian(R),R)
    R=smooth(R,sm); T=off if np.isscalar(off) else off
    S=O+D*(R+T)[:,:,None]; back=O+D*(R-.004)[:,:,None]
    c=S.mean((0,1)); 
    def ring(A,k,lift): # pull the edge in and down for a rounded border
        B=A.copy(); return B
    # outer frame: rows and columns added round the panel, bent back to the body
    X=np.zeros((n+4,m+4,3)); X[2:-2,2:-2]=S; Rb=np.pad(np.stack([S,back],-1),((2,2),(2,2),(0,0),(0,0)),mode='edge')
    X=Rb[...,0]*1; low=Rb[...,1]
    g=np.zeros((n+4,m+4)); g[0,:]=g[-1,:]=1; g[:,0]=g[:,-1]=1; g1=np.zeros_like(g); g1[1,1:-1]=g1[-2,1:-1]=1; g1[1:-1,1]=g1[1:-1,-2]=1
    U=np.gradient(X[2:-2,2:-2],axis=0); V=np.gradient(X[2:-2,2:-2],axis=1); un=lambda a:a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-9); U,V=un(U),un(V)
    U=np.pad(U,((2,2),(2,2),(0,0)),mode='edge');V=np.pad(V,((2,2),(2,2),(0,0)),mode='edge'); iu=np.zeros(n+4);iu[:2]=[-1,-.7];iu[-2:]=[.7,1];iv=np.zeros(m+4);iv[:2]=[-1,-.7];iv[-2:]=[.7,1]
    X=X+(U*iu[:,None,None]+V*iv[None,:,None])*rim; t=np.where(g>0,1.0,np.where(g1>0,.3,0))[:,:,None]; X=X*(1-t)+(low+(U*iu[:,None,None]+V*iv[None,:,None])*rim)*t
    a,b=np.meshgrid(np.linspace(0,1,n+4),np.linspace(0,1,m+4),indexing='ij'); q=np.stack([a,b],-1); P,F,u=grid(X,q)
    Op=np.pad(O,((2,2),(2,2),(0,0)),mode='edge').reshape(-1,3); return facing(Part(P,F,u,sw),Op)
def rbox(w,h,d,r=.006,sw='nylon',k=None,front=None):
    # rounded box, z is out. front: swatch for the outer face
    ps=[];fs=[];us=[];n=0; H=np.array([w,h,d])/2; r=min(r,*(H*.98)); 
    for ax in range(3):
        for sg in (-1,1):
            u,v=[(2,1),(0,2),(0,1)][ax]; c=lambda e:np.array([-H[e],-H[e]+r*.35,-H[e]+r,H[e]-r,H[e]-r*.35,H[e]])
            a,b=np.meshgrid(c(u),c(v),indexing='ij'); p=np.zeros(a.shape+(3,)); p[...,u]=a;p[...,v]=b;p[...,ax]=sg*H[ax]
            core=np.clip(p,-(H-r),H-r); q=p-core; q/=np.maximum(np.linalg.norm(q,axis=-1,keepdims=True),1e-9); p=core+q*r
            uv=np.stack([a/(2*H[u])+.5,b/(2*H[v])+.5],-1); P,F,U=grid(p,uv); fl=(np.cross(np.eye(3)[u],np.eye(3)[v])[ax]*sg)<0
            if ax==2 and sg>0 and front: pf=(P,F[:,::-1] if fl else F,U); continue
            ps.append(P);fs.append((F[:,::-1] if fl else F)+n);us.append(U);n+=len(P)
    out=[Part(np.concatenate(ps),np.concatenate(fs),np.concatenate(us),sw)]
    if front: out.append(Part(*pf,front))
    return out
def tube(path,rad,sw,seg=8,cap=True):
    path=np.asarray(path,float); rad=np.broadcast_to(rad,len(path)); T=np.gradient(path,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True); u=np.cross(T[0],[0.13,.9,.4]);u/=np.linalg.norm(u); X=[]
    for p,t,r in zip(path,T,rad):
        u=u-t*(u@t);u/=np.linalg.norm(u);v=np.cross(t,u);a=np.linspace(0,2*np.pi,seg+1); X.append(p+r*(np.cos(a)[:,None]*u+np.sin(a)[:,None]*v))
    X=np.array(X); a,b=np.meshgrid(np.linspace(0,1,len(path)),np.linspace(0,1,seg+1),indexing='ij'); P,F,U=grid(X,np.stack([b,a],-1)); return facing(Part(P,F,U,sw),np.repeat(path,seg+1,0))
def place(parts,pos,out,up=(0,1,0),scale=1):
    z=np.array(out,float);z/=np.linalg.norm(z);x=np.cross(up,z);x/=np.linalg.norm(x);y=np.cross(z,x);M=np.stack([x,y,z],1)
    for p in parts: p.P=p.P@M.T*scale+np.array(pos)
    return parts
def make(tri,head,J,kind):
    # tri: dressed body triangles, head: head triangles. returns parts, each stuck to bones given as {bone:weight}
    out=[]; add=lambda ps,w:[(setattr(p,'bind',w),out.append(p)) for p in (ps if isinstance(ps,list) else [ps])]
    cz=.03; tor=tri[(np.abs(tri[:,:,0]).max(1)<.215)&(tri[:,:,1].min(1)>.93)]
    def around(t0,t1,y0,y1,n,m,off,sw,top=None,bot=None,**k):
        th=np.linspace(t0,t1,n);v=np.linspace(0,1,m); O=np.zeros((n,m,3));D=np.zeros((n,m,3))
        for i,t in enumerate(th):
            a=y0+(bot(t) if bot else 0);b=y1+(top(t) if top else 0); O[i,:,1]=a+(b-a)*v;O[i,:,2]=cz; D[i,:,0]=np.sin(t);D[i,:,2]=np.cos(t)
        return plate(k.pop('mesh',tor),O,D,off,sw,**k)
    surf=lambda t,y,m=tor:(lambda r:np.array([np.sin(t)*r,y,cz+np.cos(t)*r]))(far(m,[np.array([0,y,cz])],[np.array([np.sin(t),0,np.cos(t)])])[0])
    ch={'chest':.8,'spine':.2}; pi=np.pi
    cut=lambda s:(lambda t:-.075*np.clip((abs(((t-s+pi)%(2*pi))-pi)-.62)/.35,0,1)**1.2)
    add(around(-.98,.98,1.15,1.475,19,15,.026,'molle',top=cut(0)),ch); add(around(pi-.98,pi+.98,1.15,1.505,19,15,.026,'molle',top=cut(pi)),ch)
    for s in (1,-1): add(around(*sorted((s*.93,s*(pi-.93))),1.135,1.265,9,7,.017,'molle2'),{'spine':.5,'chest':.5})
    # straps over the shoulders
    for s in (1,-1):
        ph=np.linspace(.12,pi-.05,17); xs=np.linspace(.075,.128,5)*s; O=np.zeros((17,5,3));D=np.zeros((17,5,3)); O[...,0]=xs[None];O[...,1]=1.40;O[...,2]=.02; D[...,1]=np.sin(ph)[:,None];D[...,2]=np.cos(ph)[:,None]
        add(plate(tri[(np.abs(tri[:,:,0]).max(1)<.2)],O,D,.016,'strap',rim=.006,sm=3,flip=s<0),{'chest':.85,f"clav{'L' if s>0 else 'R'}":.15})
    n=lambda t:(np.sin(t),0,np.cos(t))
    for x in (-.47,0,.47): p=surf(x,1.215)+np.array(n(x))*.043; add(place(rbox(.074,.128,.034,.009,'nylon',front='pouch'),p,n(x)),ch)
    p=surf(0,1.375)+np.array([0,0,.034]); add(place(rbox(.15,.085,.022,.008,'nylon',front='admin'),p,(0,.12,1)),ch)
    p=surf(1.25,1.24)+np.array(n(1.25))*.042; add(place(rbox(.062,.15,.042,.01,'nylon',front='pouch'),p,n(1.25)),{'spine':.5,'chest':.5}); add(place(rbox(.05,.05,.03,.006,'plastic'),p+[0,.09,0],n(1.25)),{'spine':.5,'chest':.5}); add(tube([p+[0,.11,0],p+[.004,.2,-.004],p+[.012,.3,-.02]],[.0045,.004,.0025],'plastic',6),{'chest':1})
    p=surf(-1.3,1.21)+np.array(n(-1.3))*.045; add(place(rbox(.1,.11,.055,.016,'nylon',front='pouch'),p,n(-1.3)),{'spine':.6,'chest':.4})
    if kind.get('pack'):
        z=surf(pi,1.33)[2]; add(place(rbox(.27,.37,.12,.035,'nylon',front='pack'),(0,1.315,z-.085),(0,0,-1)),ch); add(place(rbox(.2,.16,.05,.02,'nylon',front='pouch'),(0,1.24,z-.165),(0,0,-1)),ch); add(place(rbox(.32,.075,.075,.036,'nylon'),(0,1.53,z-.07),(0,0,-1)),ch)
    else:
        z=surf(pi,1.33)[2]; add(place(rbox(.17,.3,.05,.022,'nylon',front='pack'),(0,1.335,z-.048),(0,.04,-1)),ch)
        for x in (-.12,.12): p=surf(pi+x*4.2,1.2); add(place(rbox(.08,.12,.035,.012,'nylon',front='pouch'),p+np.array(n(pi+x*4.2))*.042,n(pi+x*4.2)),ch)
    hip=tri[(np.abs(tri[:,:,0]).max(1)<.215)&(tri[:,:,1].min(1)>.75)&(tri[:,:,1].max(1)<1.2)]
    a=around(0,2*pi,.995,1.04,33,4,.014,'strap',mesh=hip,rim=.004,sm=5); add(a,{'hips':1}); p=surf(0,1.017,hip); add(place(rbox(.055,.045,.014,.005,'plastic'),p+[0,0,.022],(0,0,1)),{'hips':1})
    for t in (2.2,-2.35): p=surf(t,.985,hip); add(place(rbox(.095,.13,.05,.016,'nylon',front='pouch'),p+np.array(n(t))*.04,n(t)),{'hips':1})
    # knee pads, elbow pads, holster
    for s in (1,-1):
        S='L' if s>0 else 'R'; k=J[GN.index('shin'+S)]; leg=tri[(tri[:,:,1].max(1)<.75)&(tri[:,:,0].mean(1)*s>0)]
        th=np.linspace(-1.35,1.35,13)+s*.12;v=np.linspace(-.075,.07,9); O=np.zeros((13,9,3));D=np.zeros((13,9,3)); O[...,0]=k[0];O[...,2]=k[2];O[...,1]=k[1]-.005+v[None]; D[...,0]=np.sin(th)[:,None];D[...,2]=np.cos(th)[:,None]
        b=np.cos(np.linspace(-1.2,1.2,13))[:,None]*np.cos(np.linspace(-1.1,1.1,9))[None]; add(plate(leg,O,D,.006+.02*b,'pad',rim=.005,sm=6),{f'shin{S}':.55,f'thigh{S}':.45})
        e=J[GN.index('fore'+S)];w=J[GN.index('hand'+S)];u=J[GN.index('arm'+S)]; ax=(w-u)/np.linalg.norm(w-u); bk=e-(u+w)/2;bk/=np.linalg.norm(bk);sd=np.cross(ax,bk); arm=tri[(tri[:,:,0].mean(1)*s>.2)]
        th=np.linspace(-1.25,1.25,11);v=np.linspace(-.06,.06,7); O=e+ax*v[None,:,None]*np.ones((11,1,1)); D=(np.sin(th)[:,None]*sd+np.cos(th)[:,None]*bk)[:,None]*np.ones((1,7,1)); b=np.cos(np.linspace(-1.2,1.2,11))[:,None]*np.cos(np.linspace(-1.1,1.1,7))[None]
        q=plate(arm,O,D,.005+.012*b,'pad',rim=.004,sm=5); add(q,{f'fore{S}':.6,f'arm{S}':.4})
    t=-1.45; leg=tri[(tri[:,:,1].max(1)<1.0)&(tri[:,:,1].min(1)>.55)&(tri[:,:,0].mean(1)<0)]; k=J[GN.index('thighR')]; o=np.array([k[0]-.01,.80,k[2]+.02]); r=far(leg,[o],[np.array([np.sin(t),0,np.cos(t)])])[0]; p=o+np.array([np.sin(t),0,np.cos(t)])*(r+.026)
    add(place(rbox(.07,.19,.04,.012,'plastic'),p,(np.sin(t),0,np.cos(t)),(0,1,.12)),{'thighR':1}); add(place(rbox(.03,.085,.026,.008,'plastic'),p+[0,.12,-.03],(np.sin(t),0,np.cos(t)),(0,1,-.45)),{'thighR':1})
    # head
    c=np.array([0,1.715,.035]); hb={'head':1}
    def cap(rim,a,off,sw,n=36,m=11,lip=.004,fitted=False):
        th=np.linspace(0,2*pi,n+1); X=[]; ph=np.zeros((n+1,m)); 
        for i,t in enumerate(th): p0=np.arcsin(np.clip((rim(t)-c[1])/a[1],-1,1)); ph[i]=p0+(pi/2-p0)*np.linspace(0,1,m)
        D=np.stack([np.sin(th)[:,None]*np.cos(ph)*a[0],np.sin(ph)*a[1],np.cos(th)[:,None]*np.cos(ph)*a[2]],-1); L_=np.linalg.norm(D,axis=-1); D/=L_[...,None]; Rr=L_
        if fitted: r=np.nan_to_num(far(head,np.repeat(c[None],D.size//3,0),D.reshape(-1,3)),nan=0).reshape(L_.shape); Rr=np.where(r>0,r+off,L_); f_=np.linspace(0,1,m)[None]; Rr=np.maximum(smooth(Rr,5,False),r+off*.8)+.006*np.sin(np.pi*np.clip(f_*1.15,0,1)); Rr[-1]=Rr[0]; Rr[:,-1]=Rr[:,-1].mean()
        X=c+D*Rr[...,None]; r0=X[:,:1]; h_=r0-c; X=np.concatenate([c+h_*[.93,1,.93]+[0,-.001,0],c+h_*[.965,1,.965]+[0,-lip,0],r0+[0,-lip*.4,0],X],1); cap.rim=r0[:,0]; cap.th=th
        a_,b_=np.meshgrid(np.linspace(0,1,n+1),np.linspace(0,1,m+3),indexing='ij'); P,F,U=grid(X,np.stack([a_,b_],-1)); return facing(Part(P,F,U,sw),c)
    def shell(t,y,ax=(.112,.132,.138),lift=0):
        q=np.sqrt(max(0,1-(y/ax[1])**2)); p=np.array([np.sin(t)*q*ax[0],y,np.cos(t)*q*ax[2]]); n_=p/np.array(ax)**2; n_/=np.linalg.norm(n_); return c+p+n_*lift,n_
    if kind['hat']=='helmet':
        rim=lambda t:1.752+.0*np.cos(t)-(.052*np.clip(-np.cos(t),0,1)**1.5)-.004*np.sin(t)**2
        add(cap(rim,(.112,.132,.138),0,'helmet'),hb)
        p,m_=shell(0,.075,lift=.002); add(place(rbox(.05,.052,.014,.004,'plastic'),p,m_),hb); p,m_=shell(0,.079,lift=.012); add(place(rbox(.026,.03,.016,.004,'plastic'),p,m_),hb)
        for s in (1,-1): p,m_=shell(s*pi/2*1.06,.05,lift=.001); add(place(rbox(.1,.022,.014,.004,'plastic'),p,m_,(0,1,.12)),hb)
        p,m_=shell(pi,.075,lift=.0); add(place(rbox(.08,.045,.01,.002,'velcro'),p,m_),hb); p,m_=shell(pi,.02,lift=.008); add(place(rbox(.075,.05,.028,.008,'nylon'),p,m_),hb)
        for s in (1,-1): # chin strap
            pts=[c+np.array([s*.093,.03,.03]),c+np.array([s*.086,-.02,.036]),c+np.array([s*.074,-.075,.052])]; hh=head; q=[]
            for y,z in ((.03,.028),(.0,.032),(-.03,.038),(-.06,.05),(-.088,.066),(-.108,.085)):
                o=c+np.array([0,y,z]); r=far(hh,[o],[np.array([s,0,0.])])[0]; r=.05 if np.isnan(r) else r; q.append(o+[s*(r+.004),0,0])
            if kind.get('phones'): q=q[2:]
            q=np.array(q); add(tube(q,.0042,'strap',6),hb)
    if kind['hat']=='boonie':
        rim=lambda t:1.757-.012*np.clip(-np.cos(t),0,1)
        add(cap(rim,(.092,.108,.112),.008,'helmet',m=9,lip=.001,fitted=True),hb); th=np.linspace(0,2*pi,41); X=[]
        r_=lambda t:np.array([np.interp(t,cap.th,cap.rim[:,k]) for k in range(3)])
        for t in th:
            w=.06+.008*np.sin(2*t); dr=lambda f:-.028*f**1.4-.014*f*np.sin(t)**2+.007*np.sin(t*3+1)*f; q=r_(t); u=np.array([np.sin(t),0,np.cos(t)]); X.append([q-u*.004+[0,dr(f)+e,0]+u*w*f for f,e in ((0,.004),(.35,.004),(.7,.004),(1,.002),(1,-.002),(.7,-.001),(.35,-.001),(0,-.001))])
        X=np.array(X); a_,b_=np.meshgrid(np.linspace(0,1,41),np.linspace(0,.3,8),indexing='ij'); P,F,U=grid(X,np.stack([a_,b_],-1)); add(facing(Part(P,F,U,'helmet'),np.repeat(X.mean(1),8,0)),hb)
    if kind['hat']=='cap':
        rim=lambda t:1.752-.026*np.clip(-np.cos(t),0,1)-.006*np.sin(t)**2; add(cap(rim,(.09,.104,.112),.007,'helmet',m=9,lip=.001,fitted=True),hb); X=[]; r_=lambda t:np.array([np.interp(t%(2*pi),cap.th,cap.rim[:,k]) for k in range(3)])
        for t in np.linspace(-1.15,1.15,19):
            q=r_(t); L=.072*np.cos(t*1.25)**.55; X.append([q+[0,.003+e-.9*q[0]**2*f-.014*f,L*f-.004] for f,e in ((0,.002),(.35,.003),(.7,.003),(1,.001),(1,-.002),(.7,-.001),(.35,-.001),(0,-.002))])
        X=np.array(X); a_,b_=np.meshgrid(np.linspace(0,.5,19),np.linspace(0,.3,8),indexing='ij'); P,F,U=grid(X,np.stack([a_,b_],-1)); add(facing(Part(P,F,U,'helmet'),np.repeat(X.mean(1),8,0)),hb)
    if kind.get('phones'):
        for s in (1,-1):
            o=c+np.array([0,-.012,-.005]); r=far(head,[o],[np.array([s,0,0.])])[0]; add(place(rbox(.062,.078,.03,.014,'plastic'),o+[s*(r+.008),0,0],(s,0,.05)),hb); add(place(rbox(.045,.06,.02,.01,'plastic'),o+[s*(r+.026),0,0],(s,0,.05)),hb)
        o=c+np.array([.0,-.03,.0]); add(tube([c+[.096,-.035,.02],c+[.09,-.06,.06],c+[.06,-.072,.098],c+[.035,-.072,.108]],[.003,.003,.003,.0065],'plastic',6),hb)
    if kind.get('glass'):
        th=np.linspace(-1.02,1.02,23); v=np.linspace(0,1,6); O=np.zeros((23,6,3));D=np.zeros((23,6,3)); g=c+np.array([0,-.004,-.02]); O[:]=g; lo=-.021+.018*np.exp(-(th/.15)**2)+.012*np.clip(abs(th)-.62,0,1)*1.6;hi=.0145
        O[...,1]+=lo[:,None]+(hi-lo[:,None])*v[None]; D[...,0]=np.sin(th)[:,None];D[...,2]=np.cos(th)[:,None]; R=np.nan_to_num(far(head,O.reshape(-1,3),D.reshape(-1,3)),nan=.09).reshape(23,6)
        el=1/np.sqrt((np.sin(th)/.094)**2+(np.cos(th)/.132)**2)[:,None]; R=np.maximum(R.max(1,keepdims=True)*.55+R*.45+.007,el); R=np.maximum(smooth(R,3),R); X=O+D*R[...,None]; a_,b_=np.meshgrid(np.linspace(0,1,23),v,indexing='ij'); P,F,U=grid(X,np.stack([a_,b_],-1)); add(facing(Part(P,F,U,'lens'),g),hb)
        X=np.stack([O[:,5]+D[:,5]*(R[:,5]-.003)[:,None],O[:,5]+D[:,5]*(R[:,5]+.002)[:,None]+[0,.004,0],O[:,5]+D[:,5]*(R[:,5]+.002)[:,None]+[0,-.002,0]],1); a_,b_=np.meshgrid(np.linspace(0,1,23),np.linspace(0,1,3),indexing='ij'); P,F,U=grid(X,np.stack([a_,b_],-1)); add(facing(Part(P,F,U,'plastic'),g),hb)
    if not kind.get('scarf'):
        # dark undershirt collar, so nobody can look down the neck hole
        th_=np.linspace(0,2*pi,29); ys=[1.548,1.53,1.505,1.462]; Dc=np.stack([np.sin(th_),0*th_,np.cos(th_)],-1); X=[]
        for y_,zc,ex,ell in zip(ys,(.026,.022,.018,.012),(.0035,.0045,.009,0),(0,0,0,1)):
            O_=np.repeat(np.array([[0,y_,zc]]),29,0); r_=np.nan_to_num(far(head,O_,Dc),nan=0); r_=np.where((r_>.03)&(r_<.095),r_,.064); r_=np.convolve(np.r_[r_[-4:-1],r_,r_[1:4]],np.ones(7)/7,'valid')+ex
            if ell: r_=1/np.sqrt((np.sin(th_)/.118)**2+(np.cos(th_)/.098)**2)
            X.append(O_+Dc*r_[:,None])
        X=np.stack(X,1); a_,b_=np.meshgrid(np.linspace(0,1,29),np.linspace(0,1,4),indexing='ij'); P,F,U=grid(X,np.stack([a_,b_],-1)); add(facing(Part(P,F,U,'velcro'),np.array([0,1.5,.02])),{'neck':.45,'chest':.55})
    if kind.get('scarf'):
        th=np.linspace(0,2*pi,41); m=13; v=np.linspace(0,1,m); O=np.zeros((41,m,3));D=np.zeros((41,m,3)); O[...,2]=.035; bd=tri
        for i,t in enumerate(th): O[i,:,1]=1.50+.015*np.cos(t)*-1+(.115+.02*np.cos(t)*0)*v; D[i,:,0]=np.sin(t);D[i,:,2]=np.cos(t)
        nk=np.concatenate([head,tri[(np.abs(tri[:,:,0]).max(1)<.16)&(tri[:,:,1].min(1)>1.4)]]); R=np.nan_to_num(far(nk,O.reshape(-1,3),D.reshape(-1,3)),nan=.09).reshape(41,m); R=smooth(np.minimum(R,.125),4); base=.075+.03*np.cos(th)[:,None]*.6; R=np.maximum(np.minimum(R,.115),base)
        rng=np.random.default_rng(4); fold=sum(.0055/k**.6*np.sin(th[:,None]*[1,2,3,5][k-1]*1.0+v[None]*(9+6*k)+rng.uniform(0,6)) for k in range(1,5)); env=np.sin(np.pi*np.clip(v,0,1))**.45; R=R+(.012+.016*env)[None]+fold*env[None]; R[-1]=R[0]
        X=O+D*R[...,None]; X[:,0]=X[:,0]*[.9,1,.9]; X[:,-1]=O[:,-1]+D[:,-1]*(R[:,-1]-.012)[:,None]; a_,b_=np.meshgrid(np.linspace(0,1,41),v,indexing='ij'); P,F,U=grid(X,np.stack([a_,b_],-1)); add(facing(Part(P,F,U,'scarf'),np.array([0,1.55,.035])),{'neck':.5,'chest':.5})
    return out
