"""Narration: Kokoro local voice, spoken slow and played faster (clean high pitch, no echo). Writes voice/voice.mp3, script.txt, words.json"""
import json,os,sys,subprocess,numpy as np,soundfile as sf,soxr
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'));M=os.path.join(R,'../../.models')
from kokoro_onnx import Kokoro
K=Kokoro(f'{M}/kokoro.onnx',f'{M}/voices.bin'); V=.6*K.get_voice_style('af_heart')+.4*K.get_voice_style('af_bella')
SR=48000
# id, text, pause after, tape factor (pitch), speed
L=[('war',"In this town, we don't decorate for Christmas. We prepare for war.",.18),
('huge',"Because every Christmas Eve, something huge comes down the mountain, and takes everything.",.2),
('last',"Last year, it took our tree, our presents, and Kevin's front door.",.25),
('sleep',"So this year, nobody sleeps.",.2),
('walls',"Dad built walls out of snow. Mom loaded the cannon.",.15),
('grandma',"And Grandma wrapped her fruitcakes. Nobody has ever finished one.",.3),
('wait',"Then, we waited.",.9),
('lights',"At midnight, the street lights went out.",.25),
('one',"One.",.45),('by',"By.",.45),('one2',"One.",.7),
('foot',"Then I saw the footprints.",.55),
('fire',"Kevin screamed, fire!",.45),
('throw',"We threw everything we had. Snowballs! Sleds! Even the snowmen!",.15),
('ammo',"And when we ran out, Grandma loaded the fruitcakes.",.25),
('never',"They flew into the snow, and they never came out.",.5),
('hand',"Then a giant green hand reached over the wall, and grabbed my sister's present.",.3),
('woke',"And that's when Cindy woke up.",.45),
('santa',"She saw a long white beard, and said, Santa? Why are you taking my present?",.8),
('stop',"Everything stopped.",.4),
('turn',"He turned around. He was covered in crumbs.",.5),
('said',"And in the smallest voice, he said, I was just looking for the fruitcake.",.6),
('want',"He never wanted our presents. He only ever wanted Grandma's fruitcake.",.3),
('now',"So now, every Christmas Eve, we still load the cannon.",.25),
('wide',"He just opens wide.",1.1)]
TP=1.42; out=[np.zeros(int(.12*SR),np.float32)]; t=.12; W=[]; B={}
def trim(a):
    e=np.convolve(np.abs(a),np.ones(240)/240,'same'); i=np.where(e>.012)[0]; return a[max(0,i[0]-500):i[-1]+900]
for id,txt,gap in L:
    sp={'one':.95,'by':.95,'one2':.9,'wait':.95}.get(id,1.06)
    a,sr=K.create(txt.replace('fire!','FIRE!') ,voice=V,speed=sp/TP,lang='en-us'); a=trim(a)
    a=soxr.resample(a,sr*TP,SR,quality='VHQ').astype(np.float32)
    f=min(len(a)//4,240); a[:f]*=np.linspace(0,1,f); a[-f:]*=np.linspace(1,0,f)
    d=len(a)/SR; B[id]=[round(t,3),round(t+d,3)]
    toks=txt.split(); pz=lambda w:4 if w[-1] in '.!?' else 2.5 if w[-1]==',' else 0
    wt=[len(w.strip('.,!?'))+1.5+(pz(w) if i<len(toks)-1 else 0) for i,w in enumerate(toks)]; c=0
    for w,x,i in zip(toks,wt,range(99)):
        p=pz(w) if i<len(toks)-1 else 0
        W.append(dict(w=w,t=round(t+d*c/sum(wt),3),end=round(t+d*(c+x-p)/sum(wt),3),beat=id)); c+=x
    out+=[a,np.zeros(int(gap*SR),np.float32)]; t+=d+int(gap*SR)/SR
a=np.concatenate(out); a=a/np.abs(a).max()*.9; os.makedirs(f'{R}/voice',exist_ok=True); sf.write(f'{R}/voice/voice.wav',a,SR)
subprocess.run(['ffmpeg','-v','error','-y','-i',f'{R}/voice/voice.wav','-af','loudnorm=I=-15:TP=-1.5:LRA=9','-ar','48000','-b:a','192k',f'{R}/voice/voice.mp3'],check=True)
open(f'{R}/voice/script.txt','w').write('\n'.join(x[1] for x in L)+'\n')
json.dump(dict(dur=round(len(a)/SR,3),beats=B,words=W),open(f'{R}/voice/words.json','w'),indent=0)
print('duration',len(a)/SR,'words',len(W)); print(B)
