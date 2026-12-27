"""A deterministic, offline research replay. Times are integer sessions."""
import argparse
import json
from collections import defaultdict
from statistics import mean


def fixture():
    # (asset, observation time, publication time, value)
    events = []
    outcomes = {}
    for t in range(8):
        for i, asset in enumerate("ABCD"):
            quality = (i + t // 2) % 4
            momentum = (i + t) % 4
            events.append((asset, t, t, quality))
            # Corrections become visible two sessions later.
            ret = (quality * 3 + momentum * 2 - 7) * 0.0005
            outcomes[t, asset] = (t + 1, ret)
            events.append((asset, t, t + 2, quality + (1 if i == 0 else -1)))
    return events, outcomes


def snapshot(events, t):
    latest = {}
    for asset, observed, published, value in events:
        if published < observed:
            raise ValueError("publication precedes observation")
        if published > t:
            continue
        key = (observed, published)
        if asset not in latest or key > latest[asset][0]:
            latest[asset] = key, value
        elif key == latest[asset][0] and value != latest[asset][1]:
            raise ValueError("conflicting versions")
    return {a: v for a, (_, v) in latest.items()}


def ranks(values):
    ordered = sorted(values.values())
    positions = defaultdict(list)
    for i, value in enumerate(ordered):
        positions[value].append(i)
    return {a: mean(positions[v]) for a, v in values.items()}


def rank_ic(scores, returns):
    x, y = ranks(scores), ranks(returns)
    if not x or x.keys() != y.keys():
        raise ValueError("unpaired universe")
    center = (len(x) - 1) / 2
    scale = (sum((v-center)**2 for v in x.values()) *
             sum((v-center)**2 for v in y.values())) ** 0.5
    if not scale:
        return None
    return sum((x[a]-center)*(y[a]-center) for a in x) / scale


def replay(events, outcomes, weight, bps):
    previous = set()
    rows = []
    for t in range(8):
        quality = snapshot(events, t)
        if set(quality) != set("ABCD"):
            raise ValueError("missing asset")
        scores = {a: (1-weight)*quality[a] + weight*((i+t) % 4)
                  for i, a in enumerate("ABCD")}
        selected = set(sorted(scores, key=lambda a: (-scores[a], a))[:2])
        # Each position has 50% weight. A full rotation trades 200% of NAV.
        traded = len(selected ^ previous) / 2
        previous = selected
        if any(outcomes[t, a][0] != t + 1 for a in scores):
            raise ValueError("misaligned label horizon")
        realized = {a: outcomes[t, a][1] for a in scores}
        gross = mean(realized[a] for a in selected)
        rows.append(dict(session=t, holdings=sorted(selected), traded=traded,
                         ic=rank_ic(scores, realized), gross=gross,
                         net=gross-traded*bps/10000))
    return rows


def experiment(bps):
    events, outcomes = fixture()
    result = {}
    for name, weight in [("base", 0), ("candidate", 0.4)]:
        rows = replay(events, outcomes, weight, bps)
        result[name] = dict(rows=rows,
                            mean_ic=mean(r["ic"] for r in rows),
                            gross_bp=mean(r["gross"] for r in rows)*10000,
                            traded=mean(r["traded"] for r in rows),
                            net_bp=mean(r["net"] for r in rows)*10000)
    delta = result["candidate"]["net_bp"] - result["base"]["net_bp"]
    result["delta_bp"] = delta
    result["review"] = "investigate" if delta > 1e-9 else "hold"
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--details", action="store_true")
    args = parser.parse_args()
    for cost in (0, 5, 10, 20):
        report = experiment(cost)
        if args.details:
            print(json.dumps({"cost_bp": cost, **report}, allow_nan=False))
        else:
            for name in ("base", "candidate"):
                print(f"{cost:2} bp  {name:9}  IC {report[name]['mean_ic']:.3f}  "
                      f"traded {report[name]['traded']:.3f}  "
                      f"net {report[name]['net_bp']:.3f} bp")
            print(f"delta {report['delta_bp']:+.3f} bp  {report['review']}")
