// Token Launch Radar — ranks protocols that record no token by implied launch value.
// Model: TVL x peer mcap/TVL multiple (same category, token already trading),
// adjusted for 7-day growth, age with no token recorded, and chain breadth.
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-board.ts";

const here = dirname(fileURLToPath(import.meta.url));
const arg = (n: string) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : undefined; };
const input = arg("--input") || process.env.MAKEFUN_INPUT || (existsSync("/input/snapshot.json") ? "/input/snapshot.json" : join(here, "snapshot.json"));
const out = process.env.MAKEFUN_OUTPUT_DIR || "/output";

type P = { slug: string; name: string; category: string | null; chains: string[]; tvl_usd: number;
  change_7d: number | null; mcap_usd: number | null; listed_at: string | null;
  gecko_id: string | null; symbol: string | null };
const snap = JSON.parse(readFileSync(input, "utf8")) as { as_of: string; floor_usd: number; protocols: P[]; watchlist: string[] };
const watch = new Set(snap.watchlist);
const asOf = Date.parse(snap.as_of + "T00:00:00Z");
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };

// Peer multiples: mcap/TVL of protocols whose token already trades, per category.
const byCat = new Map<string, number[]>(); const allMult: number[] = [];
for (const p of snap.protocols) {
  if (p.mcap_usd && p.tvl_usd > 0 && (p.gecko_id || p.symbol)) {
    const m = clamp(p.mcap_usd / p.tvl_usd, 0.02, 5);
    allMult.push(m);
    const k = p.category || "Other"; if (!byCat.has(k)) byCat.set(k, []); byCat.get(k)!.push(m);
  }
}
const globalMult = clamp(median(allMult) || 0.35, 0.08, 1.2);
const multipleFor = (cat: string | null) => {
  const peers = byCat.get(cat || "Other") || [];
  return peers.length >= 3 ? clamp(median(peers), 0.08, 1.2) : globalMult;
};

// Exclude wrapped/staked/bridged products and versioned or exchange-branded names,
// mirroring the watchlist rule, so the early board stays genuinely pre-token.
const badCat = new Set(["Bridge", "Canonical Bridge", "Liquid Staking", "Liquid Restaking", "Restaked BTC", "CEX"]);
const badName = /\b(wrapped|staked|staking)\b/i;
const versioned = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const exchange = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;
const preToken = (p: P) => !p.gecko_id && !p.symbol && !badCat.has(p.category || "")
  && !badName.test(p.name) && !versioned.test(p.name) && !exchange.test(p.name);

const ageDays = (p: P) => p.listed_at ? Math.max(0, Math.round((asOf - Date.parse(p.listed_at + "T00:00:00Z")) / 86400000)) : -1;

function impliedValue(p: P) {
  const mult = multipleFor(p.category);
  const growth = 1 + clamp(p.change_7d ?? 0, -30, 60) / 200;          // momentum, damped
  const age = ageDays(p);
  const ageF = age < 0 ? 0.9 : 0.75 + Math.min(age / 365, 4) * 0.12;    // seasoned, still no token
  const breadth = 1 + Math.min(p.chains.length, 8) * 0.02;              // multi-chain reach
  return { value: Math.max(1000, Math.round(p.tvl_usd * mult * growth * ageF * breadth)), mult, age };
}

