"""clip.py first last out.mp4 : finished piece of the film with its own sound"""
import sys;A,B,O=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3];sys.argv=['x','../out/hd',O,'1080','1920']+sys.argv[4:5]
from post import *
if __name__=='__main__':
    ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1080x1920','-r','24','-i','-','-ss',str(A/24),'-t',str((B-A+1)/24),'-i',R+'/out/mix.wav','-af','volume=2dB,alimiter=limit=0.9','-c:v','libx264','-crf',sys.argv[5] if len(sys.argv)>5 else '18','-preset','fast','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',O],stdin=subprocess.PIPE)
    with Pool(4) as p:
        for b in p.imap(proc,range(A,B+1),4):ff.stdin.write(b)
    ff.stdin.close();ff.wait()
