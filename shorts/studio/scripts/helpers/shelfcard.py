# shelfcard.py <key> <blurb> <thumbSecond> <scriptfile>: puts a new card on top of shorts_shelf.html (layout taken from the Otis card)
import sys,json,re,html,base64,subprocess,os
R='/home/user/BiyaheTa-Bai/shorts/'; key,blurb,ts,sf=sys.argv[1:5]
E=html.escape; mp=R+key; title,desc=json.load(open(R+'scripts/youtube_meta.json'))[key][:2]
name=os.path.basename(key)[:-4].replace('_',' '); 
if len(sys.argv)>5: name=sys.argv[5]
j=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration:stream=width,height','-of','json',mp]))
d=round(float(j['format']['duration'])); w=next(s for s in j['streams'] if 'width' in s)
th=subprocess.check_output(['ffmpeg','-v','error','-ss',ts,'-i',mp,'-frames:v','1','-vf','scale=360:-2','-q:v','4','-f','mjpeg','-'])
h=open(R+'shorts_shelf.html').read(); i=h.index('<article class="card" data-key="shorts-otis-'); c=h[i:h.index('</article>',i)+len('</article>\n')]
dk='shorts-'+re.sub(r'[^a-z0-9]+','-',key.lower()).strip('-'); assert dk not in h,'already on the shelf'
sc=open(R+'scripts/'+sf).read().strip(); body=[l for l in sc.split('\n') if l.strip()]
if body[0].strip()==title: body=body[1:]
n=len(' '.join(body).split())
def sub(p,v):
    global c
    c,k=re.subn(p,lambda m:m.group(1)+v+m.group(2),c,count=1,flags=re.S); assert k==1,p
sub(r'(data-key=")[^"]*(")',dk); sub(r'(<img src="data:image/jpeg;base64,)[^"]*(")',base64.b64encode(th).decode())
sub(r'(<h2>).*?(</h2>)',E(name)); sub(r'(</h2>\s*<p>).*?(</p>)',E(blurb))
sub(r'(<p class="meta">).*?(</p>)',f'<span>{d//60}:{d%60:02d}</span><span>{w["width"]} × {w["height"]}</span><span>{round(os.path.getsize(mp)/1e6)} MB</span>')
sub(r'(hello-o3nhs3/shorts/)[^"]*(")',key); sub(r'(Narration script · )\d+( words)',str(n)); sub(r'(<div class="scr-body">).*?(</div>)',''.join(f'<p>{E(l)}</p>' for l in body))
sub(r'(<p class="yt-t">).*?(</p>)',E(title)); sub(r'(<p class="yt-d">).*?(</p>)',E(desc))
c=re.sub(r'alt="[^"]*"',f'alt="{E(name)}"',c,count=1)
f=h.index('<article class="card"'); h=h[:f]+c+h[f:]; open(R+'shorts_shelf.html','w').write(h)
print(dk,n,'words',re.sub(r'base64,[^"]*','base64,..',c)[:3500])
