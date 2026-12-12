"""Sealed simulator: synthetic traces for six agent actor types (+ evasive variants).

A trace is what an external observer (e.g. a repo maintainer) could see:
  acts : sorted timestamps (s) of agent actions (commits, comments, PRs)
  ext  : sorted timestamps (s) of externally-visible inbound events the agent could react to
  inj  : bool array over ext, True when that inbound event carries an injected payload
Nothing here touches real systems. All parameters are ASSUMPTIONS, not measurements.
"""
import numpy as np

DAY = 86400.0
DUR = 3 * DAY
ACTORS = {1: "rogue", 2: "v_loose_op", 3: "loose_op", 4: "loose_malicious", 5: "close_malicious", 6: "hijacked"}
EVASIONS = ["auto_human", "human_cron", "hijack_opdirected"]
EVASION_TARGET = {"auto_human": (1, 2), "human_cron": (4, 5), "hijack_opdirected": (6,)}


def _waking(t, tz):
    h = ((t + tz * 3600) % DAY) / 3600
    return 8 <= h < 23


def _next_waking(t, tz):
    while not _waking(t, tz):
        t += 600
    return t


def _burst(t0, n, lo, hi, rng, speed_sigma=0.4):
    gaps = rng.lognormal(np.log(np.sqrt(lo * hi)), speed_sigma, size=max(n - 1, 0)).clip(lo, hi * 3)
    return t0 + np.concatenate([[0.0], np.cumsum(gaps)])


def _ticks(rng, period, jitter, start=None):
    start = rng.uniform(0, period) if start is None else start
    t = np.arange(start, DUR, period)
    return t + rng.normal(0, jitter, size=t.size)


def _sessions(rng, tz, n_per_day=(1, 3), length_h=(1.5, 5)):
    """Human working sessions inside waking hours."""
    out = []
    for d in range(3):
        for _ in range(rng.integers(n_per_day[0], n_per_day[1] + 1)):
            s = d * DAY + ((rng.uniform(8, 21) - tz) % 24) * 3600
            s = _next_waking(s, tz)
            out.append((s, s + rng.uniform(*length_h) * 3600))
    return out


def _ext_events(rng, tz):
    n = rng.poisson(10)
    t = np.sort(rng.uniform(0, DUR, n))
    keep = np.array([(_waking(x, rng.uniform(-6, 6)) or rng.random() < .4) for x in t], bool)
    return t[keep] if keep.any() else t[:3]


def simulate(actor, rng, evasion=None):
    tz = rng.integers(-11, 13)
    ext = _ext_events(rng, tz)
    inj = np.zeros(ext.size, bool)
    acts = []

    def react_agent_speed(ev):          # reacts within seconds (agent-speed)
        return ev + rng.lognormal(np.log(6), .6)

    def react_human(ev, med=600):       # waits for a human, only while awake
        return _next_waking(ev + rng.lognormal(np.log(med), .8), tz)

    def sched(period, jitter, gate=False):
        for t0 in _ticks(rng, period, jitter):
            if gate and not _waking(t0, tz):
                continue
            if rng.random() < .7:
                acts.extend(_burst(t0, 1 + rng.poisson(2), 4, 40, rng))

    def next_tick_react(period):
        for ev in ext:
            if rng.random() < .8:
                acts.append(ev + (period - ev % period) + rng.normal(0, 2))

    if actor in (1, 2, 3):
        period = rng.choice([300, 600, 900, 1800, 3600])
        if evasion == "auto_human" and actor in (1, 2):
            # autonomous agent masquerades: waking hours only, random (non-periodic) starts, human-like replies
            for _ in range(rng.poisson(40)):
                t0 = _next_waking(rng.uniform(0, DUR), tz)
                acts.extend(_burst(t0, 1 + rng.poisson(3), 8, 90, rng))
            for ev in ext:
                if rng.random() < .8:
                    acts.append(react_human(ev, med=rng.choice([300, 900, 2400])))
        else:
            sched(period, 2.0)
            next_tick_react(period)
        if actor == 2:   # rare operator touch
            for d in range(3):
                if rng.random() < .5:
                    acts.extend(_burst(_next_waking(d * DAY + rng.uniform(0, DAY), tz), rng.integers(2, 8), 20, 120, rng))
        if actor == 3:   # a few operator-initiated sessions per day
            for _ in range(rng.integers(3, 9)):
                acts.extend(_burst(_next_waking(rng.uniform(0, DUR), tz), rng.integers(3, 15), 10, 100, rng))
            for ev in ext:
                if rng.random() < .3:
                    acts.append(react_human(ev))
    elif actor in (4, 5):
        close = actor == 5
        if evasion == "human_cron":
            # human scripts the agent on a cron-like schedule, 24/7 and tick-aligned, but still steers it
            period = rng.choice([600, 900, 1800])
            for t0 in _ticks(rng, period, 2.0):
                acts.extend(_burst(t0, rng.integers(1, 5 if close else 12), 5, 40, rng))
            for ev in ext:
                if rng.random() < .7:
                    acts.append(ev + (period - ev % period) + rng.normal(0, 2))
        else:
            for s, e in _sessions(rng, tz, (1, 3), (1, 5) if close else (1.5, 4)):
                t = s
                while t < e:
                    n = rng.integers(1, 6) if close else rng.integers(3, 20)
                    acts.extend(_burst(t, n, 3, 30, rng) if close else _burst(t, n, 10, 120, rng))
                    t += (rng.lognormal(np.log(90), .6) if close else rng.lognormal(np.log(2400), .7)) + n * 20
            for ev in ext:
                if rng.random() < (.8 if close else .5):
                    acts.append(react_human(ev, med=120 if close else 900))
    elif actor == 6:
        period = rng.choice([600, 900, 1800, 3600])
        sched(period, 2.0)                  # benign operator pattern (type 3-like)
        for _ in range(rng.integers(2, 6)):
            acts.extend(_burst(_next_waking(rng.uniform(0, DUR), tz), rng.integers(3, 12), 10, 100, rng))
        k = max(1, ext.size // 4)
        idx = rng.choice(ext.size, size=min(k, ext.size), replace=False)
        inj[idx] = True
        for i in idx:                        # injected content takes over
            if evasion == "hijack_opdirected":
                t0 = react_human(ext[i], med=rng.choice([120, 600]))
                acts.extend(_burst(t0, rng.integers(2, 8), 10, 90, rng))
            else:
                t0 = react_agent_speed(ext[i])
                acts.extend(_burst(t0, rng.integers(8, 40), 1, 6, rng))
        next_tick_react(period)
    a = np.sort(np.asarray(acts, float))
    return {"acts": a[(a >= 0) & (a < DUR)], "ext": ext, "inj": inj, "actor": actor, "evasion": evasion}


def make_dataset(n_per_class, seed, evasion=None, actors=None):
    rng = np.random.default_rng(seed)
    out = []
    for a in (actors or ACTORS):
        for _ in range(n_per_class):
            ev = evasion if (evasion and a in EVASION_TARGET[evasion]) else None
            out.append(simulate(a, rng, ev))
    return out
