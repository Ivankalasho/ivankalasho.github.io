# Put one soldier together: mesh, one picture atlas (color, bumps, shine), shadows baked in, small game file
import sys, json, struct, subprocess, numpy as np
from PIL import Image
from scipy import ndimage as nd
from body import *; import gear
TX='tex/'; AT=2048
def img(f,s=None):
    i=Image.open(TX+f).convert('RGB'); i=i.resize((s,s),Image.LANCZOS) if s else i; return np.asarray(i).astype(np.float32)/255
# ---- noise that lives in the space round the soldier, so patterns run straight across the seams
def hsh(i,j,k,s): n=(i*374761393+j*668265263+k*2147483647+s*1274126177)&0xffffffff; n=((n^(n>>13))*1274126177)&0xffffffff; return ((n^(n>>16))&0xffff)/65535.
def noise(p,s=0):
    i=np.floor(p).astype(np.int64); f=p-i; f=f*f*(3-2*f); o=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): o=o+hsh(i[...,0]+a,i[...,1]+b,i[...,2]+c,s)*np.where(a,f[...,0],1-f[...,0])*np.where(b,f[...,1],1-f[...,1])*np.where(c,f[...,2],1-f[...,2])
    return o
def fbm(p,n=4,s=0): return sum(noise(p*2.03**k,s+k)*.5**k for k in range(n))/sum(.5**k for k in range(n))
hexc=lambda h:np.array([h>>16&255,h>>8&255,h&255],np.float32)/255
def camo(p,pal):
    q=p*np.array([9,17,9]); w=(fbm(q*.8,2,50)[...,None]-.5)*2.2; c=np.broadcast_to(hexc(pal[0]),p.shape).copy()
    for k,(f,t) in enumerate(((1.,.53),(1.35,.56),(1.9,.60),(3.1,.655))):
        if k+1<len(pal): n=fbm(q*f+w+k*13.7,3,k*7); m=np.clip((n-t)/.012,0,1)[...,None]; c=c*(1-m)+hexc(pal[k+1])*m
    return c
KINDS={
 'green':dict(race='caucasian',skin='skin_young_caucasian_male',eyes='eyes_brown.png',hat='helmet',glass=1,phones=1,beard=.35,camo=[0x77775a,0x4d5a38,0x5a4630,0x2b2e22,0x9a9070],gear=0x5b5f46,plastic=0x23241f,glove=0x66644f,boot=(.8,.72,.55),height=.3),
 'tan':dict(race='caucasian',skin='skin_middleage_caucasian_male',eyes='eyes_blue.png',hat='cap',glass=1,scarf=1,phones=1,beard=.7,camo=[0xb09a77,0x8f7a58,0xc4b394,0x6e5b41],gear=0x8d7a5b,plastic=0x2d2a24,glove=0x8f7d5e,boot=(1.35,1.1,.8),scarfc=(0xa89468,0x3a3226),height=.25),
 'grey':dict(race='asian',skin='skin_young_asian_male',eyes='eyes_brown.png',hat='helmet',mask=0x1d1f22,glass=0,phones=1,pack=1,camo=[0x7d8286,0x565b60,0x9ea3a6,0x34383c],gear=0x3b3f44,plastic=0x1b1c1e,glove=0x474b50,boot=(.5,.5,.52),height=.3),
 'black':dict(race='african',skin='skin_young_african_male',eyes='eyes_brown.png',hat='cap',phones=1,glass=1,beard=.55,hair=[.03,.025,.02],camo=[0x2a2c30,0x22242a,0x30333a],gear=0x1d1f22,plastic=0x131415,glove=0x35373b,boot=(.42,.42,.44),height=.35),
 'blue':dict(race='caucasian',skin='skin_young_caucasian_male2',eyes='eyes_green.png',hat='helmet',mask=0x2a3440,glass=1,phones=0,camo=[0x44566b,0x2c3a4d,0x74859a,0x1c2532],gear=0x2e3947,plastic=0x171a1e,glove=0x3c4653,boot=(.45,.47,.5),height=.2),
 'olive':dict(race='african',skin='skin_middleage_african_male',eyes='eyes_brown.png',hat='boonie',scarf=1,phones=0,pack=1,camo=[0x5f6240,0x565938,0x6a6c49],gear=0x4a4a33,plastic=0x20211c,glove=0x5a5a44,boot=(.75,.66,.5),scarfc=(0x55583b,0x55583b),height=.3)}
