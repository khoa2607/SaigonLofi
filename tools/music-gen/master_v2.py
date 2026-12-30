# Section-aware low-end automation for the V2 pilot. The takes already have a dynamic arrangement; this makes the bass wait for the chorus.
# The band under ~130 Hz is split off with a linear-phase filter and rides a gain curve (dB) per section; the rest rides a much smaller one. Nothing is compressed.
# Usage: python master_v2.py <folder with takes> <out folder>
import sys, os, json, numpy as np, soundfile as sf
# seconds where each section starts, found by locating the sung lines in the take (seed 1)
MAP = {
 "di-them-vong-nua": "0 intro,26 verse,49.5 pre,61.6 chorus,85 verse,98 pre,109.6 chorus,134 bridge,148 build,160 final",
 "de-mai-tinh": "0 intro,16 verse,33 pre,50.3 chorus,83.5 verse,93.2 pre,102.4 chorus,126.5 bridge,142 build,146 final",
 "lo-lung": "0 intro,34 verse,47.5 pre,60.5 chorus,86 verse,99 pre,110.9 chorus,127 solo,157 bridge,170 build,183.2 final",
 "ra-khoi-thanh-pho": "0 intro,35 verse,55 pre,71.8 chorus,105 solo,126 verse,144.5 pre,156.2 final",
 "minh-la-gi": "0 intro,20 verse,52 pre,61.3 chorus,85 verse,98 pre,108.2 chorus,130 bridge,140 build,160.5 final",
}
LOW = dict(intro=-12, verse=-8, pre=-6, chorus=1, solo=0, bridge=-6, build=-7, final=2.5)
REST = dict(intro=-1, verse=-1.5, pre=-1, chorus=0, solo=0, bridge=-1.5, build=-1, final=.5)
def lowband(x, sr, fc=130, n=8191):
    t = np.arange(n) - n // 2; h = np.sinc(2 * fc / sr * t) * np.blackman(n); h /= h.sum(); L = 1 << int(np.ceil(np.log2(len(x) + n)))
    return np.stack([np.fft.irfft(np.fft.rfft(x[:, c], L) * np.fft.rfft(h, L), L)[n // 2:n // 2 + len(x)] for c in range(x.shape[1])], 1)
def sections(i, low, sr):
    out = []; e = np.sqrt(np.convolve((low ** 2).sum(1)[::48], np.ones(20) / 20, "same")); r = sr / 48
    for part in MAP[i].split(","):
        t, name = part.split(); t = float(t)
        if name in ("chorus", "final"):   # land on the low-end attack nearest to the first sung word (it falls on or just before it)
            a, b = int((t - 1.2) * r), int((t + .5) * r); d = e[a + 60:b + 60] - e[a:b]; t = (a + int(d.argmax())) / r + .02
        out.append((round(t, 2), name))
    return out
def curve(sec, table, n, sr):
    ts, gs = [0], [table[sec[0][1]]]
    for t, name in sec[1:]:
        ramp = .05 if name in ("chorus", "final") else 1.2
        ts += [t - (.02 if ramp < .1 else 0), t + ramp]; gs += [gs[-1], table[name]]
    return 10 ** (np.interp(np.arange(n) / sr, ts, gs) / 20)[:, None]
if __name__ == "__main__":
    src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True); info = {}
    for i in MAP:
        x, sr = sf.read(f"{src}/{i}_1.wav"); low = lowband(x, sr); sec = sections(i, low, sr); n = len(x)
        y = low * curve(sec, LOW, n, sr) + (x - low) * curve(sec, REST, n, sr); k = int(6 * sr); y[-k:] *= np.cos(np.linspace(0, np.pi / 2, k))[:, None]
        y *= .89 / max(.89, np.abs(y).max()); sf.write(f"{dst}/{i}.wav", y, sr, subtype="PCM_24"); yl = lowband(y, sr)
        db = lambda z: round(float(10 * np.log10((z ** 2).mean() + 1e-9)), 1); rows = []
        for (t, name), e in zip(sec, [s[0] for s in sec[1:]] + [n / sr - 6]): a, b = int(t * sr), int(e * sr); rows.append((t, name, db(low[a:b]), db(yl[a:b]), db(y[a:b])))
        info[i] = rows; print(i); [print("  %6.1f %-7s bass before %6.1f after %6.1f  level %6.1f" % r) for r in rows]
    json.dump(info, open(f"{dst}/sections.json", "w"))
