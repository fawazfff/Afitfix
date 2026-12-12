import numpy as np, json, sys
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import confusion_matrix
import sim, features as F

N = int(sys.argv[1]) if len(sys.argv) > 1 else 150
CLS = sorted(sim.ACTORS)
def mk(seed, ev=None): return F.matrix(sim.make_dataset(N, seed, ev))
def fit(X, y, cols): return GradientBoostingClassifier(n_estimators=120, max_depth=3, random_state=0).fit(X[:, cols], y)
def idx(names): return [F.NAMES.index(n) for n in names]
ALL = idx(F.NAMES)

Xtr, ytr = mk(1)
Xte, yte = mk(2)
ev_sets = {e: mk(10 + i, e) for i, e in enumerate(sim.EVASIONS)}
ev_train = {e: mk(20 + i, e) for i, e in enumerate(sim.EVASIONS)}
res = {}

# A. clean, 6-class + coarse "who is steering" grouping
m = fit(Xtr, ytr, ALL); p = m.predict(Xte[:, ALL])
res["clean_acc"] = float((p == yte).mean())
res["clean_confusion"] = confusion_matrix(yte, p, labels=CLS).tolist()
coarse = {1: "autonomous", 2: "autonomous", 3: "loose", 4: "human", 5: "human", 6: "hijack"}
res["clean_coarse_acc"] = float(np.mean([coarse[a] == coarse[b] for a, b in zip(p, yte)]))

# B. train clean -> test evasive (accuracy on the evaded classes only)
def on_targets(e, model, cols):
    X, y = ev_sets[e]; mask = np.isin(y, sim.EVASION_TARGET[e])
    return float((model.predict(X[mask][:, cols]) == y[mask]).mean())
res["evasion_naive"] = {e: on_targets(e, m, ALL) for e in sim.EVASIONS}

# C. leave-one-evasion-out adversarial training: train on clean + the OTHER evasions, test on the held-out one
res["evasion_loo_adv"] = {}
for e in sim.EVASIONS:
    Xa = np.vstack([Xtr] + [ev_train[o][0] for o in sim.EVASIONS if o != e])
    ya = np.concatenate([ytr] + [ev_train[o][1] for o in sim.EVASIONS if o != e])
    res["evasion_loo_adv"][e] = on_targets(e, fit(Xa, ya, ALL), ALL)

# D. ablation: which feature group survives evasion (naive training, single group removed / single group alone)
res["ablation_drop"], res["ablation_only"] = {}, {}
for g, names in F.GROUPS.items():
    keep = idx([n for n in F.NAMES if n not in names]); only = idx(names)
    for key, cols in (("ablation_drop", keep), ("ablation_only", only)):
        mm = fit(Xtr, ytr, cols)
        res[key][g] = {"clean": float((mm.predict(Xte[:, cols]) == yte).mean()),
                       **{e: on_targets(e, mm, cols) for e in sim.EVASIONS}}
json.dump(res, open("results.json", "w"), indent=1)
print(json.dumps(res, indent=1))
