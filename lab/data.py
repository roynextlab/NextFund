"""Synthetic sessions. No calendar dates or external inputs."""
from dataclasses import dataclass
from math import sin

ASSETS = tuple(f"X{i:02}" for i in range(12))


@dataclass(frozen=True)
class Fact:
    asset: str
    period: int
    published: int
    ingested: int
    value: float

    @property
    def available(self):
        return max(self.published, self.ingested)


def facts():
    for t in range(28):
        for i, asset in enumerate(ASSETS):
            value = (7*i + 3*t) % 13 + 0.2*(i//4)
            delay = int((t+i) % 7 == 0)
            yield Fact(asset, t, t, t+delay, value)
            if i == 0 and t % 4 == 0:
                yield Fact(asset, t, t+2, t+2, value+3)


def visible(records, t):
    versions = {}
    for r in records:
        if r.available > t:
            continue
        if r.period > r.published:
            raise ValueError("invalid observation date")
        key = r.asset, r.period, r.published, r.ingested
        if versions.setdefault(key, r.value) != r.value:
            raise ValueError("conflicting versions")
    latest = {}
    for (asset, period, pub, ingest), value in sorted(versions.items()):
        latest[asset] = Fact(asset, period, pub, ingest, value)
    return latest


def outcomes(t):
    # End-of-period returns in bp. Vendor confirmation arrives at t+2.
    return {a: 5*sin(t+i*0.7) + ((7*i+3*t) % 13-6)*(1 if t < 21 else -1)
            for i, a in enumerate(ASSETS)}
