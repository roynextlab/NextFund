"""Paired diagnostics for the public synthetic panel. All scores use matured inputs."""
from statistics import mean
from replay import rank_ic, ranks
from .data import facts, outcomes
from .factors import features, standardize
from .industry import links
from .model import train, score
from .strategy import select, settle


def avg(values):
    usable = [v for v in values if v is not None]
    return mean(usable) if usable else None


def buckets(signal, returns):
    # Tied values share their average rank, including at bucket boundaries.
    positions = ranks(signal)
    groups = [[], [], []]
    for a, rank in positions.items():
        groups[min(2, int((rank + .5)*3/len(signal)))].append(returns[a])
    return [avg(g) for g in groups]


def research():
    records = list(facts())
    panel = {t: features(records, t)[0] for t in range(28)}
    previous = [()] * 4
    sessions = []
    for t in range(8, 28):
        inputs = panel[t]
        assets = sorted(inputs)
        past = standardize(outcomes(t-2))
        lag = standardize({a: mean([outcomes(t-j)[a] for j in range(2, 5)]) for a in assets})
        signals = [{a: inputs[a][i] for a in assets} for i in (0, 1)]
        signals.extend([{a: past[a] for a in assets}, lag])
        expanding, _ = train(panel, t)
        rolling, _ = train({s: panel[s] for s in range(t-7, t-1)}, t)
        weights = [(1, 0), expanding, rolling, (.5, .5)]
        books = []
        realized = {a: outcomes(t)[a] for a in assets}
        for i, w in enumerate(weights):
            scores = score(inputs, w)
            basket = select(scores)
            book = settle(previous[i], basket, realized, 0)
            previous[i] = basket
            book.update(weights=w, ic=rank_ic(scores, realized))
            books.append(book)
        sessions.append(dict(t=t, books=books, n=len(assets),
                             ic=[rank_ic(s, realized) for s in signals],
                             buckets=[buckets(s, realized) for s in signals],
                             corr=[[rank_ic(x, y) for y in signals] for x in signals],
                             orders=[t % 5 - 2, t % 3 - 1]))
    return dict(sessions=sessions, links=[vars(edge) for edge in links()])
