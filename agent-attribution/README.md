# Timing-based agent attribution: simulate, classify, evade (Apart Agent Attribution Hackathon, Tracks 2+3)

**Everything here is synthetic.** The simulator (`sim.py`) encodes my assumptions about how six actor types behave; no real agents, systems or incidents were observed. Results describe the simulator, not the world. Not for publication before the infohazard review.

## Method
- `sim.py`: sealed traces (agent action times + externally visible inbound events) for the six actor types, plus three evasive variants: `auto_human` (types 1-2 mimic waking hours, random starts, human-latency replies), `human_cron` (types 4-5 drive the agent on a 24/7 tick schedule), `hijack_opdirected` (type 6 reacts at human latency, small bursts).
- `features.py`: five timing feature groups: tick alignment, circadian, causal reaction latency, burst shape, volume.
- `evaluate.py`: gradient-boosted classifier; clean accuracy, naive-vs-evasion, leave-one-evasion-out adversarial training, group ablation. Raw output: `results.json` (150 traces/class, one seed, no confidence intervals).

## Results
| Test | Result |
|---|---|
| Clean 6-class accuracy | 0.883 (coarse autonomous / loose / human / hijack: 0.957) |
| Hardest clean pairs | type 1 vs 2 (36+30 confused), 3 vs 6 (17), 2 vs 3 (7) |
| Trained clean, tested on evasive variants | auto_human 0.00, human_cron 0.00, hijack_opdirected 0.07 |
| Adversarially trained on the *other* evasions | 0.01, 0.00, 0.07 |
| Ablation | no feature group alone or removed rescues any evasion (best 0.38 for tick-only on hijack) |

## Reading
1. Timing separates actor types well when nobody is evading (types 4 and 5 are perfectly separated here), but types 1/2 and 3/6 are close even without evasion.
2. Every evasion I built collapses accuracy to roughly zero, because it moves the trace into another class's region. That is by construction: each evasion copies the other class's timing. So the finding is not "the classifier is weak"; it is that **timing is a signal the actor controls**, and any timing-only attributor can be spoofed by an actor that knows the features.
3. Adversarial training on other evasions did not transfer to the held-out one, so I would not claim robustness from it.
4. Implication: pair timing with signals the actor cannot cheaply shape: identity probes, vendor attestation, and honeypot canaries (Track 1). This is a hypothesis; I have not tested it.

## Limits
Single seed; hand-set parameters; evasions are my own and non-adaptive; no real data; label noise and partial observation not modelled. Next steps: sweep parameters for sensitivity, add an adaptive evader, and add a probe-response feature channel.

Run: `pip install numpy scikit-learn && python3 evaluate.py 150`
