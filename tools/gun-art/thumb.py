import numpy as np, itertools
from body import *
P=person('caucasian',.65,.3); R=[[1.0,1.35,.9],[1.1,1.35,.9],[1.15,1.35,.9],[1.2,1.35,.9]]; s='R'
wr=joint(P,'wrist.R____head'); kn=np.array([joint(P,f'finger{f}-1.R____head') for f in range(2,6)]); al=kn.mean(0)-wr; al/=np.linalg.norm(al); ac=kn[3]-kn[0]; ac-=al*(ac@al); ac/=np.linalg.norm(ac); Q0,_,_=curl(P,s,R,(0,0,0)); dom=np.isin(W.argmax(1),[BI[f'finger{f}-3.{s}'] for f in range(2,6)]); n=np.cross(al,ac); n=n if n@(Q0[dom].mean(0)-P[dom].mean(0))>0 else -n
u=1.8/(P[:13380,1].max()-P[:13380,1].min()); c=kn.mean(0)+al*.0105/u+n*.0325/u; tip=np.isin(W.argmax(1),[BI['finger1-3.R']]); mid=np.isin(W.argmax(1),[BI['finger1-2.R']])
loc=lambda q:np.array([(q-c)@al,(q-c)@ac,(q-c)@n])*u*100
ix=np.where(np.isin(W.argmax(1),[BI[f'finger{f}-2.{s}'] for f in (2,)]))[0]; print('index finger middle',loc(Q0[ix].mean(0)).round(1)); best=[]
import body
for a,b,d in itertools.product(np.linspace(.4,2.0,9),np.linspace(-1.5,.3,10),np.linspace(-1.3,.2,7)):
    M=curl(P,s,R,(a,b,d))[0]; t=loc(M[tip].mean(0)); m=loc(M[mid].mean(0)); best.append((np.linalg.norm(t-np.array([0.6,-4.2,2.6]))+.35*np.linalg.norm(m-np.array([-2.2,-4.0,1.2]))+.5*(abs(a)+abs(b)+abs(d)),a,b,d,t.round(1),m.round(1)))
best.sort(key=lambda x:x[0]); print('now',loc(curl(P,s,R,(.35,.45,.35))[0][tip].mean(0)).round(1)); [print([np.round(q,2) if np.ndim(q)==0 else q for q in b]) for b in best[:5]]
