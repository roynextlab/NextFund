"""Target-weight accounting in basis points."""
from statistics import mean
from .factors import GROUP


def select(scores, size=3, cap=2):
    chosen = []
    for a in sorted(scores, key=lambda a: (-scores[a], a)):
        if sum(GROUP[a] == GROUP[b] for b in chosen) < cap:
            chosen.append(a)
        if len(chosen) == size:
            return tuple(chosen)
    raise ValueError("cannot fill constrained basket")


def settle(previous, chosen, realized, cost):
    if not chosen or (previous and len(previous) != len(chosen)):
        raise ValueError("expected fixed basket size")
    traded = len(set(previous) ^ set(chosen))/len(chosen)
    gross = mean(realized[a] for a in chosen)
    return dict(holdings=chosen, traded=traded, gross_bp=gross, net_bp=gross-cost*traded)


def drawdown(rows):
    nav = peak = 1.0
    worst = 0.0
    for row in rows:
        nav *= 1+row["net_bp"]/10000
        peak = max(peak, nav)
        worst = max(worst, 1-nav/peak)
    return worst
