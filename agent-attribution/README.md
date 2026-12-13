# Who is steering this AI agent? (Track 3: Attribute)

**One-sentence version:** you can tell a self-running AI agent from a human-steered one by *when* it acts, but an agent that knows this can fake it, so timing alone is not enough.

## Try it
Open `demo.html` in a browser (no install). Pick who is really behind the agent, then tick "try to hide". You'll see three clues and our guess. Without hiding the guess is right; with hiding it's wrong.

## The three clues
1. **Clockwork:** does it act on a fixed rhythm all day? (autonomous agents often run on a timer)
2. **Sleeps:** does it go quiet for hours each night? (humans sleep)
3. **Reply speed:** when someone messages it, does it answer at the next timer tick, or after a human-sized pause?

## What we found
- In a simulation, a classifier using timing clues like these got **88%** right on six actor types when nobody hides (96% when grouped into four coarse types).
- When the agent copies the other kind's habits, accuracy fell to **about 0%**. Tweaking the classifier did not fix it.
- So: timing is easy to read but easy to fake. Defences need clues the agent can't cheaply control, such as signed identity from the vendor or probes that make it reveal itself. We have **not** tested those.

## Honest limits
Everything is synthetic and based on our own assumptions. One run, no real agents, our own simple evasions.

## Files
`demo.html` the explainer · `sim.py`, `features.py`, `evaluate.py`, `results.json` the simulation behind the numbers (`pip install numpy scikit-learn && python3 evaluate.py 150`).

Do not publish before the Apart infohazard review.
