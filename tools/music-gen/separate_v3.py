# Usage: CKPT=<MelBandRoformer.ckpt> python separate_v3.py song.wav outbase ...   -> outbase.voc.wav, outbase.ins.wav
# Mel-band RoFormer (Kim) vocal separation; instrumental = mix - vocals, chunked with overlap-add at 44.1 kHz
import os,sys,torch,numpy as np,subprocess,soundfile as sf,time
from bs_roformer import MelBandRoformer
torch.set_num_threads(4)
CK=os.environ['CKPT']
m=MelBandRoformer(dim=384,depth=6,stereo=True,num_stems=1,time_transformer_depth=1,linear_transformer_depth=0,freq_transformer_depth=1,num_bands=60,dim_head=64,heads=8,attn_dropout=0,ff_dropout=0,flash_attn=True,dim_freqs_in=1025,sample_rate=44100,stft_n_fft=2048,stft_hop_length=441,stft_win_length=2048,stft_normalized=False,mask_estimator_depth=2)
sd=torch.load(CK,map_location='cpu',weights_only=True); sd=sd.get('state_dict',sd); import re; sd={re.sub(r'^layers\.(\d+)\.([01])\.',lambda q:f'layers.{q[1]}.{int(q[2])+1}.',k):v for k,v in sd.items()}; print(m.load_state_dict(sd,strict=True),flush=True); m.eval()
def sep(f):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','2','-ar','44100','-f','f32le','-'],capture_output=True).stdout
    x=torch.from_numpy(np.frombuffer(r,np.float32).copy().reshape(-1,2).T); N=x.shape[1]; C=352800; H=C*3//4
    p=torch.nn.functional.pad(x,(C,2*C)); out=torch.zeros_like(p); r=C//4; w=torch.ones(C); w[:r]=torch.linspace(0,1,r); w[-r:]=torch.linspace(1,0,r); 
    ws=torch.zeros(p.shape[1])
    with torch.inference_mode():
        for a in range(0,p.shape[1]-C+1,H):
            y=m(p[None,:,a:a+C]); y=y.reshape(2,-1); out[:,a:a+y.shape[1]]+=y*w[:y.shape[1]]; ws[a:a+C]+=w
    v=(out/ws.clamp(min=1e-3))[:,C:C+N]; return x.numpy(),v.numpy()
if __name__=='__main__':
    for f,o in zip(sys.argv[1::2],sys.argv[2::2]):
        t=time.time(); x,v=sep(f); sf.write(o+'.voc.wav',v.T,44100,subtype='FLOAT'); sf.write(o+'.ins.wav',(x-v).T,44100,subtype='FLOAT'); print(o,round(time.time()-t),'s',flush=True)
