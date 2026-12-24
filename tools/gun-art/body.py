# A person: shape the CC0 body, fit clothes to it, boil 163 bones down to a small game skeleton
import mh, numpy as np
BM,B,*_=mh.pack('base.pack'); TM,TA,*_=mh.pack('targets.pack'); T=TM['targets']
P0=B['positions'].reshape(-1,3).astype(np.float64); FV=B['faceVerts'].reshape(-1,4).astype(int); FU=B['faceUVs'].reshape(-1,4).astype(int); UV=B['uvs'].reshape(-1,2)
def tgt(k):
    o,c,s=T[k][:3]; i=np.cumsum(TA['idx'][o:o+c].astype(np.int64)); d=np.zeros((c,3))
    for n,ax in enumerate('xyz'):
        r=(TA[ax+'lo'][o:o+c].astype(np.uint16)|(TA[ax+'hi'][o:o+c].astype(np.uint16)<<8)).astype(np.int16).astype(np.int64); d[:,n]=np.cumsum(r).astype(np.int16)*s
    return i,d
def shape(w):
    P=P0.copy()
    for k,v in w.items():
        i,d=tgt(k); P[i]+=d*v
    return P
def person(race='caucasian',muscle=.6,height=.25,extra={},age='young'):
    m,a=muscle,1-muscle; w={f'macrodetails/{race}-male-{age}':1,f'macrodetails/universal-male-{age}-maxmuscle-averageweight':m,f'macrodetails/universal-male-{age}-averagemuscle-averageweight':a,
      f'macrodetails/proportions/male-{age}-maxmuscle-averageweight-idealproportions':.6*m,f'macrodetails/proportions/male-{age}-averagemuscle-averageweight-idealproportions':.6*a,
      f'macrodetails/height/male-{age}-averagemuscle-averageweight-maxheight':height*a,f'macrodetails/height/male-{age}-maxmuscle-averageweight-maxheight':height*m,**extra}
    return shape(w)
# ---- skeleton
BN=[b['name'] for b in BM['bones']]; PAR={b['name']:b['parent'] for b in BM['bones']}; BI={n:i for i,n in enumerate(BN)}
def joint(P,n): return P[BM['joints'][n]].mean(0)
W=np.zeros((len(P0),len(BN)));  # dense is fine
for v in range(len(P0)):
    s=slice(B['wOff'][v],B['wOff'][v+1]); W[v,B['wBone'][s]]=B['wVal'][s]
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
BONES=[('hips',None,'root'),('spine','hips','spine04'),('chest','spine','spine02'),('neck','chest','neck01'),('head','neck','head')]
for s in 'LR': BONES+=[(f'clav{s}','chest',f'clavicle.{s}'),(f'arm{s}',f'clav{s}',f'upperarm01.{s}'),(f'fore{s}',f'arm{s}',f'lowerarm01.{s}'),(f'hand{s}',f'fore{s}',f'wrist.{s}'),(f'thigh{s}','hips',f'upperleg01.{s}'),(f'shin{s}',f'thigh{s}',f'lowerleg01.{s}'),(f'foot{s}',f'shin{s}',f'foot.{s}'),(f'toe{s}',f'foot{s}',f'toe1-1.{s}')]
GN=[b[0] for b in BONES]; SRC={b[2]:b[0] for b in BONES}; SRC.update({'spine05':'hips','spine03':'spine','spine01':'chest','breast.L':'chest','breast.R':'chest','neck02':'neck','neck03':'neck','pelvis.L':'hips','pelvis.R':'hips'})
def game(n):
    if n.startswith('toe'): return 'toe'+n[-1]
    while n:
        if n in SRC: return SRC[n]
        n=PAR[n]
    return 'hips'
