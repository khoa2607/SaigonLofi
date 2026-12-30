import torch,time,sys,json,os,soundfile as sf
torch.set_num_threads(4)
from diffusers import AceStepPipeline
t=time.time()
pipe=AceStepPipeline.from_pretrained("ACE-Music/acestep-v15-xl-turbo-diffusers",torch_dtype=torch.bfloat16,local_files_only=True)
pipe.vae.to(torch.float32)
print('load',time.time()-t,flush=True)
def make(k,out,seed,dur=None):
    t=time.time()
    with torch.inference_mode():
        lat=pipe(prompt=k['prompt'],lyrics=k['lyrics'],audio_duration=float(dur or k['dur']),vocal_language=k.get('lang') or 'en',bpm=k.get('bpm'),keyscale=k.get('key'),timesignature=k.get('ts','4'),generator=torch.Generator().manual_seed(seed),output_type='latent',num_inference_steps=8).audios
        t1=time.time(); lat=lat.float()
        if lat.shape[1]!=64: lat=lat.transpose(1,2)
        # decode in overlapping windows
        W,O=750,24;hop=1920;N=lat.shape[-1];parts=[];i=0
        while i<N:
            a=max(0,i-O);b=min(N,i+W+O);x=pipe.vae.decode(lat[:,:,a:b]).sample[0];s=(i-a)*hop;parts.append(x[:,s:s+(min(N,i+W)-i)*hop]);i+=W
        x=torch.cat(parts,1)
    x=x/max(1.0,x.abs().max()/0.97)
    sf.write(out,x.T.numpy(),48000,subtype='PCM_16'); print(out,x.shape[1]/48000,'s; dit',round(t1-t),'vae',round(time.time()-t1),flush=True)
if __name__=='__main__':
    todo=json.load(open(sys.argv[1]))
    for k in todo:
        for seed in k.get('seeds',[1]):
            o=f"out/{k['id']}_{seed}.wav"
            if not os.path.exists(o): make(k,o,seed)