SW=dict(molle=(512,512),molle2=(256,256),nylon=(256,256),pouch=(256,384),admin=(256,160),pack=(320,448),pad=(256,256),plastic=(128,128),velcro=(128,96),helmet=(512,384),lens=(96,64),scarf=(512,256),strap=(256,96),eye=(128,128))
SW['neck']=(256,128);SW['mouth']=(32,32)
def layout():
    # shelves in the lower half of the picture
    r={};x=0;y=1024;h=0
    for k,(w,q) in sorted(SW.items(),key=lambda e:-e[1][1]):
        if x+w>AT: x=0;y+=h+0;h=0
        r[k]=(x,y,w,q);x+=w;h=max(h,q)
    assert y+h<=AT,(y+h); return r
def hswatch(k,w,h):
    # height map (0..1) and brightness for each kind of cloth or plastic
    yy,xx=np.mgrid[0:h,0:w].astype(np.float32); rg=np.random.default_rng(len(k)*7+w); wv=.5+.25*np.sin(xx*np.pi/1.5)*np.cos(yy*np.pi/1.5)+rg.random((h,w))*.25; H=wv*.12; L=np.ones((h,w),np.float32)*(.93+.14*nd.gaussian_filter(rg.random((h,w)),1.2)/.5*.5)
    def box(x0,y0,x1,y1,up,soft=1.5): m=np.zeros((h,w),np.float32); m[int(y0*h):int(y1*h),int(x0*w):int(x1*w)]=1; return nd.gaussian_filter(m,soft)*up
    def stitch(x0,y0,x1,y1): 
        n=int(max(abs(x1-x0)*w,abs(y1-y0)*h)/7)
        for i in range(n):
            if i%2: continue
            a,b=i/n,(i+1.1)/n; X=np.linspace((x0+(x1-x0)*a)*w,(x0+(x1-x0)*b)*w,9);Y=np.linspace((y0+(y1-y0)*a)*h,(y0+(y1-y0)*b)*h,9); xi=np.clip(X.astype(int),0,w-1);yi=np.clip(Y.astype(int),0,h-1); H[yi,xi]-=.25; L[yi,xi]*=1.22
    fr=lambda x0,y0,x1,y1:[stitch(x0,y0,x1,y0),stitch(x0,y1,x1,y1),stitch(x0,y0,x0,y1),stitch(x1,y0,x1,y1)]
    if k in('molle','molle2'):
        web=np.zeros((h,w),np.float32); n=8 if k=='molle' else 4; c=9 if k=='molle' else 5
        for i in range(n):
            y=.05+i*(.92/n); b=box(.02,y,.98,y+.5/n,.9,1); H+=b; web=np.maximum(web,b/.9)-.0
            L*=1-.3*box(.02,y+.5/n,.98,y+.5/n+.014,1,1.2)
            for j in range(c+1): x=.02+j*.96/c; stitch(x,y,x,y+.5/n); stitch(x+.006,y,x+.006,y+.5/n)
        L*=.84+.30*web
    elif k=='pouch':
        H+=box(.06,.02,.94,.42,.5,2); fr(.09,.04,.91,.40); H+=box(.38,.0,.62,.62,.45,1.5); L*=1-.16*(box(.38,.0,.62,.62,1)>.5); H+=box(.34,.46,.66,.56,.9,2); L*=1-.45*(box(.34,.46,.66,.56,1)>.5); fr(.05,.05,.95,.97)
        for y in (.68,.82): H+=box(.03,y,.97,y+.07,.35); 
    elif k=='admin': H+=box(.03,.06,.97,.30,.4,2);fr(.04,.08,.96,.94);H+=box(.1,.42,.9,.86,.25,1);L*=1-.2*(box(.1,.42,.9,.86,1)>.5)
    elif k=='pack':
        fr(.05,.04,.95,.96);H+=box(.1,.08,.9,.4,.4,3);fr(.12,.1,.88,.38);H+=box(.2,.0,.27,1,.5);H+=box(.73,.0,.80,1,.5)
        for y in (.5,.62,.74,.86): H+=box(.08,y,.92,y+.05,.35)
        zip_=np.abs(yy/h-.44)<.008; H[zip_]+=.4*((xx[zip_].astype(int)//3)%2); L[zip_]*=.5
    elif k=='strap': H=wv*.1+.12*np.sin(yy*np.pi/2.2)**2; stitch(.0,.1,1,.1);stitch(0,.9,1,.9)
    elif k=='pad': 
        d=np.hypot(xx/w-.5,yy/h-.5); H=np.ones((h,w),np.float32)*.3; H+=nd.gaussian_filter((d<.36).astype(np.float32),3)*.9; 
        for i in range(-2,3): H-=box(.24,.5+i*.09-.012,.76,.5+i*.09+.012,.5,1.5)
        L=np.where(d<.4,.75,1)*(.9+.2*nd.gaussian_filter(rg.random((h,w)),2)); L*=1+.5*np.clip(nd.gaussian_filter(rg.random((h,w)),(1,5))-.56,0,1)*4*(d<.36)
    elif k in('plastic','lens'): H=nd.gaussian_filter(rg.random((h,w)),.8)*(.12 if k=='plastic' else 0); L=np.ones((h,w),np.float32)*(.92+.16*nd.gaussian_filter(rg.random((h,w)),3))
    elif k=='velcro': H=rg.random((h,w))*.6
    elif k=='helmet': H=wv*.08+.12*nd.gaussian_filter(rg.random((h,w)),6)*6; 
    elif k=='scarf': H=wv*.35+nd.gaussian_filter(rg.random((h,w)),(3,9))*3
    return H.astype(np.float32),L.astype(np.float32)
def gloves(P,Q,S,pm,g,K,c,ht,ro):
    # a tactical glove: knit back, leather palm and fingertips, rubber knuckles, stitched seams at every joint, a strap at the wrist
    from scipy.spatial import cKDTree
    q=pm[g]; hv=np.where(np.isin(GW[:13380].argmax(1),[GN.index(n) for n in('handL','handR','foreL','foreR')]))[0]; QS=S(Q)[hv]; PS=S(P)[hv]; d,i=cKDTree(QS).query(q,k=4); w=1/(d+2e-4)**2; w/=w.sum(1,keepdims=True); r=(PS[i]*w[...,None]).sum(1)
    base=hexc(K['glove']); dark=base*.34+np.array([.012,.012,.012]); rub=np.array([.035,.036,.038],np.float32)
    knit=noise(r*900,3); tone=noise(r*60,4); col=base[None]*(.80+.22*knit+.16*tone)[:,None]; h=knit*.35; rg_=np.full(len(q),.92,np.float32)
    for s in 'RL':
        j_=lambda n:S(joint(P,n)[None])[0]; wr=j_(f'wrist.{s}____head'); kn=[j_(f'finger{f}-1.{s}____head') for f in range(2,6)]; al=np.mean(kn,0)-wr; hl=np.linalg.norm(al); al/=hl; ac=kn[3]-kn[0]; ac-=al*(ac@al); aw=np.linalg.norm(ac); ac/=aw; pn=np.cross(al,ac); me_=np.linalg.norm(r-(wr+al*hl*.6),axis=1)<.16
        # which side is the palm: the fingers bend that way
        tip=S(joint(P,f'finger3-3.{s}____tail')[None])[0]; dom=np.isin(W[:13380].argmax(1),[BI[f'finger3-3.{s}']]); mv=(S(Q)[:13380][dom].mean(0)-S(P)[:13380][dom].mean(0)); pn=pn if pn@mv>0 else -pn
        v=r-wr; u=v@al; x=v@ac; best=np.full(len(q),1e9); at=np.zeros(len(q)); jn=np.zeros(len(q),int); fg=np.zeros(len(q),int); sidep=np.zeros(len(q))
        for f in range(1,6):
            for j in range(1,4):
                a_=j_(f'finger{f}-{j}.{s}____head'); b_=j_(f'finger{f}-{j}.{s}____tail'); e=b_-a_; L=np.linalg.norm(e); e/=L; p=r-a_; t_=np.clip(p@e,0,L); o=p-t_[:,None]*e; dd=np.linalg.norm(o,axis=1); m=dd<best; best=np.where(m,dd,best); at=np.where(m,t_/L,at); jn=np.where(m,j,jn); fg=np.where(m,f,fg); sidep=np.where(m,(o@pn)/np.maximum(dd,1e-5),sidep)
        fin=me_&(best<.0135)&((fg==1)|(u>hl*1.02)); back=sidep<-.15; under=sidep>.25; Lf=lambda a0,a1,v,k=.06:np.clip((v-a0)/k,0,1)*np.clip((a1-v)/k,0,1)
        # leather on the palm side and the tips
        palm=me_&~fin&((v@pn)>-.002)&(u>hl*.12); lea=(fin&(under|((jn==3)&(at>.35)))|palm); grain=noise(r*420,7); col[lea]=dark*(.8+.45*grain[lea])[:,None]; h[lea]=.55+grain[lea]*.25; rg_[lea]=.62
        # rubber pads on the back of every finger
        for jj,(a0,a1) in((1,(.30,.80)),(2,(.20,.80))):
            k=fin&back&(jn==jj)&(fg>1); m=Lf(a0,a1,at)*np.clip((-.35-sidep)/.12,0,1)*k; col[:]=col*(1-m[:,None])+rub*m[:,None]; h[:]=h*(1-m)+m*(1.7+.35*np.sin(at*28)); rg_[:]=rg_*(1-m)+.5*m
        # the knuckle guard
        nb=me_&((v@pn)<.004)&(~fin|((jn==1)&(at<.22))); kl=np.min([np.sqrt(((r-(k_-pn*.006))@al/1.25)**2+((r-k_)@ac)**2) for k_ in kn],0); m=np.clip((.0092-kl)/.0012,0,1)*nb; col[:]=col*(1-m[:,None])+rub*m[:,None]; h[:]=h*(1-m)+m*2.2; rg_[:]=rg_*(1-m)+.42*m
        # seams
        sm=np.zeros(len(q)); 
        for jj in(2,3): sm=np.maximum(sm,(fin&(jn==jj))*np.exp(-((at-.05)/.05)**2))
        sm=np.maximum(sm,fin*np.exp(-((np.abs(sidep)-.2)/.05)**2)*(sidep>0)*.8); sm=np.maximum(sm,(me_&~fin)*np.exp(-(((v@pn)+.002)/.0012)**2)*(u>hl*.15)); col[:]*=(1-.55*sm)[:,None]; h[:]-=sm*.9
        # the strap at the wrist
        m=me_&(u>-.004)&(u<.024)&~fin; col[m]=rub*1.25; h[m]=1.1+.3*(np.sin(r[m]@ac*1500)>0); rg_[m]=.85; m=me_&(np.abs(u-.024)<.0016)&~fin; col[m]*=.5
    c[g]=col; ht[g]=h; ro[g]=rg_
def build(name,preview=False):
    K=KINDS[name]; P=person(K['race'],K.get('muscle',.65),K['height'],age='young')
    R=CURL; Q,_,_=curl(P,'R',R,THUMB); Q,_,_=curl(Q,'L',R,THUMB)
    cl=fit(Q,'proxies/outfit_male_casualsuit03.pack'); sh=fit(Q,'proxies/shoes_shoes02.pack'); ey=fit(Q,'proxies/eyes_high-poly.pack'); k=1.80/(P[:13380,1].max()-P[:13380,1].min()); y0=sh['P'][:,1].min(); S=lambda p:(p-[0,y0,0])*k
    J=S(skel(Q)); hide=set(cl['dele'])|set(sh['dele']); keep=np.array([not any(v in hide for v in f) and max(f)<13380 for f in FV]); dom=GW.argmax(1); BP=S(Q)
    isH=np.isin(dom,[GN.index('head'),GN.index('neck'),GN.index('chest')]); isG=np.isin(dom,[GN.index(n) for n in('handL','handR','foreL','foreR')]); f0=FV[:,0]; HF=keep&isH[f0]; GF=keep&isG[f0]
    CP=S(cl['P']); SP=S(sh['P']); body=np.concatenate([gear.tris_of(CP,cl['F'])]); headT=gear.tris_of(BP,FV[HF]); GR=gear.make(body,headT,J,K); L=layout()
    # ---- one list of corners: position, normal, atlas uv, bones, what it is
    V=dict(p=[],n=[],u=[],w=[],m=[]); I=[]; MAT=['fat','skin','glove','boot','eye']+list(SW); base=0
    def addm(P_,F,U,uvpx,W_,mat,N=None):
        nonlocal base
        N=normals(P_,F) if N is None else N; key=np.stack([F.ravel(),U.ravel()],1); uq,inv=np.unique(key,axis=0,return_inverse=True); inv=inv.reshape(-1,4)
        V['p'].append(P_[uq[:,0]]);V['n'].append(N[uq[:,0]]);V['u'].append(uvpx[uq[:,1]]);V['w'].append(W_[uq[:,0]]);V['m'].append(np.full(len(uq),MAT.index(mat))); t=np.concatenate([inv[:,[0,1,2]],inv[:,[0,2,3]]]); t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]; I.append(t+base); base+=len(uq)
    fl=lambda uv:np.stack([uv[:,0],1-uv[:,1]],1)
    addm(CP,cl['F'],cl['U'],fl(cl['uv'])*1024,cl['W'],'fat')
    uvi=fl(UV); NB=normals(BP,FV[:13378])
    crop={}
    def region(mask,rect,mat,win):
        F,U=FV[mask],FU[mask]; q=uvi[U]; ok=((q>=[win[0],win[1]])&(q<=[win[2],win[3]])).all((1,2)); x,y,w,h=rect; px=(uvi-[win[0],win[1]])/[win[2]-win[0],win[3]-win[1]]*[w,h]+[x,y]; crop[mat]=(rect,win); addm(BP,F[ok],U[ok],px,GW[:len(BP)],mat,NB); return ok.mean()
    a=region(HF,(1024,0,512,768),'skin',(.63,.16,1.0,.80)); b=region(GF,(1536,0,512,512),'glove',(.0,.0,1,1)) if 0 else None
    b=region(GF,(1536,0,512,256),'glove',(.33,.79,.76,1.0)); print(name,'head kept',round(a,2),'hands kept',round(b,2))
    # the skin of the throat is in another corner of the picture
    q=uvi[FU].mean(1); wc=BP[FV].mean(1); out=HF&~((q[:,0]>.63)&(q[:,1]>.16)&(q[:,1]<.80)); f3=out&(q[:,0]<.63)&(q[:,1]<.42)&(wc[:,1]>1.46)&(wc[:,2]>-.10); region(f3,L['neck'],'neck',(.02,.0,.80,.42))
    f4=out&~f3&(wc[:,1]>1.6)&(wc[:,1]<1.70)&(np.abs(wc[:,0])<.045)&(wc[:,2]>.05); region(f4,L['mouth'],'mouth',(0,0,1,1))
    addm(SP,sh['F'],sh['U'],fl(sh['uv'])*[512,512]+[1536,512],sh['W'],'boot')
    x,y,w,h=L['eye']; addm(S(ey['P']),ey['F'],ey['U'],fl(ey['uv'])*[w,h]+[x,y],ey['W'],'eye')
    for g in GR:
        x,y,w,h=L[g.sw]; W_=np.zeros((len(g.P),len(GN))); 
        for bn,wt in g.bind.items(): W_[:,GN.index(bn)]=wt
        addm(g.P,g.F,g.F,fl(g.uv)*[w-6,h-6]+[x+3,y+3],W_,g.sw)
    V={k:np.concatenate(v) for k,v in V.items()}; I=np.concatenate(I)
    # ---- paint: find the place on the soldier behind every dot of the picture
    pm=np.zeros((AT,AT,3),np.float32); nm=np.zeros((AT,AT,3),np.float32); mm=np.full((AT,AT),-1,np.int8)
    for t in I:
        u=V['u'][t]; x0,y0_=np.floor(u.min(0)-1).astype(int);x1,y1=np.ceil(u.max(0)+1).astype(int); x0=max(x0,0);y0_=max(y0_,0);x1=min(x1,AT-1);y1=min(y1,AT-1)
        if x1<=x0 or y1<=y0_: continue
        d=(u[1,0]-u[0,0])*(u[2,1]-u[0,1])-(u[2,0]-u[0,0])*(u[1,1]-u[0,1])
        if abs(d)<1e-9: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0_,y1+1)+.5); b1=((X-u[0,0])*(u[2,1]-u[0,1])-(u[2,0]-u[0,0])*(Y-u[0,1]))/d; b2=((u[1,0]-u[0,0])*(Y-u[0,1])-(X-u[0,0])*(u[1,1]-u[0,1]))/d; b0=1-b1-b2; e=-.03; ok=(b0>=e)&(b1>=e)&(b2>=e)
        if not ok.any(): continue
        yi,xi=np.where(ok); B_=np.stack([b0[ok],b1[ok],b2[ok]],1); pm[yi+y0_,xi+x0]=B_@V['p'][t]; nm[yi+y0_,xi+x0]=B_@V['n'][t]; mm[yi+y0_,xi+x0]=V['m'][t[0]]
    cov=mm>=0; tri=V['p'][I].astype(np.float32).reshape(-1,9); half=cov[::2,::2]; pt=np.concatenate([pm[::2,::2][half],nm[::2,::2][half]],1).astype(np.float32); pt[:,3:]/=np.maximum(np.linalg.norm(pt[:,3:],axis=1,keepdims=True),1e-6)
    tri.tofile(f'{name}.tri');pt.tofile(f'{name}.pt'); subprocess.run(['./ao',f'{name}.tri',f'{name}.pt',f'{name}.ao','96','.45'],check=True); ao=np.zeros((AT//2,AT//2),np.float32); ao[half]=np.fromfile(f'{name}.ao',np.float32)
    own=np.isin(mm[::2,::2],[MAT.index(k) for k in('fat','skin','glove','boot','helmet','eye')])|~half; ao=np.where(own,ao,1); ix=nd.distance_transform_edt(~half,return_distances=False,return_indices=True); ao=ao[tuple(ix)]; ao=nd.gaussian_filter(ao,.7); aoF=np.asarray(Image.fromarray(ao).resize((AT,AT),Image.BILINEAR))
    c=np.zeros((AT,AT,3),np.float32); ht=np.zeros((AT,AT),np.float32); ro=np.full((AT,AT),.85,np.float32); me=np.zeros((AT,AT),np.float32); M=lambda k:mm==MAT.index(k); lum=lambda a:a@np.array([.3,.59,.11],np.float32)
    # cloth
    solid=lum(img('outfit_male_casualsuit03_solid.jpg',1024)); f=M('fat')[:1024,:1024]; loc=nd.gaussian_filter(np.where(f,solid,0),40)/np.maximum(nd.gaussian_filter(f.astype(np.float32),40),1e-3); sh_=np.clip(solid/np.maximum(loc,.02),.45,1.6); cm=camo(pm[:1024,:1024],K['camo']); rip=1+.05*((np.arange(1024)%8==0)[None]|(np.arange(1024)%8==0)[:,None]); c[:1024,:1024]=np.where(f[...,None],cm*(sh_**.85*rip)[...,None],0)
    dirt=fbm(pm*7,4,90); low=np.clip((.45-pm[...,1])/.45,0,1)
    # skin
    (rx,ry,rw,rh),win=crop['skin']; sk=img(K['skin']+'.jpg'); n=sk.shape[0]; piece=Image.fromarray((sk[int(win[1]*n):int(win[3]*n),int(win[0]*n):int(win[2]*n)]*255).astype(np.uint8)).resize((rw,rh),Image.LANCZOS); s_=np.asarray(piece).astype(np.float32)/255; a=s_.copy(); pp=pm[ry:ry+rh,rx:rx+rw]; ht[ry:ry+rh,rx:rx+rw]=(lum(s_)-nd.gaussian_filter(lum(s_),3))*3; ro[ry:ry+rh,rx:rx+rw]=.52
    if K.get('mask'):
        # knitted balaclava: everything but a band across the eyes
        band=np.abs(pp[...,1]-(1.715-.002))-.021*np.clip(1.25-np.abs(pp[...,0])/.07,0,1); on=np.clip((band+ (pp[...,2]<.09)*1)/.0015,0,1)[...,None]; kn=.8+.35*np.abs(np.sin(pp[...,1]*2200))[...,None]*.6; a=a*(1-on)+hexc(K['mask'])*kn*on; ht[ry:ry+rh,rx:rx+rw]=np.where(on[...,0]>.5,np.abs(np.sin(pp[...,1]*2200))*.5+.6,ht[ry:ry+rh,rx:rx+rw]); ro[ry:ry+rh,rx:rx+rw]=np.where(on[...,0]>.5,.95,.52)
    else: a*=(1-.13*np.clip(fbm(pp*22,3,5)-.45,0,1)[...,None]*3)
    c[ry:ry+rh,rx:rx+rw]=a
    if K.get('beard'):
        b_=np.clip((1.652+.55*np.clip(np.abs(pp[...,0])-.034,0,1)+.02*np.exp(-(pp[...,0]/.03)**2)-pp[...,1])/.012,0,1)*np.clip((pp[...,1]-1.565)/.02,0,1)*np.clip((pp[...,2]-.02)/.03,0,1); lip=np.exp(-(((pp[...,1]-1.648)/.009)**2+(pp[...,0]/.026)**2)); b_=b_*(1-np.clip(lip*1.6,0,1)); st=.45+.75*noise(pp*np.array([900,320,900]),9); c[ry:ry+rh,rx:rx+rw]=a*(1-(b_*K['beard'])[...,None])+np.array(K.get('hair',[.09,.065,.045]),np.float32)*st[...,None]*(b_*K['beard'])[...,None]; ro[ry:ry+rh,rx:rx+rw]=np.maximum(ro[ry:ry+rh,rx:rx+rw],.5+.4*b_)
    if K['hat']!='helmet' and not K.get('mask'):
        # short hair under the cap
        q=pp; hr=np.clip((q[...,1]-(1.752-.62*np.clip(.085-q[...,2],0,.11)))/.008,0,1)*np.clip((.115-q[...,2])/.012+np.clip((q[...,1]-1.765)/.01,0,1),0,1); hr*=1-np.exp(-((np.abs(q[...,0])-.088)/.012)**2)*(np.abs(q[...,1]-1.70)<.035)*(np.abs(q[...,2]-.03)<.03); st=.5+.7*noise(q*np.array([700,260,700]),12); o=c[ry:ry+rh,rx:rx+rw]; c[ry:ry+rh,rx:rx+rw]=o*(1-(hr*.88)[...,None])+np.array(K.get('hair',[.10,.07,.05]),np.float32)*st[...,None]*(hr*.88)[...,None]
    x,y,w,h=L['neck']; win2=crop['neck'][1]; c_neck=np.asarray(Image.fromarray((sk[int(win2[1]*n):int(win2[3]*n),int(win2[0]*n):int(win2[2]*n)]*255).astype(np.uint8)).resize((w,h),Image.LANCZOS)).astype(np.float32)/255
    if K.get('mask'): c_neck=np.broadcast_to(hexc(K['mask']),(h,w,3))*(.8+.35*np.abs(np.sin(pm[y:y+h,x:x+w,1]*2200))[...,None]*.6)
    # gloves
    g=M('glove'); gloves(P,Q,S,pm,g,K,c,ht,ro)
    b_=img('outfit_shoes02.jpg',512); y,x=512,1536; bl=lum(b_)[...,None]; c[y:y+512,x:x+512]=(bl*.75+b_*.25)*np.array(K['boot'],np.float32); ht[y:y+512,x:x+512]=lum(b_)*1.2; ro[y:y+512,x:x+512]=.62
    for k_,(x,y,w,h) in L.items():
        H,Lm=hswatch(k_,w,h); s=np.s_[y:y+h,x:x+w]; ht[s]=H; col=hexc(K['gear'])
        if k_ in('plastic','pad','velcro'): col=hexc(K['plastic'])*(1.15 if k_=='pad' else 1); ro[s]=.5 if k_!='velcro' else .95
        elif k_=='strap': col=hexc(K['gear'])*.9
        if k_=='helmet': base_=camo(pm[s],K['camo']) if K['hat']!='cap' else np.broadcast_to(hexc(K['gear']),(h,w,3)); ro[s]=.88
        elif k_=='scarf':
            a_,b2=K.get('scarfc',(0x888888,0x444444)); yy,xx=np.mgrid[0:h,0:w]; chk=((np.abs((xx%22)-11)+np.abs((yy%22)-11))<7)&((xx//2+yy//2)%2==0); base_=np.where(chk[...,None],hexc(b2),hexc(a_)); ro[s]=.95
        elif k_=='mouth': base_=np.broadcast_to(np.array([.10,.045,.04],np.float32),(h,w,3)); Lm=1; ht[s]=0
        elif k_=='neck': base_=c_neck; ro[s]=.95 if K.get('mask') else .55; Lm=1; ht[s]=0
        elif k_=='lens': base_=np.broadcast_to(np.array([.035,.03,.028],np.float32),(h,w,3)); ro[s]=.08; me[s]=.55
        elif k_=='eye': base_=np.asarray(Image.open(TX+K['eyes']).convert('RGB').resize((w,h),Image.LANCZOS)).astype(np.float32)/255*.85; ro[s]=.15; Lm=1; ht[s]=0
        else: base_=np.broadcast_to(col,(h,w,3))
        c[s]=base_*(np.asarray(Lm)[...,None] if np.ndim(Lm) else 1)
    wear=np.clip(dirt-.5,0,1)[...,None]; dust=np.array([.52,.45,.35],np.float32); amt=np.clip(wear*.9+low[...,None]**1.5*.55,0,.6)*np.where((M('skin')|M('eye')|M('lens')|M('neck'))[...,None],0,1); amt*=.55 if name in('black','grey','blue') else .8; c=c*(1-amt)+dust*c.mean()/.45*amt*1.1
    shade=np.clip(aoF,0,1)[...,None]**1.15; c*=.22+.78*shade
    # bumps
    gy,gx=np.gradient(nd.gaussian_filter(ht,.6)); N=np.stack([-gx*2.6,gy*2.6,np.ones_like(gx)],-1); N/=np.linalg.norm(N,axis=-1,keepdims=True); wn=np.asarray(Image.open(TX+'outfit_male_casualsuit03_normal.jpg').convert('RGB').resize((1024,1024),Image.LANCZOS)).astype(np.float32)/127.5-1; wn[...,:2]*=1.5; wn/=np.linalg.norm(wn,axis=-1,keepdims=True); N[:1024,:1024]=np.where(f[...,None],wn,N[:1024,:1024])
    # spread colors past the edges so nothing bleeds in from the gaps
    ix=nd.distance_transform_edt(~cov,return_distances=False,return_indices=True); ix=tuple(ix); c=c[ix];N=N[ix];ro=ro[ix];me=me[ix]
    sv=lambda a,f_,s,q:Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).resize((s,s),Image.LANCZOS).save(f_,quality=q,method=6)
    sv(c,f'out/{name}.webp',1024,84); sv(N*.5+.5,f'out/{name}_n.webp',1024,82); sv(np.stack([aoF,ro,me],-1),f'out/{name}_r.webp',512,80)
    # throw away what nobody can ever see
    tp=V['p'][I]; nn=np.cross(tp[:,1]-tp[:,0],tp[:,2]-tp[:,0]); nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-12); vis=np.zeros(len(I))
    for bw in ((1/3,1/3,1/3),(.8,.1,.1),(.1,.8,.1),(.1,.1,.8)):
        q=(tp*np.array(bw)[None,:,None]).sum(1); np.concatenate([q,nn],1).astype(np.float32).tofile(f'{name}.pt'); subprocess.run(['./ao',f'{name}.tri',f'{name}.pt',f'{name}.ao','160','.5','see'],check=True); vis=np.maximum(vis,np.fromfile(f'{name}.ao',np.float32))
    np.concatenate([V['p']+V['n']*.002,V['n']],1).astype(np.float32).tofile(f'{name}.pt'); subprocess.run(['./ao',f'{name}.tri',f'{name}.pt',f'{name}.ao','160','.45'],check=True); va=np.clip(np.fromfile(f'{name}.ao',np.float32),0,1)**1.15*.8+.2; va[np.isin(V['m'],[MAT.index(k) for k in('fat','skin','glove','boot','helmet','eye')])]=1; V['a']=va
    inner=V['m'][I[:,0]]; ok=vis>.012; ok|=inner==MAT.index('eye'); ab=[GN.index(n) for n in('clavL','armL','clavR','armR')]; cw=V['w'][I][:,:,ab].sum(2).mean(1); cy=V['p'][I][:,:,1].mean(1); ok|=(inner==MAT.index('fat'))&((cw>.12)|((cy>.94)&(cy<1.13))); I2=I[ok]; print(name,'triangles',len(I),'->',len(I2))
    us=np.unique(I2); re=np.full(len(V['p']),-1);re[us]=np.arange(len(us)); I2=re[I2]; V={k_:v[us] for k_,v in V.items()}
    W4=np.argsort(-V['w'],1)[:,:4]; w4=np.take_along_axis(V['w'],W4,1); w4/=w4.sum(1,keepdims=True); wq=np.round(w4*255).astype(int); wq[:,0]+=255-wq.sum(1)
    lo=V['p'].min(0);hi=V['p'].max(0); pq=np.round((V['p']-lo)/(hi-lo)*65535).astype('<u2'); nq=np.round(np.clip(V['n'],-1,1)*127).astype('i1'); uq=np.round(np.clip(V['u']/AT,0,1)*65535).astype('<u2'); mat=V['m'].astype('u1')
    hd=json.dumps(dict(v=len(us),t=len(I2),lo=lo.tolist(),hi=hi.tolist(),bones=GN,par=[GN.index(b[1]) if b[1] else -1 for b in BONES],rest=J.round(5).tolist())).encode(); hd+=b' '*((-len(hd)-4)%4)
    with open(f'out/{name}.bin','wb') as o: o.write(struct.pack('<I',len(hd))+hd+np.c_[pq,np.round(V['a']*65535).astype('<u2')].astype('<u2').tobytes()+uq.tobytes()+np.c_[nq,mat.astype('i1')].astype('i1').tobytes()+W4.astype('u1').tobytes()+wq.astype('u1').tobytes()+I2.astype('<u2').tobytes())
    np.savez(f'{name}.npz',p=V['p'],n=V['n'],u=V['u'],w=V['w'],m=V['m'],I=I2,J=J)
if __name__=='__main__':
    import os; os.makedirs('out',exist_ok=True); [build(n) for n in sys.argv[1:]]
