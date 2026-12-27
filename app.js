"use strict";
const $ = s => document.querySelector(s);
const repo = "https://github.com/roynextlab/NextFund/blob/main/docs/";
const views = {
  overview:["研究概览","12 个虚构资产 · 3 个行业 · 20 期样本外回放"],
  assets:["因子与行业","查看同业标准化、订单暴露和样本剔除如何影响排名。"],
  model:["模型与策略","比较固定质量分与双因子岭回归，追踪每期持仓与成本。"],
  review:["Agent 复核","五个角色独立执行规则检查，由协调器汇总。未调用大模型。"]
};
const names = ["数据时点","行业关系","因子覆盖","模型表现","策略风控"];
const fmt = (v,n=3) => v==null?"—":v.toFixed(n);
const signed = (v,n=3) => (v>0?"+":"")+fmt(v,n);
const tone = v => v<0?"negative":"positive";
const tags = a => a.map(x=>`<span class="tag">${x}</span>`).join("");
const row = (a,b) => `<div class="row"><span>${a}</span><span>${b}</span></div>`;
const columns = (heads,rows) => `<div class="scroll"><table><thead><tr>${heads.map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
const tr = (values,active=false) => `<tr class="${active?"active":""}">${values.map(x=>`<td>${x}</td>`).join("")}</tr>`;
const group = (key,options,active) => options.map(([v,label])=>`<button data-${key}="${v}" aria-pressed="${String(active)===String(v)}">${label}</button>`).join("");
let view="overview", cost=5, period=21, metric="ic", sector=-1, order="prediction";
const run=()=>DEMO.runs[cost], current=()=>run().rows[period-8];
function picker(){
  return `<select aria-label="决策期" id="period">${run().rows.map(r=>`<option value="${r.t}" ${period===r.t?"selected":""}>第 ${r.t} 期</option>`).join("")}</select>`;
}
function spark(data){
  const lo=Math.min(...data), range=Math.max(...data)-lo||1;
  const pts=data.map((v,i)=>[2+86*i/(data.length-1),26-(v-lo)*23/range]);
  return `<svg class="spark" viewBox="0 0 90 30" aria-hidden="true"><polyline points="${pts.join(" ")}" fill="none" stroke="#478576" stroke-width="1.6"/></svg>`;
}
function metrics(){
  const {candidate:c,base:b,delta_bp:d}=run().stats, rows=run().rows;
  return '<div class="metrics">'+[
    ["候选平均 Rank IC",fmt(c.ic,4),"","基线 "+fmt(b.ic,4),r=>r.candidate.ic],
    ["每期净收益差",signed(d),"bp","候选 − 基线",r=>r.candidate.net_bp-r.base.net_bp],
    ["候选最大回撤",fmt(100*c.drawdown,2),"%","基线 "+fmt(b.drawdown*100,2)+"%",null],
    ["平均成交额 / 净值",fmt(100*c.traded,1),"%","基线 "+fmt(b.traded*100,1)+"%",r=>r.candidate.traded]
  ].map(([label,value,unit,sub,f])=>{
    let peak=1,nav=1;
    const arr=rows.map(r=>{nav*=1+r.candidate.net_bp/10000;peak=Math.max(peak,nav);return f?f(r):1-nav/peak});
    return `<article><div class="muted">${label}</div><div class="num ${value.startsWith("-")?"negative":""}">${value}<span>${unit}</span></div><small>${sub}</small>${spark(arr)}</article>`;
  }).join("")+"</div>";
}
function series(book){
  let nav=1;
  return run().rows.map(r=>{
    nav*=1+r[book].net_bp/10000;
    return metric==="nav"?(nav-1)*100:r[book][metric];
  });
}
function chart(){
  const a=series("base"),b=series("candidate");
  const low=Math.min(0,...a,...b),high=Math.max(0,...a,...b);
  const lo=metric==="ic"?-1:Math.floor(low),hi=metric==="ic"?1:Math.ceil(high);
  const mobile=matchMedia("(max-width:720px)").matches;
  const w=mobile?420:730,l=48,rt=w-17,h=mobile?230:222;
  const x=i=>l+i*(rt-l)/19, y=v=>12+(hi-v)*(h-32)/(hi-lo);
  const points=data=>data.map((v,i)=>[x(i),y(v)]).join(" ");
  const i=period-8;
  const unit=metric==="nav"?"%":metric==="net_bp"?" bp":"";
  return `<svg class="plot" viewBox="0 0 ${w} ${h+15}" role="img" aria-label="基线和候选从第8到27期的对比，使用下方期次选择器可查看数值">
  <rect x="${x(12.5)}" y="9" width="${rt-x(12.5)}" height="${h-27}" rx="4" fill="#f8f1e2"/>
  ${Array.from({length:5},(_,j)=>{let v=lo+(hi-lo)*j/4;
    return `<path d="M${l} ${y(v)}H${rt}" stroke="${v===0?"#a6b5ac":"#e1e3db"}" stroke-dasharray="4 4"/><text x="${l-9}" y="${y(v)+4}" text-anchor="end">${+fmt(v,2)}</text>`;
  }).join("")}
  ${[0,3,6,9,12,15,19].map(j=>`<text x="${x(j)}" y="${h+3}" text-anchor="middle">T${j+8}</text>`).join("")}
  <polyline points="${points(b)}" stroke="#126450" stroke-width="3" fill="none"/>
  <polyline points="${points(a)}" stroke="#647797" stroke-dasharray="6 5" stroke-width="2" fill="none"/>
  <path d="M${x(i)} 9V${h-18}" stroke="#986832" stroke-width="1.2"/>
  ${[a,b].map((data,j)=>`<circle cx="${x(i)}" cy="${y(data[i])}" r="${j?4:6}" fill="${j?"#126450":"#647797"}" stroke="white" stroke-width="1.5"/>`).join("")}</svg>
  <div class="row"><b>T${period}　候选 ${fmt(b[i])}${unit}　基线 ${fmt(a[i])}${unit}</b><small>点击曲线切换期次</small></div>`;
}
function card(){
  return `<article class="decision"><div class="row"><small>REVIEW　 /　 05</small><b class="badge warn">4 / 5 通过</b></div>
    <h2>保留基线</h2><p>候选的平均排序相关性更高，但扣费后每期少 ${fmt(-run().stats.delta_bp,4)} bp。</p>
    <div class="rule">${run().review.receipts.map((r,i)=>row(names[i],r.passed?"✓　通过":"<strong>!　未通过</strong>")).join("")}</div>
    <button data-view="review">查看五份复核证据　↗</button></article>`;
}
function detail(){
  const r=current(), d=r.candidate.net_bp-r.base.net_bp;
  const gross=r.candidate.gross_bp-r.base.gross_bp, fee=cost*(r.candidate.traded-r.base.traded);
  return `<article id="detail"><div class="row"><h2>逐期归因　<small>第 ${period} 期</small></h2>${picker()}</div>
  <div class="holdings">${["base","candidate"].map((k,i)=>`<div class="book">${row(i?"候选 · 双因子":"基线 · 质量分","净收益 "+signed(r[k].net_bp)+" bp")}<div class="tags">${tags(r[k].holdings)}</div><small>毛收益 ${signed(r[k].gross_bp)} bp　成交 ${fmt(100*r[k].traded,1)}%　费用 ${fmt(r[k].traded*cost)} bp</small></div>`).join("")}</div>
  <div class="row"><span>毛收益差 ${signed(gross)} bp　减去费用差 ${signed(fee)} bp</span><b class="${tone(d)}">净差 ${signed(d)} bp</b></div>
  ${period===21?'<p class="note">本期持仓相同。上一期候选已经持有 X02，比基线少换一只资产。成本调到 0 bp 时，这笔优势会消失。</p>':""}</article>`;
}
function overview(){
  return metrics()+`<div class="grid"><article><div class="row"><h2>逐期表现</h2><div class="seg">${group("metric",[["ic","Rank IC"],["net_bp","净收益 bp"],["nav","累计 %"]],metric)}</div></div>
  <div class="legend"><span><i></i>候选 · 双因子</span><span><i class="base"></i>基线 · 质量分</span><span>浅色区为 T21 起的模拟环境变化</span></div>
  <div id="chart">${chart()}</div></article>${card()}</div>${detail()}`;
}
function assets(){
  const r=current(),data=DEMO.periods[period].filter(a=>sector<0||a.group===sector);
  const val=a=>order==="quality"?a.factors?.[0]:a[order];
  data.sort((a,b)=>(val(b)??-Infinity)-(val(a)??-Infinity));
  return `<article><div class="row"><h2>资产截面　<small>第 ${period} 期 · 全市场 ${r.coverage.paired}/12 可比</small></h2>${picker()}</div>
  <div class="row rule"><div class="seg">${group("sector",[[-1,"全部"],[0,"行业 A"],[1,"行业 B"],[2,"行业 C"]],sector)}</div>
  <select aria-label="排序" id="order">${[["prediction","候选分"],["quality","质量分"],["exposure","订单暴露"],["realized","事后收益"]].map(([k,v])=>`<option value="${k}" ${order===k?"selected":""}>${v} ↓</option>`).join("")}</select></div>
  ${columns(["资产","行业","订单暴露","质量标准分","产业标准分","候选分","事后收益 bp","候选持仓"],data.map(a=>tr([a.id,"ABC"[a.group],fmt(a.exposure),fmt(a.factors?.[0]),fmt(a.factors?.[1]),fmt(a.prediction),signed(a.realized),a.factors?r.candidate.holdings.includes(a.id)?"入选":"—":"数据晚到"],r.candidate.holdings.includes(a.id))))}
  <p class="note">高亮行是候选组合。按行业筛选仅改变展示，不重新拟合。事后收益用于验证，不进入当期决策。</p></article>
  <div class="grid"><article><h2>产业链关系 · ${r.edges} 条有效边</h2><p class="rule">供应商 → 客户 P 的关系贯穿全程，客户 Q 的关系在 T20 后失效。暴露为每个客户的订单意外乘业务占比、证据置信度后求和。</p><div class="stack">${row("客户 P · 订单意外",signed(period%5-2,0))}${row("客户 Q · 订单意外",period>20?"关系已过期":signed(period%3-1,0))}</div></article>
  <article><h2>数据时点</h2><p class="rule">晚到资产不参与当期排序。只有当时已接收的质量数据才会进入模型。</p><div class="tags rule">${tags(r.coverage.excluded)}</div></article></div>`;
}
function model(){
  const r=current();
  return detail()+`<article><h2>扩展窗口训练 · T${period}</h2><p class="note">训练期 T0–T${Math.max(...r.training)}，标签滞后两期确认。质量权重 ${fmt(r.weights[0])}，产业权重 ${fmt(r.weights[1])}。每组持有 3 个资产，单行业最多 2 个。</p>
  ${columns(["决策期","样本数","训练截止","基线 IC","候选 IC","候选持仓","净差 bp"],run().rows.map(x=>tr([`<button data-period="${x.t}">T${x.t} ↗</button>`,x.coverage.paired,"T"+Math.max(...x.training),fmt(x.base.ic),fmt(x.candidate.ic),x.candidate.holdings.join(" · "),signed(x.candidate.net_bp-x.base.net_bp)],x.t===period)))}</article>`;
}
function review(){
  const ev=run().review.receipts.map(x=>x.evidence);
  const lines=[
    ["训练标签至少滞后两期，验证期连续",`最小间隔 ${ev[0].min_label_lag} 期，缺口 ${ev[0].gaps}`,"data"],
    ["每期至少一条关系",`${ev[1].min_edges}–${ev[1].max_edges} 条`,"industry"],
    ["每期共同样本至少 8 个",`最少 ${ev[2].min_paired} 个`,"factors"],
    ["平均 IC 为正，正值期占比 ≥ 60%",`${fmt(ev[3].mean_ic,4)}，${fmt(ev[3].positive_share*100,0)}%`,"model"],
    ["净差为正且最大回撤低于 1%",`${signed(ev[4].delta_bp,4)} bp，${fmt(ev[4].drawdown*100,3)}%`,"strategy"]
  ];
  return `<div class="grid"><article><h2>审核回执</h2><div class="stack">${lines.map(([criterion,evidence,doc],i)=>`<div class="row"><div><h3><a href="${repo+doc}.md">${names[i]} ↗</a></h3><small>${criterion}</small><p>${evidence}</p></div><b class="badge ${run().review.receipts[i].passed?"":"warn"}">${run().review.receipts[i].passed?"通过":"未通过"}</b></div>`).join("")}</div></article>${card()}</div>
  <article><h2>交给策略角色的复核任务</h2><p class="note">先把成本调至零，确认差额是否仍存在。然后回看 T14 的持仓变化，区分选股与换仓的影响。检查全部通过后，还须使用独立验证窗口并取得 8 个成熟影子样本。</p><div class="row rule"><button class="outline" data-jump="14">查看 T14 的归因 →</button><a href="${repo}agents.md">复核流程说明 ↗</a></div></article>`;
}
function render(){
  const [title,intro]=views[view];
  $("#title").textContent=title;
  $("#intro").textContent=intro;
  document.querySelectorAll("nav button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.view===view)));
  $("#cost").innerHTML=group("cost",Object.keys(DEMO.runs).map(k=>[k,k]),cost);
  $("#content").innerHTML=({overview,assets,model,review})[view]();
  if(view==="review")$(".decision button").remove();
}
document.addEventListener("click",e=>{
  const button=e.target.closest("button");
  if(!button)return;
  const d=button.dataset;
  if(d.view)view=d.view;
  if(d.cost)cost=Number(d.cost);
  if(d.metric)metric=d.metric;
  if(d.sector)sector=Number(d.sector);
  if(d.period||d.jump){period=Number(d.period||d.jump);view="model"}
  render();
  if(d.view||d.period||d.jump)window.scrollTo(0,0);
  for(const k of ["cost","metric","sector"])if(d[k])document.querySelector(`[data-${k}="${d[k]}"]`).focus({preventScroll:true});
});
document.addEventListener("change",e=>{
  if(e.target.id==="period")period=Number(e.target.value);
  if(e.target.id==="order")order=e.target.value;
  render();
  document.getElementById(e.target.id).focus({preventScroll:true});
});
document.addEventListener("click",e=>{
  const svg=e.target.closest(".plot");
  if(!svg)return;
  const rect=svg.getBoundingClientRect(),w=svg.viewBox.baseVal.width;
  period=8+Math.max(0,Math.min(19,Math.round(((e.clientX-rect.left)*w/rect.width-48)*19/(w-65))));
  render();
});
window.addEventListener("resize",()=>{if($("#chart"))$("#chart").innerHTML=chart()});
render();
