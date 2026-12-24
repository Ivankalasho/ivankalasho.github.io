# Painted words and stripes for the map: made up shipping lines, box numbers, crate stamps
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
W=1024; im=Image.new('L',(W,W),0); rgb=np.zeros((W,W,3),np.float32)+.93; F='/usr/share/fonts/truetype/crosextra/Carlito-Bold.ttf'; I='/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf'; M='/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf'
def slot(k): return (k%2)*512,(k//2)*128
def word(k,t,f,s,w=512,sp=0,col=None,stencil=0):
    x,y=slot(k); a=Image.new('L',(2048,512),0); d=ImageDraw.Draw(a); ft=ImageFont.truetype(f,s*4); wd=[d.textlength(c,font=ft)+sp*4 for c in t]; X=1024-sum(wd)/2
    for c,q in zip(t,wd): d.text((X,256),c,font=ft,fill=255,anchor='lm'); X+=q
    if stencil:
        for i in range(0,2048,int(s*1.35)): d.rectangle((i,0,i+10,512),fill=0)
    b=a.getbbox(); a=a.crop((b[0]-8,b[1]-8,b[2]+8,b[3]+8)); r=min((w-8)/a.width,120/a.height); a=a.resize((int(a.width*r),int(a.height*r)),Image.LANCZOS); im.paste(a,(x+(w-a.width)//2,y+(128-a.height)//2))
    if col: rgb[y:y+128,x:x+w]=col
for i,(t,f) in enumerate((('NORDHAV',I),('BLUEGULL',F),('SEACORE',I),('OSTLINE',F),('HALVOR',I),('MERIDON',F))): word(i,t,f,100,sp=4)
for i,t in enumerate(('NDHU 482 615 3','BGLU 730 194 8','SECU 208 447 1','HLVU 915 362 6')): word(6+i,t,M,60)
word(10,'FRAGILE',F,80,256,2,(.12,.10,.08),1); word(11,'THIS SIDE UP',F,60,256,2,(.12,.10,.08),1)
x,y=slot(12); d=ImageDraw.Draw(im); d.rectangle((x,y,x+511,y+127),fill=255); q=np.indices((128,512)); s=((q[0]+q[1])//52)%2; rgb[y:y+128,x:x+512]=np.where(s[...,None]==0,np.array([.80,.56,.08]),np.array([.09,.09,.09]))
word(13,'NORDHAV STAR',I,90,sp=6)
r=np.random.default_rng(4); fb=sum(nd.gaussian_filter(r.standard_normal((W,W)),14/2**k,mode='wrap')*2**-.0*(14/2**k) for k in range(4)); fb/=fb.std(); worn=np.clip((1.25-fb)*2.2,0,1); a=np.asarray(im).astype(np.float32)/255*worn*.93
Image.fromarray((np.concatenate([rgb,a[...,None]],-1)*255+.5).astype(np.uint8)).save('out/decal.webp',quality=86,method=6,exact=True)
