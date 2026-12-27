"""Synthetic supplier -> buyer evidence. Intervals are inclusive."""
from dataclasses import dataclass
from .data import ASSETS


@dataclass(frozen=True)
class Link:
    supplier: str
    buyer: str
    start: int
    end: int
    share: float
    confidence: float


def links():
    for i, a in enumerate(ASSETS):
        yield Link(a, "P", 0, 27, (i%4+1)/6, 0.8)
        yield Link(a, "Q", 6, 20, (5-i%4)/6, 0.6)


def exposure(edges, orders, t):
    result = {}
    for edge in edges:
        if not edge.start <= t <= edge.end:
            continue
        if not 0 <= edge.share <= 1 or not 0 <= edge.confidence <= 1:
            raise ValueError("invalid link weight")
        if orders.get(edge.buyer) is None:
            continue
        value = orders[edge.buyer] * edge.share * edge.confidence
        result[edge.supplier] = result.get(edge.supplier, 0) + value
    return result


def industry_signal(t):
    # Both order surprises are public at the decision cutoff.
    return exposure(links(), {"P": (t%5)-2, "Q": (t%3)-1}, t)
