"""Attribution features. Groups let us ablate which signals survive evasion."""
import numpy as np
from sim import DAY

GROUPS = {
    "tick": ["tick_R", "tick_Rn", "start_iat_cv"],
    "circadian": ["circ_R24", "empty_arc_h", "night_frac"],
    "causal": ["lat_med", "lat_fast10", "lat_fast300", "lat_cv", "lat_tick_cv"],
    "burst": ["burst_gap_med", "burst_gap_cv", "burst_size_mean", "burst_size_max"],
    "volume": ["log_n", "log_iat_med", "iat_cv", "long_gap_frac"],
}
NAMES = [f for g in GROUPS.values() for f in g]
PERIODS = np.geomspace(120, 7200, 160)


def _starts(a, gap=120):
    if a.size == 0:
        return a, np.array([0])
    br = np.where(np.diff(a) > gap)[0] + 1
    idx = np.concatenate([[0], br])
    sizes = np.diff(np.concatenate([idx, [a.size]]))
    return a[idx], sizes


def extract(tr):
    a, e = tr["acts"], tr["ext"]
    f = {}
    s, sizes = _starts(a)
    f["log_n"] = np.log1p(a.size)
    iat = np.diff(a) if a.size > 1 else np.array([1.0])
    f["log_iat_med"] = np.log(np.median(iat) + 1)
    f["iat_cv"] = iat.std() / (iat.mean() + 1e-9)
    f["long_gap_frac"] = float((iat > 3600).mean())
    # tick alignment of burst starts (Rayleigh over candidate periods)
    if s.size >= 4:
        R = np.array([abs(np.exp(2j * np.pi * s / P).mean()) for P in PERIODS])
        f["tick_R"], f["tick_Rn"] = R.max(), R.max() * np.sqrt(s.size)
        si = np.diff(s)
        f["start_iat_cv"] = si.std() / (si.mean() + 1e-9)
    else:
        f["tick_R"] = f["tick_Rn"] = f["start_iat_cv"] = 0.0
    # circadian: hour-of-day coverage of burst starts (timezone-free)
    if s.size:
        hrs = (s % DAY) / 3600
        f["circ_R24"] = abs(np.exp(2j * np.pi * hrs / 24).mean())
        cover = np.zeros(24, bool)
        cover[np.floor(hrs).astype(int) % 24] = True
        # largest circular empty arc
        c2 = np.concatenate([cover, cover])
        best = cur = 0
        for x in c2:
            cur = 0 if x else cur + 1
            best = max(best, cur)
        f["empty_arc_h"] = min(best, 24)
        # density in the quietest 8h window vs overall (0 = a clear sleep gap)
        h = np.bincount(np.floor(hrs).astype(int) % 24, minlength=24)
        w = np.array([h[(i + np.arange(8)) % 24].sum() for i in range(24)])
        f["night_frac"] = w.min() / max(h.sum(), 1)
    else:
        f["circ_R24"] = f["empty_arc_h"] = f["night_frac"] = 0.0
    # causal timing: latency from external inbound to next agent action
    lat, react_t = [], []
    for ev in e:
        i = np.searchsorted(a, ev)
        if i < a.size and a[i] - ev < 6 * 3600:
            lat.append(a[i] - ev); react_t.append(a[i])
    lat = np.array(lat)
    if lat.size:
        f["lat_med"] = np.log(np.median(lat) + 1)
        f["lat_fast10"] = float((lat < 10).mean())
        f["lat_fast300"] = float((lat < 300).mean())
        f["lat_cv"] = lat.std() / (lat.mean() + 1e-9)
        # how far reaction times sit from the nearest multiple of the dominant tick period
        if s.size >= 4:
            P = PERIODS[R.argmax()]
            ph = (np.array(react_t) % P) / P
            f["lat_tick_cv"] = float(abs(np.exp(2j * np.pi * ph).mean()))
        else:
            f["lat_tick_cv"] = 0.0
    else:
        f.update(lat_med=np.log(6 * 3600), lat_fast10=0.0, lat_fast300=0.0, lat_cv=0.0, lat_tick_cv=0.0)
    # burst shape
    g = np.concatenate([np.diff(a[i:i + n]) for i, n in zip(np.cumsum(np.concatenate([[0], sizes[:-1]])), sizes) if n > 1] or [np.array([30.0])])
    f["burst_gap_med"] = np.log(np.median(g) + 1)
    f["burst_gap_cv"] = g.std() / (g.mean() + 1e-9)
    f["burst_size_mean"] = float(sizes.mean())
    f["burst_size_max"] = float(sizes.max())
    return f


def matrix(traces, names=NAMES):
    X = np.array([[extract(t)[n] for n in names] for t in traces], float)
    y = np.array([t["actor"] for t in traces])
    return X, y
