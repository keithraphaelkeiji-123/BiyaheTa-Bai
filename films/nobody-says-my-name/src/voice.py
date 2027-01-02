"""Narration: Kokoro local voice, spoken slow and played faster (clean high pitch, no echo). Writes voice/voice.mp3, script.txt, words.json"""
import json,os,sys,subprocess,numpy as np,soundfile as sf,soxr
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'));M=os.path.join(R,'../../.models')
from kokoro_onnx import Kokoro
K=Kokoro(f'{M}/kokoro.onnx',f'{M}/voices.bin'); V=.6*K.get_voice_style('af_heart')+.4*K.get_voice_style('af_bella')
SR=48000
# id, text, pause after, tape factor (pitch), speed
L=[('name',"In this town, nobody says my name.",.3),
('teacher',"Not my teacher.",.22),('friends',"Not my friends.",.22),('mom',"Not even my mom.",.45),
('because',"Because every time somebody says it, something disappears.",.45),
('bike',"The first time, it was a bike.",.3),
('house',"The second time, it was a whole house.",.5),
('hey',"So they call me, Hey You.",.3),
('cake',"My birthday cake says, Happy Birthday, You.",.35),
('used',"I got used to it.",.6),
('hill',"Then last night, something huge came over the hill.",.35),
('eat',"It started eating the street lights.",.35),
('ran',"Everybody ran. Nobody knew how to stop it.",.35),
('sister',"But my little sister didn't run.",.3),
('walk',"She walked right up to it, and said, Hey. You wanna know my brother's name?",.45),
('whisper',"And she whispered it.",1.0),
('look',"The monster looked at her. Then it looked at me.",.4),
('said',"And it said my name.",1.1),
('gone',"It was gone.",.5),
('quiet',"The whole town went quiet.",.6),
('cheer',"Then everybody started cheering. My name! Over and over!",.7),
('lost',"And that's how we lost the town.",1.3)]
TP=1.42; out=[np.zeros(int(.12*SR),np.float32)]; t=.12; W=[]; B={}
def trim(a):
    e=np.convolve(np.abs(a),np.ones(240)/240,'same'); i=np.where(e>.012)[0]; return a[max(0,i[0]-500):i[-1]+900]
for id,txt,gap in L:
    sp={'whisper':.95,'said':.96,'gone':.95,'lost':.98}.get(id,1.06)
    a,sr=K.create(txt,voice=V,speed=sp/TP,lang='en-us'); a=trim(a)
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
