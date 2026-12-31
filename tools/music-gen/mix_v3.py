# V3: put a new vocal on the kept beat. The beat is the instrumental stem of the V2 master (untouched).
# Usage: python mix_v3.py <old.ins.wav> <old.voc.wav> <new.ins.wav> <new.voc.wav> <bpm> <sections.json> <id> <out.wav>
import sys, json, numpy as np, soundfile as sf
from scipy.signal import fftconvolve
from pedalboard import Pedalboard, HighpassFilter, LowpassFilter, Compressor, PeakFilter, HighShelfFilter, Reverb, Delay, PitchShift
SR = 44100
def env(x, h=441): m = np.abs(x).mean(1); n = len(m) // h; return m[:n * h].reshape(n, h).mean(1)
def offset(a, b):   # seconds b must be moved later to match a, from onset envelopes; overall and in four parts (drift check)
    def one(p, q):
        p, q = np.maximum(0, np.diff(p)), np.maximum(0, np.diff(q)); n = min(len(p), len(q)); p, q = p[:n] - p[:n].mean(), q[:n] - q[:n].mean(); L = 1 << int(np.ceil(np.log2(2 * n)))
        c = np.fft.irfft(np.fft.rfft(p, L) * np.conj(np.fft.rfft(q, L)), L); c = np.concatenate([c[-60:], c[:61]]) / np.sqrt((p ** 2).sum() * (q ** 2).sum()); k = int(c.argmax()); return (k - 60) / 100, round(float(c[k]), 2)
    A, B = env(a), env(b); n = min(len(A), len(B)); return one(A, B), [one(A[i * n // 4:(i + 1) * n // 4], B[i * n // 4:(i + 1) * n // 4]) for i in range(4)]
loud = lambda p, w: np.sqrt(np.maximum(0, fftconvolve(p, np.ones(w) / w, "same")))   # smoothed level of a power signal
def active(x, a, b):  # level while singing
    s = x[int(a * SR):int(b * SR)]; n = len(s) // 8820
    if not n: return None
    e = (s[:n * 8820].reshape(n, -1) ** 2).mean(1); e = e[e > 1e-4 * .3]; return 10 * np.log10(e.mean()) if len(e) > 2 else None
def mix(ins, ov, nv, bpm, sec, shift=0.0, trim=0.0):
    n = len(ins); v = np.zeros_like(ins); k = int(round(shift * SR)); s = nv[max(0, -k):]; a = max(0, k); m = min(n - a, len(s)); v[a:a + m] = s[:m]
    # expander: keep separation residue out of the gaps, leave breaths
    e = loud((v ** 2).mean(1), 2205); g = np.clip((20 * np.log10(e + 1e-6) + 58) / 10, 0, 1); g = fftconvolve(g, np.hanning(4410) / np.hanning(4410).sum(), "same"); v *= g[:, None]
    ends = [t for t, *_ in sec[1:]] + [n / SR]; ts, gs = [], []
    # wordless parts (intro, solo, outro): no voice where the old version had none
    free = np.zeros(n, bool); o = np.zeros(n); q = loud((ov[:n] ** 2).mean(1), 44100); o[:len(q)] = q
    for (t, name, *_), b in zip(sec, ends):
        if name in ("intro", "solo"): free[int(t * SR):int(max(t, b - 1.5) * SR)] = True
    free[int((sec[-1][0] + 24) * SR):] = True; v *= fftconvolve(np.where(free & (o < 10 ** (-45 / 20)), 0., 1.), np.hanning(13230) / np.hanning(13230).sum(), "same")[:, None]
    for (t, name, *_), b in zip(sec, ends):   # follow the old vocal's level per section, so the voice sits in the beat as before
        o, w = active(ov, t, b), active(v, t, b); d = 0 if o is None or w is None else float(np.clip(o - w, -9, 0 if name in ("intro", "solo") else 9)); ts += [t, max(t, b - .4)]; gs += [d, d]
    v *= (10 ** (np.interp(np.arange(n) / SR, ts, gs) / 20))[:, None]
    dry = Pedalboard([HighpassFilter(95), PeakFilter(280, -2, .9), Compressor(threshold_db=-22, ratio=2.5, attack_ms=12, release_ms=140), PeakFilter(3200, 1.5, .8), HighShelfFilter(10500, -1)])(v.T.astype(np.float32), SR)
    # de-ess: turn the 5.5-9.5 kHz band down when it jumps out
    F = np.fft.rfftfreq(n, 1 / SR); band = ((F > 5500) & (F < 9500)).astype(np.float32); s = np.stack([np.fft.irfft(np.fft.rfft(c) * band, n) for c in dry]); se = loud((s ** 2).mean(0), 441); fe = loud((dry ** 2).mean(0), 4410) + 1e-6
    cut = np.clip(20 * np.log10(se / fe + 1e-6) + 9, 0, 6); dry = dry - s * (1 - 10 ** (-cut / 20))
    room = Pedalboard([HighpassFilter(250), LowpassFilter(7000), Reverb(room_size=.45, damping=.5, wet_level=1, dry_level=0, width=1)])(dry.astype(np.float32), SR)
    echo = Pedalboard([HighpassFilter(400), LowpassFilter(3800), Delay(delay_seconds=60 / bpm * .75, feedback=.22, mix=1)])(dry.astype(np.float32), SR)
    big = np.zeros(n)
    for (t, name, *_), b in zip(sec, ends):
        if name in ("chorus", "final"): big[int(t * SR):int(b * SR)] = 1 if name == "final" else .75
    big = fftconvolve(big, np.ones(8820) / 8820, "same")
    dbl = np.zeros_like(dry)   # two quiet, slightly late and detuned copies left and right, choruses only
    for ch, (c, ms) in enumerate(((.09, 17), (-.08, 23))):
        q = Pedalboard([PitchShift(c), HighpassFilter(200)])(dry.mean(0, keepdims=True).astype(np.float32), SR)[0]; r = int(ms / 1000 * SR); dbl[ch, r:] = q[:n - r]
    wet = dry + room * (.10 + .05 * big) + echo * (.06 + .06 * big) + dbl * big * .22
    lv = lambda x: 10 * np.log10((x ** 2).mean() + 1e-10)   # the voice ends up as loud against the beat as the old one was; the beat itself is added untouched
    wet = wet * 10 ** ((lv(ov) - lv(wet.T) + trim) / 20); y = ins + wet.T; return y / max(1, np.abs(y).max() / .97), wet.T, gs[::2]
if __name__ == "__main__":
    oi, ov, ni, nv = [sf.read(f)[0] for f in sys.argv[1:5]]; bpm = float(sys.argv[5]); sec = json.load(open(sys.argv[6]))[sys.argv[7]]; out = sys.argv[8]
    o, parts = offset(oi, ni); print("offset", o, "parts", parts); y, w, g = mix(oi, ov, nv, bpm, sec, o[0], float(sys.argv[9]) if len(sys.argv) > 9 else 0)
    sf.write(out, y, SR, subtype="PCM_24"); sf.write(out.replace(".wav", ".voc.wav"), w, SR, subtype="PCM_24"); print("gain per section", [round(q, 1) for q in g])
