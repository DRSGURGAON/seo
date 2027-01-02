import sherpa_onnx,sys,json,numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
a='../../rt/asr/sherpa-onnx-whisper-small/'; n=sys.argv[1]
r=sherpa_onnx.OfflineRecognizer.from_whisper(encoder=a+'small-encoder.int8.onnx',decoder=a+'small-decoder.int8.onnx',tokens=a+'small-tokens.txt',language='hi',task='transcribe',num_threads=1)
x=resample_poly(wavfile.read(f'vo/{n}.vo.wav')[1]/32768,160,441)
for i,(s,e) in enumerate(json.load(open(f'tl/{n}.json'))['L']):
    if str(i) not in sys.argv[2].split(','): continue
    st=r.create_stream(); st.set_option('max_tokens_per_second','30'); st.accept_waveform(16000,np.pad(x[int(s*16000):int(e*16000)],(3000,8000)).astype('f4')); r.decode_stream(st); print(n[4:12],i,round(e-s,1),st.result.text[:150],flush=True)
