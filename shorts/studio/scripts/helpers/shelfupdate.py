# shelfupdate.py <key> <thumbSecond>: a remade video keeps its shelf card (and its tick); only the thumbnail, length and size change
import sys,json,re,base64,subprocess,os
R='/home/user/BiyaheTa-Bai/shorts/'; key,ts=sys.argv[1:3]; mp=R+key
j=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration:stream=width,height','-of','json',mp])); d=round(float(j['format']['duration'])); w=next(s for s in j['streams'] if 'width' in s)
th=base64.b64encode(subprocess.check_output(['ffmpeg','-v','error','-ss',ts,'-i',mp,'-frames:v','1','-vf','scale=360:-2','-q:v','4','-f','mjpeg','-'])).decode()
h=open(R+'shorts_shelf.html').read(); L=h.index('hello-o3nhs3/shorts/'+key); i=h.rindex('<article',0,L); e=h.index('</article>',i); c=h[i:e]
for p,v in ((r'(<img src="data:image/jpeg;base64,)[^"]*(")',th),(r'(<p class="meta">).*?(</p>)',f'<span>{d//60}:{d%60:02d}</span><span>{w["width"]} × {w["height"]}</span><span>{round(os.path.getsize(mp)/1e6)} MB</span>')):
    c,k=re.subn(p,lambda m:m.group(1)+v+m.group(2),c,count=1,flags=re.S); assert k==1,p
open(R+'shorts_shelf.html','w').write(h[:i]+c+h[e:]); print('updated',key,f'{d//60}:{d%60:02d}')