// Farm plans: concrete, category-aware, with capital and time. No slogans.
function farmSteps(p: P, rank: number): string[] {
  const chain = p.chains[0] || "its main chain";
  const tier = p.tvl_usd >= 2e8 ? "$500-$2,000" : p.tvl_usd >= 5e7 ? "$200-$1,000" : "$50-$500";
  const cat = (p.category || "").toLowerCase();
  const core = cat.includes("lending") || cat.includes("cdp") || cat.includes("collateral")
    ? `Supply a blue-chip asset on ${chain} and borrow a small amount against it; keep health factor above 1.5. Budget ${tier}, about 20 minutes to set up.`
    : cat.includes("dex") || cat.includes("basis")
    ? `Provide liquidity in a major pair on ${chain} or trade weekly volume of at least your deposit size. Budget ${tier}, about 15 minutes to set up.`
    : cat.includes("rwa") || cat.includes("curator") || cat.includes("allocator") || cat.includes("yield")
    ? `Deposit into a curated vault on ${chain} and leave it earning; vault share-days are the likeliest points base. Budget ${tier}, about 15 minutes to set up.`
    : cat.includes("restaking") || cat.includes("staking")
    ? `Stake or restake on ${chain} through the native flow and keep the position through at least one full epoch. Budget ${tier}, about 20 minutes to set up.`
    : `Use the core product on ${chain} with real size: deposit, transact, and repeat weekly so activity looks organic. Budget ${tier}, about 15 minutes to set up.`;
  return [
    `Create a fresh wallet, fund it on ${chain} with ${tier} plus roughly $5-$20 of gas, and use only this wallet for ${p.name} so activity is attributable.`,
    core,
    `Repeat one genuine action every week for 8-12 weeks (top up, rebalance, vote or claim yield); streaks usually beat one large day-one deposit.`,
    `Join ${p.name}'s Discord/X and complete any official quests or testnet tasks; budget 30 minutes once, then 5 minutes a week. Never pay for points.`,
    rank <= 40
      ? `This is a watchlist protocol above the $${(snap.floor_usd / 1e6).toFixed(0)}M floor: check monthly for a points page or snapshot notice and screenshot your position each month.`
      : `Below the watchlist floor, so competition is thinner: check monthly for a points page and screenshot your position; early users are usually weighted.`,
    `Exit rule: withdraw if TVL falls 40% from entry or the team goes silent for 60 days; farming is an option, not a marriage.`,
  ];
}

const scored = snap.protocols.filter(p => watch.has(p.slug) || preToken(p))
  .map(p => ({ p, ...impliedValue(p) }))
  .sort((a, b) => b.value - a.value || a.p.slug.localeCompare(b.p.slug));
// Whole watchlist plus the best early finds below the floor, ranks exactly 1..N.
// On this snapshot every genuinely pre-token protocol fits: 198 rows, 40 watchlist.
const picked = scored.slice(0, 240);
for (const s of scored) if (watch.has(s.p.slug) && !picked.includes(s)) picked.push(s);
picked.sort((a, b) => b.value - a.value || a.p.slug.localeCompare(b.p.slug));

const rows = picked.map((s, i) => ({
  slug: s.p.slug, name: s.p.name, rank: i + 1, implied_value_usd: s.value,
  category: s.p.category || "Other", chains: s.p.chains, tvl_usd: s.p.tvl_usd,
  change_7d: s.p.change_7d, age_days: s.age, multiple: Number(s.mult.toFixed(3)),
  watchlist: watch.has(s.p.slug), farm_steps: farmSteps(s.p, i + 1),
}));

mkdirSync(out, { recursive: true });
cpSync(join(here, "dashboard"), join(out, "dashboard"), { recursive: true });
cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
writeFileSync(join(out, "board.json"), JSON.stringify({ as_of: snap.as_of, floor_usd: snap.floor_usd, rows }, null, 1));
// Compact tuples keep the dossier text under its cap: rank,name,slug,cat,chains,tvl,chg,implied,age,watch,mult
const tuples = rows.map(r => [r.rank, r.name, r.slug, r.category, r.chains.join(","), r.tvl_usd,
  r.change_7d, r.implied_value_usd, r.age_days, r.watchlist ? 1 : 0, r.multiple]);
const meta = { asOf: snap.as_of, floor: snap.floor_usd, total: snap.protocols.length,
  watch: snap.watchlist.length, globalMult: Number(globalMult.toFixed(3)) };
writeFileSync(join(out, "dashboard", "data.js"),
  `window.RADAR=${JSON.stringify({ meta, rows: tuples })};\n`);
writeFileSync(join(out, "dossier.json"), buildDossier(out, { text_max_bytes: 65536 }));
console.log(`board rows=${rows.length} watchlist covered=${rows.filter(r => r.watchlist).length}/${snap.watchlist.length} top=${rows[0].name} $${rows[0].implied_value_usd}`);
