"""Compare a fixed factor and a fitted two-factor score on identical rows."""
import argparse
import json
from statistics import mean
from replay import rank_ic
from .data import facts, outcomes
from .industry import links
from .factors import features
from .model import train, score
from .strategy import select, settle, drawdown
from .review import review


def run(cost=5, used=()):
    records = list(facts())
    panel, audit = {}, {}
    for t in range(28):
        panel[t], audit[t] = features(records, t)
    previous = {"base": (), "candidate": ()}
    rows = []
    skipped = []
    for t in range(8, 28):
        if not panel[t]:
            skipped.append(t)
            continue
        weights, dates = train(panel, t)
        row = dict(t=t, training=dates, weights=weights, coverage=audit[t],
                   edges=sum(e.start <= t <= e.end for e in links()))
        scores = {"base": score(panel[t], (1, 0)), "candidate": score(panel[t], weights)}
        baskets = {k: select(v) for k, v in scores.items()}
        realized = outcomes(t)
        for k in scores:
            row[k] = settle(previous[k], baskets[k], realized, cost)
            row[k]["ic"] = rank_ic(scores[k], {a: realized[a] for a in scores[k]})
            previous[k] = baskets[k]
        rows.append(row)
    stats = {}
    for k in previous:
        book = [r[k] for r in rows]
        stats[k] = {m: mean(r[m] for r in book) for m in ("ic", "net_bp", "gross_bp", "traded")}
        stats[k]["drawdown"] = drawdown(book)
    stats["delta_bp"] = stats["candidate"]["net_bp"] - stats["base"]["net_bp"]
    return dict(cost_bp=cost, skipped=skipped, sessions=len(rows), stats=stats,
                review=review(rows, stats, used), rows=rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cost", type=int, choices=[0, 5, 10, 20], default=5)
    parser.add_argument("--details", action="store_true")
    parser.add_argument("--reuse", action="store_true", help="simulate a previously reviewed window")
    args = parser.parse_args()
    result = run(args.cost, [(8, 27)] if args.reuse else [])
    if not args.details:
        del result["rows"]
    print(json.dumps(result, indent=2, allow_nan=False))
