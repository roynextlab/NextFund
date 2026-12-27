"""Expanding-window ridge regression with two inputs, no intercept."""
from .data import outcomes


def train(panel, t, penalty=2.0):
    if penalty <= 0:
        raise ValueError("positive penalty required")
    xx = yy = penalty
    xy = xb = yb = 0.0
    dates = []
    for s in sorted(panel):
        if s+2 > t or not panel[s]:
            continue
        dates.append(s)
        labels = outcomes(s)
        for a, (x, y) in panel[s].items():
            xx += x*x
            yy += y*y
            xy += x*y
            xb += x*labels[a]
            yb += y*labels[a]
    if len(dates) < 4:
        raise ValueError("insufficient mature sessions")
    determinant = xx*yy - xy*xy
    return ((xb*yy-yb*xy)/determinant, (yb*xx-xb*xy)/determinant), dates


def score(rows, weights):
    return {a: x*weights[0]+y*weights[1] for a, (x, y) in rows.items()}
