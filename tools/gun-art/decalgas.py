# Painted signs for Gas Stop, all with our own words. Same sheet as decal.py: 16 places of 512 x 128
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
W=1024; im=Image.new('L',(W,W),0); rgb=np.zeros((W,W,3),np.float32)+.93; F='/usr/share/fonts/truetype/crosextra/Carlito-Bold.ttf'; I='/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf'
def slot(k): return (k%2)*512,(k//2)*128
def word(k,t,f,s,col,w=512,sp=0,stencil=0,back=None,edge=None):
    x,y=slot(k); a=Image.new('L',(5000,512),0); d=ImageDraw.Draw(a); ft=ImageFont.truetype(f,s*4); wd=[d.textlength(c,font=ft)+sp*4 for c in t]; X=2500-sum(wd)/2
    for c,q in zip(t,wd): d.text((X,256),c,font=ft,fill=255,anchor='lm'); X+=q
    if stencil:
        for i in range(0,5000,int(s*1.35)): d.rectangle((i,0,i+10,512),fill=0)
    b=a.getbbox(); a=a.crop((b[0]-8,b[1]-8,b[2]+8,b[3]+8)); m=30 if back else 8; r=min((w-m)/a.width,(128-m)/a.height); a=a.resize((int(a.width*r),int(a.height*r)),Image.LANCZOS)
    if back:
        im.paste(255,(x,y,x+w,y+128)); rgb[y:y+128,x:x+w]=back; al=np.zeros((128,w),np.float32); X=(w-a.width)//2;Y=(128-a.height)//2; al[Y:Y+a.height,X:X+a.width]=np.asarray(a)/255; rgb[y:y+128,x:x+w]=rgb[y:y+128,x:x+w]*(1-al[...,None])+np.array(col)*al[...,None]
        if edge:
            for q in((5,5,w-6,9),(5,118,w-6,122),(5,5,9,122),(w-10,5,w-6,122)): rgb[y+q[1]:y+q[3],x+q[0]:x+q[2]]=edge
    else: im.paste(a,(x+(w-a.width)//2,y+(128-a.height)//2)); rgb[y:y+128,x:x+w]=col
red=(.80,.20,.10);teal=(.10,.42,.40);cream=(.95,.88,.74);ink=(.12,.10,.09);yel=(.93,.68,.16)
word(0,'GAS STOP',I,100,red,sp=5); word(1,'CAR WASH',I,100,cream,sp=4,back=teal,edge=cream); word(2,'TIRES  OIL  BRAKES',F,100,cream,back=(.62,.15,.09),edge=cream); word(3,'NEXT GAS 120 MILES',F,100,ink)
word(4,'LAST CHANCE!',I,110,red,sp=2); word(5,'OPEN 24 HOURS',F,100,cream,back=teal,edge=cream); word(6,'NO SMOKING',F,100,(.95,.95,.92),back=(.72,.10,.08),edge=(.95,.95,.92)); word(7,'ICE COLD',I,100,(.92,.96,1.),back=(.12,.32,.55),edge=(.92,.96,1.))
word(8,'PHONE',I,100,(.95,.95,.92),sp=6,back=(.12,.30,.50)); word(9,'TODAY: CHILI + PIE',F,100,(.96,.94,.88),back=(.07,.09,.08),edge=(.45,.32,.18))
word(10,'FRAGILE',F,80,(.12,.10,.08),256,2,1); word(11,'THIS SIDE UP',F,60,(.12,.10,.08),256,2,1)
x,y=slot(12); im.paste(255,(x,y,x+512,y+128)); q=np.indices((128,512)); s=((q[0]+q[1])//52)%2; rgb[y:y+128,x:x+512]=np.where(s[...,None]==0,np.array([.80,.56,.08]),np.array([.09,.09,.09]))
word(13,'REGULAR 1.29',F,100,ink,back=yel,edge=ink); word(14,'KEEP CLEAR',F,100,yel,stencil=1,sp=3); word(15,'EAT HERE',I,100,yel,back=(.62,.15,.09),edge=yel)
r=np.random.default_rng(9); fb=sum(nd.gaussian_filter(r.standard_normal((W,W)),14/2**k,mode='wrap')*(14/2**k) for k in range(4)); fb/=fb.std(); worn=np.clip((1.6-fb)*2.2,0,1); a=np.asarray(im).astype(np.float32)/255*worn*.95
Image.fromarray((np.concatenate([rgb,a[...,None]],-1)*255+.5).astype(np.uint8)).save('out/decal.webp',quality=88,method=6,exact=True)
