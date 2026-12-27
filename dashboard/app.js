"use strict";
const $ = s=>document.querySelector(s);
let en=new URLSearchParams(location.search).get("lang")==="en";
const L=(zh,english)=>en?english:zh;
const sessions=DEMO.research.sessions;
const avg=xs=>{const ok=xs.filter(Number.isFinite);return ok.length?ok.reduce((a,b)=>a+b,0)/ok.length:null};
let industry=0, factor=0, windowSize=20, modelId=1, agent=4, shock=0;
function translated(html){
  if(!en)return html;
  for(const [from,to] of translations) html=html.replaceAll(from,to);
  return html;
}
const translations=[["行业关系","Industry"],["因子覆盖","Factors"],["模型表现","Model"],["策略风控","Strategy"],["供应商 → 客户 P 的关系贯穿全程，客户 Q 的关系在 T20 后失效。暴露为每个客户的订单意外乘业务占比、证据置信度后求和。","P stays active. Q expires after T20. Exposure sums order surprises weighted by revenue share and confidence."],["本期持仓相同。上一期候选已经持有 X02，比基线少换一只资产。成本调到 0 bp 时，这笔优势会消失。","Both books hold the same assets. The candidate already held X02 and made one fewer swap. Set costs to zero to remove the advantage."],["高亮行是候选组合。按行业筛选仅改变展示，不重新拟合。事后收益用于验证，不进入当期决策。","Highlighted assets are held by the candidate. Filtering never refits the model. Realized returns are for evaluation only."],["晚到资产不参与当期排序。只有当时已接收的质量数据才会进入模型。","Assets with delayed observations are excluded from the current ranking. Only available data is scored."],["基线和候选从第8到27期的对比，使用下方期次选择器可查看数值","Baseline and candidate T8 to T27. Use the session picker for values."],["。每组持有 3 个资产，单行业最多 2 个。",". Each book holds three assets, with at most two per sector."],["候选的平均排序相关性更高，但扣费后每期少 ","The candidate ranks better but trails by "],["浅色区为 T21 起的模拟环境变化","Shaded area marks the T21 regime change"],["，标签滞后两期确认。质量权重 ",". Labels mature with a two-session delay. Quality weight "],["候选平均 Rank IC","Candidate Rank IC"],["客户 P · 订单意外","Buyer P · surprise"],["客户 Q · 订单意外","Buyer Q · surprise"],["平均成交额 / 净值","Traded / NAV"],["点击曲线切换期次","Click to inspect a session"],["查看五份复核证据","Inspect all five checks"],["候选 · 双因子","Candidate · Ridge"],["基线 · 质量分","Baseline · Quality"],["每期净收益差","Mean net spread"],["候选最大回撤","Max drawdown"],["扩展窗口训练","Expanding training window"],["，产业权重 ",", chain weight "],["减去费用差","less cost spread"],["质量标准分","Quality z"],["产业标准分","Chain z"],["产业链关系","Supply chain"],["关系已过期","Expired"],["保留基线","Keep the baseline"],[" bp。"," bp per session."],["逐期归因","Attribution"],["毛收益差","Gross spread"],["逐期表现","Performance"],["资产截面","Cross section"],["订单暴露","Order exposure"],["事后收益","Realized"],["候选持仓","Candidate holdings"],["数据晚到","Late"],["条有效边","active links"],["数据时点","Data timing"],["训练截止","Train through"],["决策期","Session"],["未通过","Failed"],["毛收益","Gross"],["净收益","Net"],["全市场","Universe"],["候选分","Ridge score"],["质量分","Quality"],["训练期","Training"],["样本数","Assets"],["通过","Passed"],["成交","Traded"],["费用","Cost"],["净差","Net spread"],["累计","Cumulative"],["可比","eligible"],["全部","All"],["排序","Sort"],["入选","Held"],["行业","Sector"],["资产","Asset"],["候选","Candidate"],["基线","Baseline"],["第 ","T"],[" 期",""]];
const names=["数据时点","行业关系","因子覆盖","模型表现","策略风控"];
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
    ${view==="review"?"":'<button data-view="review">查看五份复核证据　↗</button>'}</article>`;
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
function assetTable(){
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
function ledger(){
  const r=current();
  return `<article><h2>扩展窗口训练 · T${period}</h2><p class="note">训练期 T0–T${Math.max(...r.training)}，标签滞后两期确认。质量权重 ${fmt(r.weights[0])}，产业权重 ${fmt(r.weights[1])}。每组持有 3 个资产，单行业最多 2 个。</p>
  ${columns(["决策期","样本数","训练截止","基线 IC","候选 IC","候选持仓","净差 bp"],run().rows.map(x=>tr([`<button data-period="${x.t}">T${x.t} ↗</button>`,x.coverage.paired,"T"+Math.max(...x.training),fmt(x.base.ic),fmt(x.candidate.ic),x.candidate.holdings.join(" · "),signed(x.candidate.net_bp-x.base.net_bp)],x.t===period)))}</article>`;
}

const selectBox=(id,label,items,current)=>`<select aria-label="${label}" id="${id}">${items.map((x,i)=>`<option value="${i}" ${i===current?"selected":""}>${x}</option>`).join("")}</select>`;
const badge=(text,ok=true)=>`<b class="badge ${ok?"":"warn"}">${text}</b>`;
const panel=(name,content,tools="")=>`<article><div class="row"><h2>${name}</h2>${tools}</div>${content}</article>`;
const cells=items=>`<div class="metrics">${items.map(([k,v,s])=>`<article><small>${k}</small><div class="num">${v}</div><small>${s}</small></article>`).join("")}</div>`;
function bars(data,labels,unit=""){
  const limit=Math.max(.00001,...data.map(x=>Math.abs(x||0)));
  return `<div class="stack">${data.map((x,i)=>`<div class="bar"><span>${labels[i]}</span><svg viewBox="0 0 200 15" preserveAspectRatio="none"><rect x="0" width="200" height="15" fill="#f4f4ed"/><rect y="2" x="${100+Math.min(0,x||0)/limit*98}" width="${Math.abs(x||0)/limit*98}" height="11" rx="2" fill="${x<0?"#ba7550":"#347b69"}"/><path d="M100 0V15" stroke="#84958b"/></svg><b>${x==null?"—":signed(x)+unit}</b></div>`).join("")}</div>`;
}
function trace(values){
  const peak=Math.max(0.001,...values.map(v=>Math.abs(v||0)));
  return `<svg class="trace" viewBox="0 0 530 162" role="img" aria-label="${L("逐期变化","Time series")}">
  <path d="M8 74H522" stroke="#a0ada6"/>
  ${values.map((v,i)=>{
    const x=10+i*512/values.length,w=512/values.length-5,h=64*Math.abs(v||0)/peak;
    return `<rect x="${x}" y="${v>=0?74-h:74}" width="${w}" height="${h}" fill="${v<0?"#ba7550":"#307661"}" rx="2"><title>T${28-values.length+i} · ${fmt(v)}</title></rect>
    ${v==null?`<text x="${x+w/2}" y="78">×</text>`:""}
    ${(i%Math.ceil(values.length/8)===0||i===values.length-1)?`<text x="${x+w/2}" y="156">${28-values.length+i}</text>`:""}`;
  }).join("")}</svg>`;
}
function industryPage(){
  const s=sessions[period-8],buyers=["P","Q"],edges=DEMO.research.links.filter(e=>period>=e.start&&period<=e.end);
  const sectors=L(["算力设备","能源组件","工业制造"],["Compute","Energy","Machinery"]);
  const exposures=(a,j)=>buyers.map((buyer,i)=>{
    const e=edges.find(x=>x.supplier===a.id&&x.buyer===buyer);
    return e?(s.orders[i]+(i===0?j:0))*e.share*e.confidence:0;
  });
  const groups=sectors.map((_,g)=>DEMO.periods[period].filter(a=>a.group===g));
  const signal=(g,t)=>avg(DEMO.periods[t].filter(a=>a.group===g).map(a=>a.exposure));
  const impacts=groups[industry].map(a=>exposures(a,shock));
  const nets=impacts.map(([p,q])=>p+q);
  const line=(i,j)=>{
    const v=impacts[j][i];
    return `<path d="M135 ${62+120*i} C210 ${62+i*120},235 ${31+60*j},325 ${31+60*j}" fill="none" stroke="${v<0?"#bb7854":"#267665"}" stroke-width="${1+Math.abs(v)*5}" stroke-opacity=".68" ${v===0?'stroke-dasharray="3 5"':""}/>`;
  };
  const diagram=`<svg class="network" viewBox="0 0 510 242" role="img" aria-label="${L("客户订单向上游供应商传导","Order transmission to suppliers")}">
    ${buyers.map((b,i)=>`<rect x="0" y="${38+120*i}" width="136" height="48" rx="10" fill="${i&&period>20?"#737d78":"#165b4d"}"/><text x="68" y="${68+120*i}" fill="white">${b} · ${i&&period>20?L("过期","Expired"):signed(s.orders[i]+(i?0:shock),1)}</text>${i&&period>20?"":impacts.map((_,j)=>line(i,j)).join("")}`).join("")}
    ${nets.map((v,j)=>`<rect x="325" y="${9+j*60}" width="182" height="44" rx="10" fill="${v<0?"#f8e6d9":"#deeee5"}"/><text x="416" y="${37+j*60}">${groups[industry][j].id}　${signed(v)}</text>`).join("")}</svg>`;
  return panel(L("订单传导 · 客户 → 供应商","Order flow · Buyers → Suppliers"),`<div class="split"><div>${diagram}</div><div><h3>${L("客户 P 订单冲击","Buyer P shock")}</h3><div class="seg fit">${group("shock",[[-1,"−1"],[0,L("原值","Actual")],[1,"+1"]],shock)}</div>
  ${bars([signal(industry,period),avg(nets),avg(nets)-signal(industry,period)],L(["原始暴露","情景暴露","变化"],["Original","Scenario","Change"]))}
  <p class="note">${L("线宽代表贡献绝对值，橙线为负。情景调整仅作用于这张传导图，不重训模型。","Width encodes magnitude. Orange is negative. Shocks affect this diagram only, without retraining.")}</p></div></div>`,
  `<div class="tags">${selectBox("industry",L("行业","Sector"),sectors,industry)}${translated(picker())}</div>`)+
  `<div class="grid">${panel(L("行业景气代理 · 平均订单暴露","Sector proxy · Mean exposure"),
  trace(sessions.map(x=>signal(industry,x.t)))+`<p>${L("横轴为期次。Q 的关系在 T20 后失效，跳变不一定意味着实际需求变化。","Sessions on x-axis. Q expires after T20, so a jump can reflect a change in coverage.")}</p>`)}
  ${panel(L("同业对照","Sector comparison"),bars(sectors.map((_,g)=>signal(g,period)),sectors)+`<p class="note">${L("三个虚构行业使用相同的客户权重结构，因此均值相同。下面可比较企业差异。","All sectors have identical simulated customer mixes. Compare individual suppliers below.")}</p>`,badge("T"+period))}</div>`+translated(assetTable().replace(picker(),""));
}
function factors(){
  const sample=sessions.slice(-windowSize),labels=L(["质量分","产业暴露","滞后收益","三期均值"],["Quality","Supply chain","Lagged return","3-session mean"]);
  const ics=sample.map(s=>s.ic[factor]),valid=ics.filter(Number.isFinite);
  const bucket=[0,1,2].map(i=>avg(sample.map(x=>x.buckets[factor][i])));
  const brief=L(["同业去均值后按截面标准差缩放。","客户订单意外按业务占比与置信度加权，再做同业标准化。","使用已确认的 T−2 收益，在完整资产池内做同业标准化。","用 T−4 到 T−2 的平均收益，在共同样本上按同业标准化。"],["Demeaned by sector and scaled across the cross section.","Order shocks weighted by share and confidence, then sector adjusted.","Confirmed T−2 returns standardized within the full universe by sector.","Mean T−4 to T−2 returns standardized on the common sample by sector."]);
  const corr=labels.map((_,i)=>labels.map((_,j)=>avg(sample.map(s=>s.corr[i][j]))));
  return panel(L("因子库","Factor library"),`<div class="seg fit">${group("factor",labels.map((v,i)=>[i,v]),factor)}</div><p class="rule">${brief[factor]}</p>`,
  `<div class="tags">${badge("T"+sample[0].t+"–27")}<div class="seg">${group("window",[[5,"5T"],[10,"10T"],[20,"20T"]],windowSize)}</div></div>`)+
  cells([[L("平均 Rank IC","Mean Rank IC"),fmt(avg(ics)),labels[factor]],[L("正 IC 比例","Positive IC"),fmt(100*valid.filter(v=>v>0).length/valid.length,1)+"%",L("仅有效期","Valid sessions")],[L("有效 IC","Valid IC"),valid.length+" / "+windowSize,L("常数截面不计","Excludes flat inputs")],[L("高组 − 低组","High − low"),signed(bucket[2]-bucket[0]),L("分组均值差 · bp","Mean spread · bp")]])+
  `<div class="split">${panel(L("逐期 Rank IC","Rank IC by session"),trace(ics)+`<small>${L("× 表示该期无排序差异，无法计算 IC。","× marks an undefined IC from a flat signal.")}</small>`)}
  ${panel(L("三分组平均收益 · bp","Tercile returns · bp"),bars(bucket,L(["低分组","中间组","高分组"],["Low","Middle","High"]))+`<p class="note">${L("按平均名次分组。先算每期组内均值，再跨期等权平均，跳过空组。未扣交易成本。","Ties share a rank. Average each nonempty group across sessions, before costs.")}</p>`)}</div>`+
  panel(L("因子相关矩阵","Factor correlations"),columns(["Spearman",...labels],corr.map((r,i)=>tr([labels[i],...r.map(v=>`<span class="heat ${v<0?"down":""} ${Math.abs(v)>.5?"strong":""}">${fmt(v,2)}</span>`)],i===factor)))+`<p class="rule">${L("逐期计算同一批资产的秩相关，再对有效期取均值。负相关不代表因子无效。","Mean of valid within-session rank correlations on common assets. Negative signals can still be informative.")}</p>`);
}
function modelPage(){
  const models=L(["质量基线","扩展岭回归","滚动岭回归","等权双因子"],["Quality","Expanding ridge","Rolling ridge","Equal mix"]);
  const sample=sessions.slice(-windowSize);
  const net=b=>b.gross_bp-b.traded*cost;
  const stats=models.map((label,i)=>{
    const books=sample.map(s=>s.books[i]);
    let peak=1,nav=1,dd=0;
    for(const b of books){nav*=1+net(b)/10000;peak=Math.max(peak,nav);dd=Math.max(dd,1-nav/peak)}
    return tr([`<button data-mid="${i}">${label}</button>`,fmt(avg(books.map(b=>b.ic)),4),fmt(avg(books.map(b=>b.gross_bp))),fmt(avg(books.map(b=>b.traded))*100,1)+"%",fmt(avg(books.map(net))),fmt(100*dd,2)+"%"],i===modelId);
  });
  const rec=sessions[period-8].books[modelId],weights=rec.weights;
  const contributions=weights.map((v,i)=>avg(DEMO.periods[period].filter(a=>a.factors).map(a=>Math.abs(v*a.factors[i]))));
  const total=contributions[0]+contributions[1];
  const explain=L(["只使用质量分。","读取 T0 至 T−2 的成熟标签。","只用 T−7 至 T−2 的六个成熟期。","质量分和产业分各占一半。"],["Quality score only.","Training uses T0 through T−2.","Trained on six sessions from T−7 to T−2.","Equal weights on quality and exposure."]);
  return panel(L("同样本模型对比","Matched model comparison"),columns([L("模型","Model"),"Rank IC",L("毛收益 bp","Gross bp"),L("成交 / 净值","Traded / NAV"),L("净收益 bp","Net bp"),L("最大回撤","Max DD")],stats)+
  `<p class="note">${L("点模型名查看持仓和贡献。窗口内收益按每期平均计算，保留入窗前持仓带来的交易成本。下方归因始终对比扩展岭回归与质量基线。","Choose a model to inspect. Returns are session means including transitions from prior holdings. Attribution below always compares expanding ridge with quality.")}</p>`,
  `<div class="seg">${group("window",[[5,"5T"],[10,"10T"],[20,"20T"]],windowSize)}</div>`)+
  `<div class="split">${panel(models[modelId]+L(" · 滚动 5 期 IC"," · Trailing 5T IC"),trace(sample.map(x=>avg(sessions.filter(s=>s.t<=x.t&&s.t>x.t-5).map(s=>s.books[modelId].ic))))+`<small>${L("从首个验证期起，最多回看五期。","Uses up to five sessions from the start of validation.")}</small>`)}
  ${panel(L("特征贡献 · ","Score attribution · ")+"T"+period,`<p class="rule">${explain[modelId]}</p>`+bars(contributions.map(x=>100*x/total),L(["质量","产业"],["Quality","Chain"]),"%")+`<small>${L("对可比资产取 |权重 × 特征| 的均值再归一化，不代表因果。","Normalized mean absolute weighted inputs, not a causal estimate.")}</small><div class="tags rule">${tags(rec.holdings)} ${L("净收益","Net")} ${signed(net(rec))} bp</div>`,selectBox("modelId",L("选择模型","Select model"),models,modelId))}</div>`+
  translated(detail()+ledger());
}
function agentPage(){
  const r=run().review, e=r.receipts.map(x=>x.evidence);
  const roles=L(names,["Data","Industry","Factors","Model","Strategy"]);
  const checks=L(["训练滞后至少 2 期，窗口无缺口","每期至少一条有效关系","每期至少 8 个可比样本","平均 IC 为正，正值比例 ≥ 60%","净差为正，最大回撤低于 1%"],["Label lag ≥ 2 and no gaps","At least one valid edge per session","At least 8 assets per session","Positive mean IC and ≥ 60% positive sessions","Positive spread and drawdown below 1%"]);
  const values=[`${e[0].min_label_lag}T · ${e[0].gaps} ${L("缺口","gaps")}`,`${e[1].min_edges}–${e[1].max_edges} ${L("条","links")}`,`${e[2].min_paired} / 12`,`${fmt(e[3].mean_ic,4)} · ${fmt(e[3].positive_share*100,0)}%`,`${signed(e[4].delta_bp,4)} bp · ${fmt(e[4].drawdown*100,3)}%`];
  const tasks=L(["冻结可用版本，排除迟到资产","复核 T20 后客户 Q 的关系终止","核对共同样本与常数截面","拆分 T21 前后验证窗口","将净收益差拆成选股与费用两部分"],["Freeze available versions and exclude late inputs","Verify buyer Q expiry after T20","Audit paired coverage and flat factors","Split validation at T21","Separate selection and fees in the net spread"]);
  const docs=["data","industry","factors","model","strategy"];
  const passed=r.receipts[agent].passed;
  return panel(L("研究协调器","Research coordinator"),`<div class="flow"><b>${L("总 Agent · 保留基线","Lead · Keep baseline")}</b><div class="branches">${roles.map((name,i)=>`<button data-agent="${i}" aria-pressed="${i===agent}">${name}<small>${r.receipts[i].passed?L("✓ 已通过","✓ Passed"):L("! 待复核","! Review")}</small></button>`).join("")}</div></div><p class="muted">${L("点选角色查看交接任务。五份回执已齐，策略检查未过，不执行模型替换。","Select a role to inspect the handoff. All five reports arrived. The strategy check blocks replacement.")}</p>`,badge(L("5 / 5 已返回","5 / 5 received")))+
  `<div class="grid">${panel(roles[agent]+L(" · 域报告"," · Domain report"),
    `<div class="stack">${row(L("任务","Task"),tasks[agent])}${row(L("通过条件","Criterion"),checks[agent])}${row(L("证据","Evidence"),values[agent])}${row(L("交接给","Route to"),passed?L("总协调 · 汇总","Lead · Aggregate"):L("策略负责人 · 归因复查","Strategy lead · Attribution"))}</div><div class="row rule"><a href="https://github.com/roynextlab/NextFund/blob/main/docs/${docs[agent]}.md">${L("研究方法","Methodology")} ↗</a><button class="outline" data-view="${["industry","industry","factors","model","model"][agent]}">${L("查看数据","Explore data")} →</button></div>`,badge(passed?L("通过","Passed"):L("未通过","Failed"),passed))}
    ${translated(card()).replace('4 / 5 Passed','4 / 5 passed')}</div>`+
    panel(L("决策记录 · T8–T27","Decision log · T8–T27"),`<div class="stack">${row("01",L("冻结 20 期共同样本与成本假设","Freeze 20 sessions and cost assumptions"))}${row("02",L("收到五份规则回执，四项通过","Collect five rule checks, four passed"))}${row("03",L("保留基线，分派策略复核。影子样本 0 / 8。","Keep baseline. Assign strategy review. Shadow samples 0 / 8."))}</div><p class="note">${L("将成本调到 0，再查看 T14 的选股差异。所有任务均为模拟回放，不会触发后台任务。","Set costs to zero and inspect T14. These simulated tasks never dispatch background jobs.")}</p><button class="outline rule" data-jump="14">${L("查看 T14 归因","Inspect T14")} →</button>`);
}
function render(){
  const views={
    overview:[L("研究概览","Overview"),L("12 个虚构资产 · 3 个行业 · 20 期样本外回放","12 synthetic assets · 3 sectors · 20 out-of-sample sessions"),()=>translated(overview())],
    industry:[L("产业研究","Industries"),L("从客户需求变化追踪到企业暴露。行业名称仅作模拟。","Trace order surprises into synthetic supplier exposures."),industryPage],
    factors:[L("因子中心","Factors"),L("比较排序能力、分组收益与信号重合度。","Explore ranking, group returns and signal overlap."),factors],
    model:[L("模型实验","Models"),L("相同资产、标签与持仓约束。切换模型查看表现。","Same universe, labels and portfolio constraints."),modelPage],
    review:[L("Agent 协作","Agents"),L("确定性规则回放 · 未调用外部大模型","Deterministic rule replay · No external model calls"),agentPage]
  };
  document.documentElement.lang=en?"en":"zh-CN";
  document.title="NextFund · "+views[view][0];
  $("nav").innerHTML=group("view",Object.entries(views).map(([k,v])=>[k,v[0]]),view);
  $("nav").setAttribute("aria-label",L("研究视图","Research views"));
  $("#lang").textContent=L("EN","中文");
  $(".kicker b").textContent=L("模拟数据","Synthetic data");
  $("footer span").textContent=L("全部为合成数据，无真实交易或投资建议。1 bp = 0.01%。","Synthetic data only. No live orders or investment advice. 1 bp = 0.01%.");
  $("footer a").textContent=L("复现实验 ↗","Reproduce ↗");
  $("#title").textContent=views[view][0];
  $("#intro").textContent=views[view][1];
  $(".control small").textContent=L("每单位成交成本 · bp","Trading cost · bp");
  $("#cost").setAttribute("aria-label",$(".control small").textContent);
  $(".control").hidden=["industry","factors"].includes(view);
  $("#cost").innerHTML=group("cost",Object.keys(DEMO.runs).map(k=>[k,k]),cost);
  $("#content").innerHTML=views[view][2]();
}
document.addEventListener("click",e=>{
  const button=e.target.closest("button"),svg=e.target.closest(".plot");
  if(svg){
    const rect=svg.getBoundingClientRect(),w=svg.viewBox.baseVal.width;
    period=8+Math.max(0,Math.min(19,Math.round(((e.clientX-rect.left)*w/rect.width-48)*19/(w-65))));
    render();return;
  }
  if(!button)return;
  const d=button.dataset;
  if(button.id==="lang"){
    en=!en;
    history.replaceState(null,"",en?"?lang=en":location.pathname);
  }
  if(d.view)view=d.view;
  if(d.cost)cost=Number(d.cost);
  if(d.metric)metric=d.metric;
  if(d.sector)sector=Number(d.sector);
  if(d.window)windowSize=Number(d.window);
  if(d.mid)modelId=Number(d.mid);
  if(d.agent)agent=Number(d.agent);
  if(d.factor)factor=Number(d.factor);
  if(d.shock)shock=Number(d.shock);
  if(d.period||d.jump){period=Number(d.period||d.jump);view="model"}
  render();
  if(d.view||d.jump)window.scrollTo(0,0);
  if(d.period)$("#detail").scrollIntoView();
  for(const k of ["cost","metric","sector","window","factor","agent","shock","mid"])if(d[k])document.querySelector(`[data-${k}="${d[k]}"]`)?.focus({preventScroll:true});
});
document.addEventListener("change",e=>{
  const {id,value}=e.target;
  if(id==="period")period=Number(value);
  if(id==="order")order=value;
  if(id==="industry")industry=Number(value);
  if(id==="modelId")modelId=Number(value);
  render();
  document.getElementById(id).focus({preventScroll:true});
});
window.addEventListener("resize",()=>{if($("#chart"))$("#chart").innerHTML=translated(chart())});
render();
