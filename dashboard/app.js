// Expands the compact tuples main.ts writes and renders board, filters and detail.
const { meta, rows: tuples } = window.RADAR;
const rows = tuples.map(t => ({ rank: t[0], name: t[1], slug: t[2], cat: t[3],
  chains: t[4] ? t[4].split(",") : [], tvl: t[5], chg: t[6], implied: t[7],
  age: t[8], watch: !!t[9], mult: t[10] }));
const $ = id => document.getElementById(id);
const money = v => v >= 1e9 ? "$" + (v / 1e9).toFixed(2) + "B"
  : v >= 1e6 ? "$" + (v / 1e6).toFixed(1) + "M" : "$" + Math.round(v / 1e3) + "K";
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const maxImplied = Math.max(...rows.map(r => r.implied));

$("sub").textContent = `${rows.length} pre-token protocols ranked by implied launch value · snapshot ${meta.asOf} · watchlist floor ${money(meta.floor)}`;
$("stats").innerHTML = [
  [meta.total, "protocols scanned"], [meta.watch, "watchlist covered"],
  [rows.length, "ranked pre-token"], [meta.globalMult + "×", "median peer mcap/TVL"],
].map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join("");

for (const c of [...new Set(rows.map(r => r.cat))].sort())
  $("cat").insertAdjacentHTML("beforeend", `<option>${esc(c)}</option>`);
for (const c of [...new Set(rows.flatMap(r => r.chains))].sort())
  $("chain").insertAdjacentHTML("beforeend", `<option>${esc(c)}</option>`);

// Same farm-plan logic as main.ts, rebuilt client-side so data.js stays compact.
function farmPlan(r) {
  const chain = r.chains[0] || "its main chain";
  const tier = r.tvl >= 2e8 ? "$500-$2,000" : r.tvl >= 5e7 ? "$200-$1,000" : "$50-$500";
  const cat = r.cat.toLowerCase();
  const core = /lending|cdp|collateral/.test(cat)
    ? `Supply a blue-chip asset on ${chain} and borrow a small amount against it; keep health factor above 1.5. Budget ${tier}, about 20 minutes to set up.`
    : /dex|basis/.test(cat)
    ? `Provide liquidity in a major pair on ${chain} or trade weekly volume of at least your deposit size. Budget ${tier}, about 15 minutes to set up.`
    : /rwa|curator|allocator|yield/.test(cat)
    ? `Deposit into a curated vault on ${chain} and leave it earning; vault share-days are the likeliest points base. Budget ${tier}, about 15 minutes to set up.`
    : /restaking|staking/.test(cat)
    ? `Stake or restake on ${chain} through the native flow and keep the position through at least one full epoch. Budget ${tier}, about 20 minutes to set up.`
    : `Use the core product on ${chain} with real size: deposit, transact, and repeat weekly so activity looks organic. Budget ${tier}, about 15 minutes to set up.`;
  return [
    `Create a fresh wallet, fund it on ${chain} with ${tier} plus roughly $5-$20 of gas, and use only this wallet for ${r.name} so activity is attributable.`,
    core,
    "Repeat one genuine action every week for 8-12 weeks (top up, rebalance, vote or claim yield); streaks usually beat one large day-one deposit.",
    `Join ${r.name}'s Discord/X and complete any official quests or testnet tasks; budget 30 minutes once, then 5 minutes a week. Never pay for points.`,
    r.watch
      ? `Watchlist protocol above the ${money(meta.floor)} floor: check monthly for a points page or snapshot notice and screenshot your position each month.`
      : "Below the watchlist floor, so competition is thinner: check monthly for a points page and screenshot your position; early users are usually weighted.",
    "Exit rule: withdraw if TVL falls 40% from entry or the team goes silent for 60 days; farming is an option, not a marriage.",
  ];
}

let selected = null;
function showDetail(r) {
  selected = r.slug;
  const years = r.age < 0 ? "unknown" : (r.age / 365).toFixed(1) + " years";
  $("detail").innerHTML = `<h2>#${r.rank} ${esc(r.name)}</h2>
    <span class="badge ${r.watch ? "watch" : "early"}">${r.watch ? "Watchlist · above floor" : "Early find · below floor"}</span>
    <div class="kv">
      <span>Implied launch value</span><b>${money(r.implied)}</b>
      <span>TVL</span><b>${money(r.tvl)}</b>
      <span>Peer mcap/TVL multiple</span><b>${r.mult}× (${esc(r.cat)})</b>
      <span>7-day TVL change</span><b>${r.chg == null ? "unreported" : r.chg.toFixed(1) + "%"}</b>
      <span>Running with no token recorded</span><b>${years}</b>
      <span>Chains</span><b>${esc(r.chains.join(", ") || "—")}</b>
    </div>
    <p class="why">Why here: ${money(r.tvl)} of TVL priced at the ${r.mult}× multiple its
    token-trading ${esc(r.cat)} peers actually trade at, then adjusted for momentum, age and reach.</p>
    <h3>How to farm it</h3><ol>${farmPlan(r).map(s => `<li>${esc(s)}</li>`).join("")}</ol>`;
  document.querySelectorAll("tr.row").forEach(tr => tr.classList.toggle("sel", tr.dataset.slug === r.slug));
}

function render() {
  const q = $("q").value.toLowerCase(), cat = $("cat").value, chain = $("chain").value;
  let list = rows.filter(r =>
    (!q || (r.name + " " + r.cat + " " + r.chains.join(" ")).toLowerCase().includes(q)) &&
    (!cat || r.cat === cat) && (!chain || r.chains.includes(chain)) &&
    (!$("watchOnly").checked || r.watch) && (!$("earlyOnly").checked || !r.watch));
  const sort = $("sort").value;
  list = [...list].sort((a, b) => sort === "tvl" ? b.tvl - a.tvl
    : sort === "chg" ? (b.chg ?? -999) - (a.chg ?? -999)
    : sort === "age" ? b.age - a.age : a.rank - b.rank);
  $("rows").innerHTML = list.slice(0, 120).map(r => `<tr class="row${r.slug === selected ? " sel" : ""}" data-slug="${esc(r.slug)}">
    <td class="rank">${r.rank}</td>
    <td><span class="name">${esc(r.name)}</span><span class="badge ${r.watch ? "watch" : "early"}">${r.watch ? "watchlist" : "early"}</span></td>
    <td>${esc(r.cat)}</td><td class="chains">${esc(r.chains.slice(0, 3).join(", "))}${r.chains.length > 3 ? " +" + (r.chains.length - 3) : ""}</td>
    <td class="num">${money(r.tvl)}</td>
    <td class="num ${r.chg == null ? "" : r.chg >= 0 ? "pos" : "neg"}">${r.chg == null ? "—" : (r.chg >= 0 ? "+" : "") + r.chg.toFixed(1) + "%"}</td>
    <td class="num"><b>${money(r.implied)}</b><div class="bar"><i style="width:${Math.max(2, r.implied / maxImplied * 100)}%"></i></div></td>
    <td>›</td></tr>`).join("");
  $("empty").hidden = list.length > 0;
  document.querySelectorAll("tr.row").forEach(tr =>
    tr.onclick = () => showDetail(rows.find(r => r.slug === tr.dataset.slug)));
}
for (const id of ["q", "cat", "chain", "watchOnly", "earlyOnly", "sort"])
  $(id).addEventListener("input", render);
render();
if (rows[0]) showDetail(rows[0]);
