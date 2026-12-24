import sherpa_onnx,sys,json,numpy as np,os
from scipy.io import wavfile
from scipy.signal import resample_poly
os.chdir('/tmp/claude-0/s/582937440022/scratchpad/rt'); a='asr/sherpa-onnx-whisper-small/'
r=sherpa_onnx.OfflineRecognizer.from_whisper(encoder=a+'small-encoder.int8.onnx',decoder=a+'small-decoder.int8.onnx',tokens=a+'small-tokens.txt',language='hi',task='transcribe',num_threads=int(os.environ.get('NT','2')))
for n in sys.argv[1:]:
    x=wavfile.read(f'../jan/vo/{n}.vo.wav')[1]/32768; x=resample_poly(x,160,441); T=json.load(open(f'../jan/'+('eng' if int(n[:2])%2 else 'eng2')+f'/tl/{n}.json'))['L']; 
    for i,(s,e) in enumerate(T):
        if 'LN' in os.environ and i not in [int(q)%len(T) for q in os.environ['LN'].split(',')]: continue
        st=r.create_stream(); st.set_option('max_tokens_per_second','30'); st.accept_waveform(16000,np.pad(x[int(s*16000):int(e*16000)],(int(os.environ.get("PRE","3000")),int(os.environ.get("POST","8000")))).astype('f4')); r.decode_stream(st); print(n[:2],i,st.result.text[:160],flush=True)
