# Cleans the light, and packs the map for the phone: map.bin.z (deflate), light.webp, probes inside the header file
import numpy as np, json, struct, zlib
from PIL import Image
Z=np.load('map.npz'); AT=1024; E=np.fromfile('light.f32','<f4').reshape(AT,AT,3); bad=np.fromfile('bad.f32','<f4').reshape(AT,AT); out=np.zeros_like(E); K=[.25,.5,.25]
def blur(a,w):
    def one(x,ax):
        n=x.shape[ax]
        if n<2: return x
        p=np.concatenate([np.take(x,[0],ax),x,np.take(x,[n-1],ax)],ax); return .25*np.take(p,range(0,n),ax)+.5*np.take(p,range(1,n+1),ax)+.25*np.take(p,range(2,n+2),ax)
    q=one(one(a*w[...,None],0),1); s=one(one(w,0),1); return q,s
for x,y,w,h in Z['rect']:
    a=E[y:y+h,x:x+w]; g=(bad[y:y+h,x:x+w]<.35).astype(np.float32); 
    if g.any() and not g.all():
        a=a.copy(); k=0
        while not g.all() and k<40: q,s=blur(a,g); m=(g==0)&(s>1e-4); a[m]=q[m]/s[m][...,None]; g[m]=1; k+=1
    if w>3 and h>1: q,s=blur(a,np.ones((h,w),np.float32)); a=q/s[...,None]
    out[y:y+h,x:x+w]=a; # one dot of padding on the far edges
    if x+w<AT: out[y:y+h,x+w]=a[:,-1]
    if y+h<AT: out[y+h,x:x+w]=a[-1]
print('light: middle %.3f bright %.3f max %.2f'%(np.median(out[out>0]),np.quantile(out[out>0],.99),out.max()))
Image.fromarray((np.sqrt(np.clip(out/4,0,1))*255+.5).astype(np.uint8)).save('out/light.webp',quality=90,method=6)
pos,nor,uv,lm,lay,tin,glo,idx=[Z[k] for k in('pos','nor','uv','lm','lay','tin','glo','idx')]
# split into squares so a phone only draws what is in front of it
c=pos[idx].mean(1); far=(np.abs(c[:,0])>62)|(np.abs(c[:,2])>62)|(np.abs(pos[idx]).max((1,2))>80); cell=(np.floor((c[:,0]+30)/12).clip(-1,5)+1)*8+np.floor((c[:,2]+32)/12.5).clip(-1,4)+1; cell[far]=99; V=[];I=[];H=[];v0=i0=0; st=1/400
for k in np.unique(cell):
    t=idx[cell==k]; u,inv=np.unique(t,return_inverse=True); 
    if len(u)>65535: raise SystemExit('square too big')
    s=st if k!=99 else 1/100; off=np.round((uv[u].min(0)+uv[u].max(0))/2); w=np.zeros(len(u),np.dtype([('p','<i2',3),('l','u1'),('g','u1'),('n','i1',4),('c','u1',4),('u','<f2',2),('m','<u2',2)])); w['p']=np.round(pos[u]/s); w['l']=lay[u]; w['g']=np.clip(glo[u]*20,0,255); w['n'][:,:3]=np.round(nor[u]*127); w['c'][:,:3]=np.round(np.clip(tin[u],0,1)*255); w['u']=uv[u]-off*0; w['m']=np.round(lm[u]*65535); lo,hi=pos[u].min(0),pos[u].max(0)
    H.append(dict(v=v0,n=len(u),i=i0,c=int(t.size),s=s,lo=[round(float(a),2) for a in lo],hi=[round(float(a),2) for a in hi])); V.append(w.tobytes()); I.append(inv.reshape(-1).astype('<u2').tobytes()); v0+=len(u); i0+=t.size
G=json.load(open('probe.json')); P=np.fromfile('probe.f32','<f4').reshape(len(G['ys']),G['nz'],G['nx'],19); val=P[...,18]/2<.3; q=P[...,:18].copy(); 
from scipy import ndimage as nd
_,ii=nd.distance_transform_edt(~val,sampling=(2.5,1,1),return_indices=True); q=q[ii[0],ii[1],ii[2]]; pb=(np.sqrt(np.clip(q/4,0,1))*255+.5).astype(np.uint8)
DQ=Z['dq']; ex=[]; lost=0
for o,u,v in DQ:
    n=np.cross(u,v);n/=np.linalg.norm(n);c=o+(u+v)/2; r=c-Z['p0']; es,et=Z['ps'],Z['pt']; a=(r*es).sum(1)/(es**2).sum(1);b=(r*et).sum(1)/(et**2).sum(1); d=np.abs((r*Z['pn']).sum(1)); ok=Z['flat']&(a>=0)&(a<=1)&(b>=0)&(b<=1)&(d<.12)&((Z['pn']@n)>.9)
    if not ok.any(): # on something round: take the light of the nearest dot that looks the same way
        T=Z['tex']; k=np.where((T[:,3:6]@n)>.8)[0]; k=k[np.argmin(((T[k,:3]-c)**2).sum(1))]; far=np.linalg.norm(T[k,:3]-c); lost+=far>.35; t=int(T[k,6]); ex.append([(t%AT+.5)/AT,(t//AT+.5)/AT,0,0,0,0]); continue
    i=np.where(ok)[0][np.argmin(d[ok])]; x,y,w,h=Z['rect'][i]; sw=Z['sw'][i]
    def lmat(p):
        q=p-Z['p0'][i]; s_=np.clip(q@es[i]/(es[i]@es[i]),0,1);t_=np.clip(q@et[i]/(et[i]@et[i]),0,1); W_,H_=(h,w) if sw else (w,h); lu,lv=.5+s_*(W_-1),.5+t_*(H_-1); 
        if sw: lu,lv=lv,lu
        return np.array([(x+lu)/AT,(y+lv)/AT])
    a0,a1,a2=lmat(o),lmat(o+u),lmat(o+v); ex.append([*a0,*(a1-a0),*(a2-a0)])
print('painted words without a wall',lost); dq=np.concatenate([DQ.reshape(-1,9),np.array(ex)],1).astype('<f4')
head=json.dumps(dict(chunks=H,verts=v0,index=i0,probe=G,dec=[int(a) for a in Z['dk']]),separators=(',',':')).encode(); head+=b' '*(-len(head)%4)
raw=struct.pack('<I',len(head))+head+b''.join(V)+b''.join(I)+(b'\0\0' if i0%2 else b'')+dq.tobytes()+pb.tobytes(); z=zlib.compress(raw,9); open('out/map.bin','wb').write(z); print('squares',len(H),'corners',v0,'triangles',i0//3,'raw',len(raw),'packed',len(z))