GM=np.zeros((len(BN),len(GN)))
for n in BN: GM[BI[n],GN.index(game(n))]=1
GW=W@GM
def skel(P): return np.array([joint(P,b[2]+'____head') for b in BONES])
# ---- curl the fingers with the original bones, then they are baked into the hand
def rot(ax,a):
    ax=ax/np.linalg.norm(ax); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def curl(P,side,ang,thumb=(0,0,0),spread=0):
    # ang[f][j]: bend of finger f (0 index .. 3 little) at joint j, radians
    Q=P.copy(); M={}
    wr=joint(P,f'wrist.{side}____head'); kn=[joint(P,f'finger{f}-1.{side}____head') for f in range(2,6)]
    along=np.mean(kn,0)-wr; across=kn[3]-kn[0]; palm=np.cross(along,across); 
    def mat(R,c): m=np.eye(4); m[:3,:3]=R; m[:3,3]=c-R@c; return m
    pn=palm/np.linalg.norm(palm); al_=along/np.linalg.norm(along); ac_=np.cross(pn,al_); P0=P; P=P.copy()
    # thicker, like in a glove: every finger grows away from its own bones
    for f in range(1,6):
        for j in range(1,4):
            n=f'finger{f}-{j}.{side}'; c=joint(P0,n+'____head'); t=joint(P0,n+'____tail'); d=t-c; L_=np.linalg.norm(d); d/=L_; w1=W[:,BI[n]]; on_=np.where(w1>1e-4)[0]; v=P0[on_]-c; r=v-(v@d)[:,None]*d; gk=(.24 if f>1 else .16)*np.clip((v@d)/L_*2.2+.25 if j==1 else 1,0,1); rs=(r@ac_)[:,None]*ac_; P[on_]+=(r-rs)*(w1[on_]*gk)[:,None]+rs*(w1[on_]*gk*(2.05 if f>1 else 1))[:,None]
    splay=[0]*6
    for f in range(2,6): d=joint(P0,f'finger{f}-3.{side}____tail')-joint(P0,f'finger{f}-1.{side}____head'); splay[f]=np.arctan2(d@ac_,d@al_)
    for f in range(1,6):
        cur=np.eye(4)
        if f>1: cur=mat(rot(pn,-splay[f]*1.12),joint(P0,f'finger{f}-1.{side}____head'))
        for j in range(1,4):
            n=f'finger{f}-{j}.{side}'; c=joint(P0,n+'____head')
            if f==1:
                d=joint(P0,n+'____tail')-c; ax=np.cross(d,palm) if j>1 else along; a=thumb[j-1]
            else: ax=across; a=ang[f-2][j-1]
            cur=cur@mat(rot(ax,a*(-1 if side=='L' else 1)),c); M[BI[n]]=cur
    ids=[i for i in M]; w=W[:,ids]; s=w.sum(1); on=np.where(s>1e-6)[0]
    H=np.c_[P,np.ones(len(P))]; out=P[on]*(1-s[on])[:,None]
    for k,i in enumerate(ids): out+=w[on,k][:,None]*(H[on]@M[i].T)[:,:3]
    Q[on]=out; return Q,palm/np.linalg.norm(palm),along/np.linalg.norm(along)
CURL=[[1.08,1.45,1.0],[1.16,1.45,1.0],[1.2,1.45,1.0],[1.24,1.45,1.0]]; THUMB=(1.7,-.5,-.25)
def fit(P,f):
    m,a,*_=mh.pack(f); r=a['refs'].reshape(-1,3).astype(int); w=a['weights'].reshape(-1,3); o=a['offsets'].reshape(-1,3).astype(float); s=m['scale']
    k=[abs(P[s[i][0]][i]-P[s[i][1]][i])/s[i][2] for i in range(3)] if s else [1,1,1]
    q=(P[r]*w[:,:,None]).sum(1)+o*k; g=np.clip((GW[r]*np.clip(w,0,None)[:,:,None]).sum(1),0,None); g/=np.maximum(g.sum(1,keepdims=True),1e-9)
    return dict(P=q,F=a['faceVerts'].reshape(-1,4).astype(int),U=a['faceUVs'].reshape(-1,4).astype(int),uv=a['uvs'].reshape(-1,2).astype(float),W=g,dele=a['deleteVerts'].astype(int))
def normals(P,F):
    n=np.cross(P[F[:,2]]-P[F[:,0]],P[F[:,3]]-P[F[:,1]]); N=np.zeros_like(P)
    for i in range(4): np.add.at(N,F[:,i],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
