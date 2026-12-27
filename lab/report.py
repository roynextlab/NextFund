"""Print a reproducible Markdown audit for the synthetic panel."""
from statistics import mean
from .__main__ import run


def render():
    runs = [run(c) for c in (0, 5, 10, 20)]
    rows = runs[1]["rows"]
    lines = ["# 实验 02 · 合成数据回放报告", "",
             "运行 `python3 -B -m lab.report` 复现。收益和成本均以 bp 表示，差值用未舍入的数计算。",
             "", "| 成本 | 基线净收益 | 候选净收益 | 每期平均差值 | 复核 |",
             "| ---: | ---: | ---: | ---: | --- |"]
    for result in runs:
        s = result["stats"]
        lines.append(f"| {result['cost_bp']} | {s['base']['net_bp']:.4f} | "
                     f"{s['candidate']['net_bp']:.4f} | {s['delta_bp']:+.4f} | "
                     f"{result['review']['decision']} |")
    lines += ["", "## 分段观察 · 每单位成交成本 5 bp", "",
              "| 时段 | 期数 | 基线 IC | 候选 IC | 候选 − 基线净收益 |",
              "| --- | ---: | ---: | ---: | ---: |"]
    for part in [rows[:13], rows[13:], rows]:
        lines.append(f"| {part[0]['t']}–{part[-1]['t']} | {len(part)} | "
                     f"{mean(r['base']['ic'] for r in part):.4f} | "
                     f"{mean(r['candidate']['ic'] for r in part):.4f} | "
                     f"{mean(r['candidate']['net_bp']-r['base']['net_bp'] for r in part):+.4f} |")
    lines += ["", "第 21 期改变了合成收益公式。这里按已知分界解释结果，不把它当成可提前预测的信号。",
              "", "## 逐期证据 · 每单位成交成本 5 bp", "",
              "| 期 | 训练截止 | 可比数 | 有效关系 | 基线持仓 | 候选持仓 | 净收益差 |",
              "| ---: | ---: | ---: | ---: | --- | --- | ---: |"]
    for r in rows:
        b, c = r["base"], r["candidate"]
        lines.append(f"| {r['t']} | {max(r['training'])} | {r['coverage']['paired']} | "
                     f"{r['edges']} | {', '.join(b['holdings'])} | {', '.join(c['holdings'])} | "
                     f"{c['net_bp']-b['net_bp']:+.4f} |")
    return "\n".join(lines)


if __name__ == "__main__":
    print(render())
