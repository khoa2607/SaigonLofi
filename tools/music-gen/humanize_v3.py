# The generated voices sit within about 10 cents of the exact semitone on every held note, with almost no vibrato: one reason they read as synthetic.
# This moves pitch by small amounts with a gliding delay line (no resynthesis, so no new vocal artefacts): a little per-note drift, a short scoop into some phrase starts,
# and late, shallow vibrato on some long notes only. Timing moves by a few milliseconds as a side effect. Deterministic per song.
import sys, zlib, numpy as np, soundfile as sf, pyworld as pw
from scipy.signal import resample_poly
def notes(st):   # steady notes: runs within a semitone, at least 180 ms
    out, a, n = [], 0, len(st)
    while a < n - 36:
        w = st[a:a + 36]
        if np.isnan(w).any() or np.ptp(w) > 1.2: a += 4; continue
        b = a + 36
        while b < n and not np.isnan(st[b]) and abs(st[b] - np.median(st[a:b])) < .8: b += 1
        out.append((a, b)); a = b
    return out
def humanize(x, sr, seed, amount=1.0):
    R = np.random.default_rng(zlib.crc32(seed.encode())); m = resample_poly(x.mean(1), 160, 441).astype(np.float64); f0, t = pw.dio(m, 16000, f0_floor=75, f0_ceil=900, frame_period=5); f0 = pw.stonemask(m, f0, t, 16000)
    st = np.where(f0 > 0, 12 * np.log2(np.maximum(f0, 1) / 440) + 69, np.nan); n = len(st); c = np.zeros(n); g = np.zeros(n); N = notes(st); vib = scoop = 0; last = -999
    for a, b in N:
        L = (b - a) * .005; k = np.arange(b - a) * .005; e = np.minimum(1, np.minimum(k / .05, (L - k) / .05)); off = float(np.clip(R.normal(0, 14), -26, 26)); d = off * e
        if a - last > 60 and L > .22 and R.random() < .55: d = d - R.uniform(18, 38) * np.exp(-k / .07) * np.minimum(1, k / .01); scoop += 1   # first note of a phrase
        s = st[a:b] - np.convolve(np.pad(st[a:b], 20, "edge"), np.ones(41) / 41, "valid"); calm = s[10:-10].std() < .1 if b - a > 40 else False
        if L > .6 and calm and R.random() < .7:
            on = L * R.uniform(.35, .5); r = np.clip((k - on) / .3, 0, 1) * np.clip((L - k) / .08, 0, 1); f = R.uniform(5.0, 5.8); ph = 2 * np.pi * np.cumsum(f * (1 + .04 * np.sin(2 * np.pi * .9 * k + R.uniform(0, 6)))) * .005; dep = R.uniform(16, 28); d = d + dep * r * np.sin(ph); g[a:b] += .35 * r * np.sin(ph - .6); vib += 1
        c[a:b] += d; last = b
    dr = np.convolve(R.normal(0, 1, n + 400), np.hanning(240) / np.hanning(240).sum(), "same")[:n]; c = (c + dr / (dr.std() + 1e-9) * 4) * amount
    # cents -> read position; the accumulated shift leaks back to zero so the voice never leaves the beat
    dt = .005; pos = np.zeros(n); p = 0.0
    for i in range(n): p += (2 ** (c[i] / 1200) - 1) * dt - p * dt / (.35 if np.isnan(st[i]) else 2.5); pos[i] = p
    T = np.arange(len(x)) / sr; q = (T + np.interp(T, t[:n], pos)) * sr; gain = 10 ** (np.interp(T, t[:n], g) / 20); i0 = np.clip(q.astype(np.int64), 1, len(x) - 3); u = (q - i0)[:, None]
    a, b, d, e = x[i0 - 1], x[i0], x[i0 + 1], x[i0 + 2]; y = b + .5 * u * (d - a + u * (2 * a - 5 * b + 4 * d - e + u * (3 * (b - d) + e - a)))   # Catmull-Rom
    return y * gain[:, None], dict(notes=len(N), scoops=scoop, vibrato=vib, max_shift_ms=round(float(np.abs(pos).max() * 1000), 1))
if __name__ == "__main__":
    x, sr = sf.read(sys.argv[1]); y, i = humanize(x, sr, sys.argv[3]); sf.write(sys.argv[2], y, sr, subtype="FLOAT"); print(sys.argv[3], i)
