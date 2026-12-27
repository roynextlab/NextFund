"""Cross-sectional processing. Keep missing observations out of the sample."""
from statistics import mean, pstdev
from .data import ASSETS, visible
from .industry import industry_signal

GROUP = {a: i//4 for i, a in enumerate(ASSETS)}


def standardize(values):
    peers = {g: [v for a, v in values.items() if GROUP[a] == g] for g in set(GROUP.values())}
    residual = {a: v-mean(peers[GROUP[a]]) for a, v in values.items() if len(peers[GROUP[a]]) >= 2}
    scale = pstdev(residual.values()) if residual else 0
    return {a: v/scale for a, v in residual.items()} if scale else {a: 0.0 for a in residual}


def features(records, t):
    latest = visible(records, t)
    current = {a: r.value for a, r in latest.items() if r.period == t}
    quality = standardize(current)
    chain = standardize(industry_signal(t))
    common = sorted(quality.keys() & chain.keys())
    return {a: (quality[a], chain[a]) for a in common}, {
        "universe": len(ASSETS), "fresh": len(current), "paired": len(common),
        "excluded": sorted(set(ASSETS)-set(common))}
