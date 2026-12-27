# NextFund · 量化研究与决策复核

**[打开交互式研究看板 →](https://roynextlab.github.io/NextFund/)**　[Live demo](https://roynextlab.github.io/NextFund/) · 浏览器直接体验，无需安装或登录。

从第 21 期开始，把成交成本从 5 bp 切到 0 bp。两组持仓相同，为什么原本相差 3.3333 bp？切到「模型与策略」查看上一期，再到「Agent 复核」查看模型未获替换的原因。

**模型分数提高了，组合为什么还要保留旧版本？** 用两条可复现的实验，从信息何时可见，一直追到策略负责人为什么拒绝切换模型。

An offline research lab for point-in-time data, factor attribution, expanding-window regression and portfolio review. Python 3.9+, standard library only. All observations are synthetic.

## 研究地图

| 研究问题 | 设计笔记 | 代码 |
| --- | --- | --- |
| 财报修订能否回填历史？ | [01 数据版本与时点](docs/data.md) | [快照](lab/data.py) |
| 因子没有波动和没有数据有什么区别？ | [02 因子研究与样本覆盖](docs/factors.md) | [截面处理](lab/factors.py) |
| 哪一期的标签已经成熟？ | [03 模型训练与滚动验证](docs/model.md) | [岭回归](lab/model.py) |
| 同一组持仓为什么净收益不同？ | [04 策略与成本归因](docs/strategy.md) | [组合账本](lab/strategy.py) |
| 如何把客户订单映射到供应商？ | [05 行业与产业链证据](docs/industry.md) | [关系传播](lab/industry.py) |
| 模型通过而策略拒绝，谁来复核？ | [06 多 Agent 分工与验收](docs/agents.md) | [规则协调](lab/review.py) |

## 实验 02 · 一次没有通过的模型评审

[阅读完整实验报告](REPORT.md) · [查看回放入口](lab/__main__.py) · [阅读总体设计](DESIGN.md)

12 个虚构资产划为 3 个行业。每期只用已确认标签训练候选模型，与质量分基线在同一组资产上比较。20 个验证期中，候选平均 Rank IC 从基线的 0.1357 提高到 0.1474，但每单位成交成本 5 bp 时，每期净收益反而低了 0.1979 bp。

第 21 期尤其值得看。两个组合持仓完全相同，候选却多出 3.3333 bp。打开[逐期账本](REPORT.md)对照第 20 期，就能找到原因。

```sh
python3 -B -m lab
python3 -B -m lab --cost 5 --details
python3 -B -m lab.report
python3 -B -m unittest -v
```

依次输出复核摘要、逐期 JSON、可复算的 Markdown 报告和测试结果。五个角色由确定性规则实现，无需 API、行情服务或账户。所有阈值和数据均为教学示例。两个实验独立生成数据，不能跨实验比较收益。

## 从更小的例子开始

实验 01 使用四个虚构资产和八个决策期，适合先理解成交成本。

### 三条命令复现

```sh
python3 replay.py
python3 replay.py --details
python3 -B -m unittest -v test_replay
```

第一条展示结果，第二条每行输出一种成本下的 JSON，展开到每期持仓、成交额、Rank IC、毛收益和净收益。第三条检查时间边界、标签错位、缺样本和成本临界点。

## 实验 01 · 预测提升值多少交易成本？

基线只按质量分排序。候选用 60% 质量分和 40% 动量分。两者在同一批资产上各选前两名、等权持有一期。平均截面 Rank IC 从 **0.850 升至 1.000**，每期平均成交额从净值的 50% 升到 87.5%。

| 每单位成交成本 | 基线每期净收益 | 候选每期净收益 | 候选减基线 |
| ---: | ---: | ---: | ---: |
| 0 bp | 17.500 bp | 19.375 bp | +1.875 bp |
| 5 bp | 15.000 bp | 15.000 bp | 0.000 bp |
| 10 bp | 12.500 bp | 10.625 bp | −1.875 bp |
| 20 bp | 7.500 bp | 1.875 bp | −5.625 bp |

1 bp 等于 0.01%。候选每期多拿 1.875 bp 毛收益，但多交易 0.375 倍净值。两者打平的成本为 **1.875 ÷ 0.375 = 5 bp**。检查代码里的持仓变化，可以直接追到这笔差额从哪里来。

> 这是特意构造的反例。收益公式包含两个因子，候选权重与公式一致，所以满分是设计结果。这里没有训练模型、接入行情或估算真实可获收益。

## 研究框架

```mermaid
flowchart LR
    A[原始事件与修订] --> B[时点快照]
    B --> C[因子与打分]
    C --> D[目标持仓]
    D --> E[成交与成本]
    F[到期标签] --> G[配对评估]
    E --> G
    G --> H[保留基线或复核候选]
```

- [逐层设计与数据契约](DESIGN.md) 介绍基金、股票、行业和证据如何进入同一个研究流程。
- [实验代码](replay.py) 展示可执行的最小闭环。
- [回归测试](test_replay.py) 展示哪些异常会让比较失效。

想改实验？先把候选权重从 0.4 改成 0.2，保持收益公式不变。找到第一次持仓分歧，观察排序、交易金额和成本临界点是否一起变化。

## 看板如何复现

`python3 -B build_dashboard.py` 从公开实验生成四档成本的静态数据。用 `python3 -B -m http.server --bind 127.0.0.1 --directory dashboard` 在本机预览。运行 `python3 -B -m unittest` 可核对页面数据与 Python 计算结果。

页面仅加载同目录的 HTML、CSS、脚本和合成数据。图表、排序和期次筛选在浏览器内完成。Agent 面板展示规则复核，不调用外部模型。部署分支 gh-pages 只包含 dashboard 目录中的四个文件。
