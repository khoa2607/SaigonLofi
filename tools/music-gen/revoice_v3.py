# V3 voices: sing new lyrics along an existing song with ACE-Step 1.5 XL (diffusers, CPU), task "cover"; run once with the SFT model, then once with Turbo starting from that take ("init", "t0", "ts").
# Usage: MODELS=<folder with sft/ and turbo/> python revoice_v3.py jobs_v3.json   (existing outputs are skipped)
import sys,json,time,os,torch,soundfile as sf,numpy as np,subprocess
torch.set_num_threads(4)
from diffusers import AceStepPipeline
def load48(f,a=0,d=None):
    r=subprocess.run(['ffmpeg','-v','error','-ss',str(a)]+(['-t',str(d)] if d else [])+['-i',f,'-ac','2','-ar','48000','-f','f32le','-'],capture_output=True).stdout
    return torch.from_numpy(np.frombuffer(r,np.float32).copy().reshape(-1,2).T)
def pipe(kind):
    p=AceStepPipeline.from_pretrained(os.path.join(os.environ['MODELS'],kind),torch_dtype=torch.bfloat16,local_files_only=True,**({} if kind!='base' else dict(audio_tokenizer=None,audio_token_detokenizer=None))); p.vae.to(torch.float32); enc=p.vae.encode
    class R:  # encode long audio in overlapping windows (memory)
        def __init__(s,z): s.latent_dist=s; s.z=z
        def sample(s,*a): return s.z
    def chunked(x,**k):
        N=x.shape[-1]//1920; W,O=500,16; out=[]; i=0
        while i<N:
            a=max(0,i-O); b=min(N,i+W+O); z=enc(x[...,a*1920:b*1920]).latent_dist.sample(); out.append(z[...,i-a:i-a+min(N,i+W)-i]); i+=W
        return R(torch.cat(out,-1))
    p.vae.encode=chunked; return p
def decode(p,lat):
    lat=lat.float(); lat=lat if lat.shape[1]==64 else lat.transpose(1,2)
    W,O,hop=750,24,1920;N=lat.shape[-1];parts=[];i=0
    with torch.inference_mode():
        while i<N:
            a=max(0,i-O);b=min(N,i+W+O);x=p.vae.decode(lat[:,:,a:b]).sample[0];s=(i-a)*hop;parts.append(x[:,s:s+(min(N,i+W)-i)*hop]);i+=W
    return torch.cat(parts,1)
def sing(p,j):
    t=time.time(); src=load48(j['ins'],j.get('a',0),j.get('d')); n=src.shape[1]//1920; import math
    while math.ceil(n/25*25)!=n: n-=1
    n*=1920; src=src[:,:n]
    kw={}
    if j.get('init'):   # start from an existing take, part of the way into the noise
        t0=j['t0']; y=load48(j['init'],j.get('ia',0),n/48000)[:,:n]
        if y.shape[1]<n: y=torch.nn.functional.pad(y,(0,n-y.shape[1]))
        with torch.inference_mode(): x0=p.vae.encode(y[None]).latent_dist.sample().transpose(1,2)
        g=torch.Generator().manual_seed(j['seed']+100); kw=dict(latents=(t0*torch.randn(x0.shape,generator=g)+(1-t0)*x0).to(p.transformer.dtype),timesteps=[t for t in j['ts']])
    with torch.inference_mode():
        lat=p(**kw,prompt=j['prompt'],lyrics=j['lyrics'],audio_duration=(n//1920-.5)/25,vocal_language='vi',bpm=j['bpm'],keyscale=j['key'],timesignature='4',generator=torch.Generator().manual_seed(j['seed']),output_type='latent',num_inference_steps=j.get('steps',32),guidance_scale=j.get('cfg',7.0),shift=j.get('shift',3.0),task_type=j.get('task','lego'),track_name=j.get('track','vocals'),src_audio=src,audio_cover_strength=j.get('strength',1.0),reference_audio=load48(j['ref'],*j.get('refseg',(0,None))) if j.get('ref') else None,cfg_interval_end=j.get('cfgend',1.0)).audios
    t1=time.time(); x=decode(p,lat); pk=float(x.abs().max()); x=x/max(1,pk/.97); sf.write(j['out'],x.T.numpy(),48000,subtype='PCM_24'); print(j['out'],round(n/48000,1),'s; dit',round(t1-t),'vae',round(time.time()-t1),'peak',round(pk,2),flush=True)
if __name__=='__main__':
    J=json.load(open(sys.argv[1])); p=None; k=None
    for j in J:
        if os.path.exists(j['out']): continue
        if j['model']!=k: p=None; import gc; gc.collect(); p=pipe(j['model']); k=j['model']
        try: sing(p,j)
        except Exception as e: print('FAIL',j['out'],repr(e)[:400],flush=True)
