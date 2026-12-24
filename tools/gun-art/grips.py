# Works out where each soldier's closed hands hold something, and writes it into the soldier files
import sys, json, struct, numpy as np
from body import *; from soldier import KINDS
np.set_printoptions(precision=3,suppress=True)
for name in sys.argv[1:]:
    K=KINDS[name]; P=person(K['race'],K.get('muscle',.65),K['height'],age='young'); R=CURL; Q,_,_=curl(P,'R',R,THUMB); Q,_,_=curl(Q,'L',R,THUMB); sh=fit(Q,'proxies/shoes_shoes02.pack'); k=1.80/(P[:13380,1].max()-P[:13380,1].min()); y0=sh['P'][:,1].min(); S=lambda p:(p-[0,y0,0])*k; out={}
    for s in 'RL':
        wr=joint(P,f'wrist.{s}____head'); kn=np.array([joint(P,f'finger{f}-1.{s}____head') for f in range(2,6)]); al=kn.mean(0)-wr; al/=np.linalg.norm(al); ac=kn[3]-kn[0]; ac-=al*(ac@al); ac/=np.linalg.norm(ac)
        t0=np.mean([joint(P,f'finger{f}-3.{s}____tail') for f in range(2,6)],0); mid=np.mean([joint(P,f'finger{f}-2.{s}____head') for f in range(2,6)],0)
        dom=np.isin(W.argmax(1),[BI[f'finger{f}-3.{s}'] for f in range(2,6)]); a,b=P[dom].mean(0),Q[dom].mean(0); d=b-a; n=np.cross(al,ac); n=n if n@d>0 else -n; m=np.isin(W.argmax(1),[BI[f'finger{f}-{j}.{s}'] for f in range(2,6) for j in(1,2,3)]); c=Q[m].mean(0)
        kk=kn.mean(0); print(name,s,'fingers move along palm',round(float(d@n)/np.linalg.norm(d),2),'curl middle from knuckles: along',round(float((c-kk)@al*k),4),'palm',round(float((c-kk)@n*k),4)); out[s]=dict(c=S(c).round(5).tolist(),k=S(kk).round(5).tolist(),a=ac.round(5).tolist(),n=n.round(5).tolist(),f=al.round(5).tolist())
    f=f'out/{name}.bin'; b=open(f,'rb').read(); n=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+n]); h['grip']=out; hd=json.dumps(h).encode(); hd+=b' '*((-len(hd)-4)%4); open(f,'wb').write(struct.pack('<I',len(hd))+hd+b[4+n:]); print({g:h['rest'][i] for i,g in enumerate(h['bones']) if g in('armR','foreR','handR','handL','head','neck','chest')})
