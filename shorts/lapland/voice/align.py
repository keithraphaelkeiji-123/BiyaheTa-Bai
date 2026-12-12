import re,os,json,wave
from pocketsphinx import Decoder, get_model_path
M=os.path.join(get_model_path(),'en-us')
extra={'abisko':'AH B IH S K OW','akershus':'AA K ER S HH UW S','bai':'B AY','biyahe':'B IY Y AA HH EH',
'huskies':'HH AH S K IY Z','icehotel':'AY S HH OW T EH L','inari':'IH N AA R IY','kirkenes':'K IH R K EH N EH S',
'kiruna':'K IH R UW N AH','narvik':'N AA R V IH K','narvikfjellet':'N AA R V IH K F Y EH L EH T','saariselkä':'S AA R IH S EH L K AH'}
dic=open(os.path.join(M,'cmudict-en-us.dict')).read()+''.join(f'{k} {v}\n' for k,v in extra.items())
open('lap.dict','w').write(dic)
s=open('script.txt').read()
rep={'2027':'twenty twenty seven','March 6 to 17':'march sixth to seventeen','5,588':'five thousand five hundred eighty eight','40':'forty','20':'twenty'}
for a,b in rep.items(): s=s.replace(a,b)
words=re.findall(r"[a-zA-Zäö']+",s.lower())
d=Decoder(samprate=16000,dict='lap.dict')
d.set_align_text(' '.join(words))
w=wave.open('v16.wav','rb'); data=w.readframes(w.getnframes())
d.start_utt(); d.process_raw(data,full_utt=True); d.end_utt()
out=[{'w':x.word,'a':x.start_frame/100,'b':(x.end_frame+1)/100} for x in d.seg() if x.word not in ('<s>','</s>','<sil>','(NULL)')]
json.dump(out,open('words_raw.json','w'),indent=0)
print(len(words),len(out)); print(out[:6]); print(out[-4:])
