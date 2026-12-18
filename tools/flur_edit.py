import numpy as np, random, cv2
from PIL import Image
random.seed(7)
orig=np.asarray(Image.open('orig.png').convert('RGB')).astype(np.float32)
res=orig.copy()
SRC=[(220,125,255,198),(147,72,178,103)]
def quilt(w,h,ps=30,ov=10):
    P=[]
    for (x0,y0,x1,y1) in SRC:
        a=orig[y0:y1,x0:x1]
        for _ in range(16):
            y=random.randint(0,a.shape[0]-ps); x=random.randint(0,a.shape[1]-ps); p=a[y:y+ps,x:x+ps]
            if random.random()<.5: p=p[:,::-1]
            if random.random()<.5: p=p[::-1]
            P.append(p)
    acc=np.zeros((h+ps,w+ps,3)); wt=np.zeros((h+ps,w+ps,1))
    r=np.minimum(1,np.minimum(np.arange(ps)+1,ps-np.arange(ps))/ov); W=(r[:,None]*r[None,:])[...,None]
    for y in range(0,h,ps-ov):
        for x in range(0,w,ps-ov):
            p=random.choice(P); acc[y:y+ps,x:x+ps]+=p*W; wt[y:y+ps,x:x+ps]+=W
    q=(acc/np.maximum(wt,1e-6))[:h,:w]; b=cv2.GaussianBlur(q,(0,0),4); return b+(q-b)*0.9
# ---- Vorlage aus Segment 2 (x 843..1012, y 58..282) ----
X0,X1,Y0,Y1=843,1013,58,282
T=orig[Y0:Y1,X0:X1].copy(); W=X1-X0
c=84   # Spiegelachse oberes Band
tb=slice(0,114-Y0)
for i in range(W-c): 
    if c-1-i>=0: T[tb,c+i]=T[tb,c-1-i]
beam=orig[114:142,872:892]; bt=np.concatenate([beam if i%2==0 else beam[:,::-1] for i in range(10)],axis=1)
T[114-Y0:142-Y0,27:W]=bt[:,:W-27]
post=orig[228:272,985:1011]; T[142-Y0:226-Y0,142:168]=np.concatenate([post]*3,axis=0)[:84]
px0,px1,py0,py1=871,987,142,275
rng=np.random.default_rng(4)
def plaster(w,h):
    n=cv2.GaussianBlur(rng.random((h,w)).astype(np.float32),(0,0),6); n=(n-n.min())/(n.max()-n.min())
    n2=cv2.GaussianBlur(rng.random((h,w)).astype(np.float32),(0,0),2.5); n2=(n2-n2.min())/(n2.max()-n2.min())
    blob=np.clip((n-0.5)/0.18,0,1)
    edge=np.clip(1-np.abs(n-0.55)/0.04,0,1)*0.6
    v=1-0.07*blob-0.06*edge+(n2-0.5)*0.03
    return v[...,None]
q=plaster(px1-px0,py1-py0)*255
ref=np.concatenate([orig[y0:y1,x0:x1].reshape(-1,3) for (x0,y0,x1,y1) in SRC]).mean(0)   # Putzton ohne Laterne
q=(q/255.0)*ref*1.0
yy=np.arange(py1-py0); shade=np.clip(0.9+yy/25*0.1,0.9,1.0)[:,None,None]; q=q*shade
# weicher Übergang zum Rand
m=np.ones((py1-py0,px1-px0)); 
for k in range(4): m[-1-k,:]=np.minimum(m[-1-k,:],(k+1)/5); m[:,k]=np.minimum(m[:,k],(k+1)/5)
reg=T[py0-Y0:py1-Y0,px0-X0:px1-X0]; T[py0-Y0:py1-Y0,px0-X0:px1-X0]=reg*(1-m[...,None])+q*m[...,None]
# Rand des Feldes links/rechts (Laternenschein) auf neutral ziehen
T[142-Y0:276-Y0,870-X0:px0-X0]=T[142-Y0:276-Y0,870-X0:px0-X0]*0.5+ref*0.96*0.5
# ---- Segmente einsetzen ----
for dx in (-330,0,330):
    res[Y0:Y1,X0+dx:X1+dx]=T
# Laternen 1 und 3 zurück, mit warmem Schein auf dem neuen Putz
for cx in (577,1237):
    cy=188; Lx0,Lx1=cx-63,cx+78   # Feld innen
    yy,xx=np.mgrid[142:275,Lx0:Lx1].astype(np.float32)
    g=np.exp(-(((xx-cx)/44.0)**2+((yy-cy)/66.0)**2))
    warm=np.array([255,205,120],np.float32)
    sub=res[142:275,Lx0:Lx1]; res[142:275,Lx0:Lx1]=sub+(warm-sub)*(g[...,None]*0.72)
    d=np.sqrt(((xx-cx)/31.0)**2+((yy-183)/68.0)**2)
    a=np.clip((1.15-d)/0.35,0,1)*np.clip((cx+36-xx)/6,0,1)
    sub=res[142:275,Lx0:Lx1]; res[142:275,Lx0:Lx1]=sub*(1-a[...,None])+orig[142:275,Lx0:Lx1]*a[...,None]
    hx0,hx1=cx-16,cx+16
    hm=np.ones((50,hx1-hx0))
    for k in range(4): hm[:,k]=hm[:,-1-k]=(k+1)/5
    res[112:162,hx0:hx1]=res[112:162,hx0:hx1]*(1-hm[...,None])+orig[112:162,hx0:hx1]*hm[...,None]
out=np.clip(res,0,255).astype(np.uint8)
Image.fromarray(out).save('flur.png'); Image.fromarray(out).crop((500,40,1360,380)).save('c4.png')
