"""post.py FRAMEDIR OUT.mp4 W H : glow, grade, captions, upscale, sound"""
import sys,os,json,subprocess,numpy as np
from multiprocessing import Pool
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from scipy.ndimage import gaussian_filter
R=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'));J=json.load(open(R+'/voice/words.json'));D,OUT,W,H=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]);NF=int(np.ceil(J['dur']*24))
def pages():
    P=[];c=[]
    for i,w in enumerate(J['words']):
        nx=J['words'][i+1] if i+1<len(J['words']) else None;c.append(w);L=sum(len(x['w'])+1 for x in c)
        if nx is None or nx['beat']!=w['beat'] or w['w'][-1] in '.,!?' or len(c)>=3 or L+len(nx['w'])>17:P.append(c);c=[]
    o=[]
    for i,p in enumerate(P):a=p[0]['t'];b=min(p[-1]['end']+.35,P[i+1][0]['t'] if i+1<len(P) else 1e9);o.append((a,b,' '.join(x['w'] for x in p)))
    return o
PG=pages();_c={}
def cap(txt,k):
    if (txt,k) in _c:return _c[txt,k]
    sz=int(W*.082*k);f=ImageFont.truetype(R+'/src/Poppins-Bold.ttf',sz);t=txt.strip('.,');big=txt.endswith('!');t=t.upper() if big else t;im=Image.new('RGBA',(W,int(W*.24)),(0,0,0,0));d=ImageDraw.Draw(im);w=d.textlength(t,font=f)
    if w>W*.9:f=ImageFont.truetype(R+'/src/Poppins-Bold.ttf',int(sz*W*.9/w));w=d.textlength(t,font=f)
    c=(W/2,im.height/2);sh=Image.new('RGBA',im.size,(0,0,0,0));ImageDraw.Draw(sh).text((c[0],c[1]+W*.006),t,font=f,fill=(0,0,0,190),anchor='mm',stroke_width=int(W*.010),stroke_fill=(0,0,0,190));im=Image.alpha_composite(sh.filter(ImageFilter.GaussianBlur(W*.008)),im);ImageDraw.Draw(im).text(c,t,font=f,fill=(255,214,80,255) if big else (255,255,255,255),anchor='mm',stroke_width=int(W*.0075),stroke_fill=(12,14,26,255));_c[txt,k]=im;return im
def one(f):
    p=f'{D}/{f:05d}.png'
    while not os.path.exists(p):f-=1;p=f'{D}/{f:05d}.png'
    return f
def proc(f):
    g=one(f) ;a=np.asarray(Image.open(f'{D}/{g:05d}.png').convert('RGB'),np.float32)/255;e=json.load(open(f'{D}/{g:05d}.json'));k=a.shape[1]/720
    if e['blur']>.1:a=gaussian_filter(a,(e['blur']*k,e['blur']*k,0))
    l=a.max(2,keepdims=True);b=a*np.clip((l-.72)/.28,0,1);q=Image.fromarray((np.clip(b,0,1)*255).astype('uint8')).resize((a.shape[1]//4,a.shape[0]//4),Image.BOX);q=np.asarray(q,np.float32)/255;gl=.55*gaussian_filter(q,(2.2*k,2.2*k,0))+.5*gaussian_filter(q,(9*k,9*k,0));gl=np.asarray(Image.fromarray((np.clip(gl,0,1)*255).astype('uint8')).resize((a.shape[1],a.shape[0]),Image.BICUBIC),np.float32)/255
    a=1-(1-np.clip(a,0,1))*(1-np.clip(gl*.75,0,1));m=a.mean(2,keepdims=True);a=m+(a-m)*1.12;a=np.clip(a,0,1);a=a+.09*(a-.45)*4*a*(1-a)
    h,w=a.shape[:2];y,x=np.mgrid[0:h,0:w];v=1-.26*np.clip((((x/w-.5)/.62)**2+((y/h-.5)/.66)**2)-.25,0,1);a=a*v[:,:,None]
    if e['lid']>.01:
        c=.5*h*(1-e['lid']);yy=np.abs(y-h*.5);a=a*np.clip((c*(1.25-((x/w-.5)*1.3)**2)-yy)/(.05*h)+1,0,1)[:,:,None]
    a=a*(1-e['fade']);im=Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8'))
    if im.size!=(W,H):im=im.resize((W,H),Image.LANCZOS).filter(ImageFilter.UnsharpMask(W/720*1.1,55,2))
    t=f/24
    for a0,b0,tx in PG:
        if a0-.02<=t<b0:k=[.86,1.05,1.0][min(2,int((t-a0+.02)*24))];c=cap(tx,k);im.paste(c,(0,int(H*.735)-c.height//2),c);break
    return im.tobytes()
if __name__=='__main__':
    ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','24','-i','-','-i',R+'/out/mix.wav','-af','loudnorm=I=-14.5:TP=-1.5:LRA=11','-c:v','libx264','-crf',sys.argv[5] if len(sys.argv)>5 else '17','-preset','medium','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709:out_range=tv','-c:a','aac','-b:a','192k','-ar','48000','-t',str(J['dur']),'-movflags','+faststart',OUT],stdin=subprocess.PIPE)
    with Pool(4) as p:
        for b in p.imap(proc,range(NF),8):ff.stdin.write(b)
    ff.stdin.close();ff.wait();print(OUT,NF)
