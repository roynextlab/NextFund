"""Build the static demo exclusively from the offline experiment."""
import json
from pathlib import Path
from lab.__main__ import run
from lab.data import ASSETS, facts, outcomes
from lab.factors import features, GROUP
from lab.industry import industry_signal
from lab.model import score
from lab.diagnostics import research


def build():
    runs = {str(cost): run(cost) for cost in (0, 5, 10, 20)}
    records = list(facts())
    periods = {}
    for row in runs["0"]["rows"]:
        t = row["t"]
        inputs, _ = features(records, t)
        scores = score(inputs, row["weights"])
        chain = industry_signal(t)
        realized = outcomes(t)
        periods[str(t)] = [
            dict(id=a, group=GROUP[a], exposure=chain[a],
                 factors=inputs.get(a), prediction=scores.get(a), realized=realized[a])
            for a in ASSETS]
    return {"runs": runs, "periods": periods, "research": research()}


def render():
    return "const DEMO=" + json.dumps(build(), allow_nan=False, separators=(",", ":")) + ";\n"


if __name__ == "__main__":
    Path(__file__).with_name("dashboard").joinpath("data.js").write_text(render(), encoding="utf-8")
