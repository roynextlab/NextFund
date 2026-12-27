"""Deterministic role agents. No model calls, external writes or trading."""
from statistics import mean


def data(rows, stats):
    lag = min(r["t"]-max(r["training"]) for r in rows)
    gaps = rows[-1]["t"] - rows[0]["t"] + 1 - len(rows)
    return lag >= 2 and gaps == 0, dict(min_label_lag=lag, gaps=gaps)


def industry(rows, stats):
    edges = [r["edges"] for r in rows]
    return min(edges) > 0, dict(min_edges=min(edges), max_edges=max(edges))


def factor(rows, stats):
    count = min(r["coverage"]["paired"] for r in rows)
    return count >= 8, dict(min_paired=count)


def model(rows, stats):
    ic = stats["candidate"]["ic"]
    positive = mean(r["candidate"]["ic"] > 0 for r in rows)
    return ic > 0 and positive >= 0.6, dict(mean_ic=ic, positive_share=positive)


def strategy(rows, stats):
    delta = stats["delta_bp"]
    dd = stats["candidate"]["drawdown"]
    return delta > 0 and dd < 0.01, dict(delta_bp=delta, drawdown=dd)


ROLES = (data, industry, factor, model, strategy)


def verdict(checks, fresh, shadow_count):
    if set(checks) != {role.__name__ for role in ROLES} or not all(checks.values()):
        return "hold"
    return "review" if fresh and shadow_count >= 8 else "shadow"


def review(rows, stats, used=(), shadow_count=0):
    window = (rows[0]["t"], rows[-1]["t"])
    fresh = all(right < window[0] or left > window[1] for left, right in used)
    receipts = []
    for role in ROLES:
        passed, evidence = role(rows, stats)
        receipts.append(dict(owner=role.__name__, evidence=evidence, passed=passed))
    checks = {r["owner"]: r["passed"] for r in receipts}
    return dict(window=window, fresh=fresh, shadow_count=shadow_count, receipts=receipts,
                follow_up=[k for k in checks if not checks[k]][:3],
                decision=verdict(checks, fresh, shadow_count))
