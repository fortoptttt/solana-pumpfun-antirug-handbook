# 🛡️ The Complete Solana & Pump.fun Anti-Rug Handbook (Beginner → Quant Level)

A practical, zero-fluff field guide to understanding **Solana memecoin microstructure**, **Pump.fun bonding curves**, **wash-trading detection**, and **automated RugCheck auditing** — written for both beginners placing their first trade and developers building on-chain scanners.

> **Disclaimer:** Educational & analytical reference only. Memecoins are extremely volatile. Never risk capital you cannot afford to lose.

---

## Table of Contents
1. [How Pump.fun Bonding Curves Actually Work (Exact Math)](#1-how-pumpfun-bonding-curves-actually-work-exact-math)
2. [The 7 Most Common Solana Rugpull & Trap Patterns](#2-the-7-most-common-solana-rugpull--trap-patterns)
3. [On-Chain Microstructure Metrics That Separate Real Runs from Scams](#3-on-chain-microstructure-metrics-that-separate-real-runs-from-scams)
4. [Beginner's 30-Second Pre-Buy Safety Checklist](#4-beginners-30-second-pre-buy-safety-checklist)
5. [For Developers: Free 30-Line Live Token Auditor (Node.js)](#5-for-developers-free-30-line-live-token-auditor-nodejs)
6. [Position Sizing, Latency & Exit Discipline](#6-position-sizing-latency--exit-discipline)
7. [Automated 24/7 Monitoring (Free Tool)](#7-automated-247-monitoring-free-tool)

---

## 1. How Pump.fun Bonding Curves Actually Work (Exact Math)

Most beginners think a new Pump.fun token trades on an order book. It doesn't — until graduation, every trade executes against a deterministic **constant-product bonding curve** ($x \cdot y = k$).

### Virtual vs. Real Reserves
Every curve tracks four numbers:
- `virtual_quote_reserves` ($V_q$): starts near **30 SOL** (sets the initial price floor).
- `virtual_token_reserves` ($V_t$): starts near **1.073B tokens**.
- `real_quote_reserves` ($R_q$): actual SOL deposited by buyers (starts at **0 SOL**, graduates around **~85 SOL**).
- `real_token_reserves` ($R_t$): tokens remaining for sale on the curve (starts near **793.1M**).

### Exact Price, Fee & Slippage Math
Spot price is simply:
$$P = \frac{V_q}{V_t}$$

When you buy with gross spend $S$ SOL (after protocol fee $f_p \approx 0.95\%$ and creator fee $f_c \approx 0.30\%$, total $\approx 1.25\%$ each way):
$$S_{\text{net}} = S \cdot (1 - f_p - f_c), \qquad \Delta T = \frac{S_{\text{net}} \cdot V_t}{V_q + S_{\text{net}}}$$

When you sell $\Delta T$ tokens back to the curve:
$$G = \min\!\left(R_q,\; \frac{\Delta T \cdot V_q}{V_t + \Delta T}\right), \qquad \text{Net SOL} = G \cdot (1 - f_p - f_c)$$

### Why This Math Matters to Beginners
1. **Round-trip friction is ~2.5% + Solana priority/tx fees** *before* price impact. A token must rise at least **+3% to +4%** just to break even on a small trade.
2. **Low-reserve curves (`R_q < 5 SOL`) have massive price impact:** a single 2 SOL whale sell can drop price by **15–25% in one slot (400ms)**.
3. **2-slot latency reality:** Even fast bots experience 1–2 slots (~0.4–0.8s) between seeing a signal and landing on-chain. Chasing vertical green candles usually fills at the local top.

---

## 2. The 7 Most Common Solana Rugpull & Trap Patterns

| # | Trap Pattern | How It Looks to a Beginner | How to Spot It On-Chain |
|---|---|---|---|
| **1** | **Active Mint / Freeze Authority** | Token pumps cleanly, then suddenly you cannot sell or supply inflates 100×. | `mintAuthority !== null` or `freezeAuthority !== null` on SPL metadata / RugCheck. |
| **2** | **Bundled Launch (Hidden Sniper Cluster)** | "Organic" launch hits $40K MCap in 15 seconds with 40 buys. | Top-3 non-LP wallets hold **> 45%** of circulating supply, or funded in the exact same block. |
| **3** | **Wash-Trading / Volume Bots** | DexScreener shows 500 trades in 5 minutes and 80% buys. | **Repeat-buy ratio** (`buyCount / uniqueBuyers > 1.6`) or **tiny-trade spam** (`> 40%` of trades under `0.025 SOL`). |
| **4** | **Dev Dump Trap** | Creator buys 3–8 SOL at launch, waits for retail to push 2×, dumps everything in 1 tx. | Track creator wallet balance; exit immediately if creator sells `>= 0.15 SOL`. |
| **5** | **Dead-Cat Bounce** | Token shows `+12%` in the last 5 minutes, looks like a comeback. | Check **1-hour change (`chg1h`)** and **distance from 800-slot high**: if `chg1h < -15%`, it's usually exit liquidity. |
| **6** | **Thin Liquidity Illusion** | Market cap says `$250K`, so it looks "established". | Check **Liquidity / MCap ratio** and **5m Volume / Liquidity turnover**. `$250K` MCap with `$4K` liquidity collapses on one `$800` sell. |
| **7** | **Graduation Dump** | Traders pile in at 95% bonding curve expecting Raydium/PumpSwap moonshot. | Statistically, late entries right before migration (`R_q > 75 SOL`) often suffer instant post-migration profit taking unless fresh organic buyers dominate. |

---

## 3. On-Chain Microstructure Metrics That Separate Real Runs from Scams

After analyzing tens of thousands of Solana pools and bonding-curve trades, five quantitative signals consistently outperform hype and social chatter:

### A. Real Liquidation Share of Top Holders ($s_1$ and $s_3$)
Don't just look at raw token percentage — compute **how much of the real SOL reserve ($R_q$) the top-1 and top-3 non-LP holders can drain** if they market-sell right now:
- **Healthy dispersion:** Top-1 non-LP holder $\le 15\%$, Top-3 combined $\le 40\text{–}45\%$.
- **Danger zone:** Top-1 $> 20\%$ or Top-3 $> 50\%$ (one wallet can wipe the curve).
- *Pro tip:* Always exclude known AMM / Raydium / PumpSwap liquidity vaults and burn addresses before computing holder concentration.

### B. Anti-Wash Organic Buyer Ratio
$$\text{Repeat Ratio} = \frac{\text{Total Buy Transactions}}{\text{Unique Buying Wallets}}$$
- **Organic viral demand:** $\text{Repeat Ratio} \le 1.25$ (lots of distinct humans buying once).
- **Volume-bot manipulation:** $\text{Repeat Ratio} > 1.80$ (the same 5–10 wallets cycling buys/sells to trend on scanners).

### C. 5-Minute Order-Flow Imbalance & Turnover
Combine three filters together rather than using any one alone:
1. **Buy Share (`5m`):** $\frac{\text{buys}_{5m}}{\text{buys}_{5m} + \text{sells}_{5m}} \ge 57\text{–}62\%$ with at least `15–20` buys.
2. **Liquidity Turnover (`5m`):** $\frac{\text{Volume}_{5m}}{\text{Liquidity}} \ge 0.05\text{–}0.10$ (filters out sleepy, stagnant pools).
3. **Higher-Timeframe Alignment:** `priceChange.m5` in `[+3.5%, +150%]` **AND** `priceChange.h1 >= -10%` (confirms breakout, avoids catching falling knives).

### D. Instruction & Retail Flow Signatures on Pump.fun
On Solana Pump.fun transactions, `track_volume = true` and retail entry instructions (`buy_exact_sol_in`) strongly correlate with real frontend human traders, whereas bulk `buy_exact_quote_in` with `track_volume = false` is heavily skewed toward sniper routers and MEV bots.

### E. Composite Safety Gate (RugCheck)
Always cross-check automated risk scores before touching a pool:
- Reject `score > 1500–2000`, active `mintAuthority` / `freezeAuthority`, honeypot / copycat flags, and unverified tokens where the risk report fails to resolve.

---

## 4. Beginner's 30-Second Pre-Buy Safety Checklist

Before clicking **Buy** on *any* Solana memecoin, verify all 6 boxes:

- [ ] **Mint & Freeze Authority:** Revoked (`null`).
- [ ] **RugCheck Score:** Low / Clean (`< 1500`, zero `danger` flags).
- [ ] **Liquidity:** At least `$8K–$15K+` (avoid sub-`$5K` micro-traps unless you accept instant `-80%` risk).
- [ ] **Top Holders:** No single non-LP wallet holding `> 15%` of supply.
- [ ] **Trend Check:** Positive 5m momentum (`+4%` to `+80%`) **without** a `-30%` 1-hour collapse.
- [ ] **Pre-defined Exit:** Know your take-profit ladder (e.g. sell `50%` at `+40%–+80%` to pull initial capital out, trail the rest) **before** you enter.

---

## 5. For Developers: Free 30-Line Live Token Auditor (Node.js)

You don't need expensive paid RPCs to audit Solana tokens. Both **DexScreener** and **RugCheck** provide fast, free public JSON endpoints.

Run the included script in this repo (`examples/check-token.mjs`):

```bash
node examples/check-token.mjs <SOLANA_TOKEN_MINT>
```

Core logic (zero npm dependencies, Node.js 22+):

```js
const mint = process.argv[2];
const [ds, rug] = await Promise.all([
  fetch(`https://api.dexscreener.com/tokens/v1/solana/${mint}`).then(r => r.json()),
  fetch(`https://api.rugcheck.xyz/v1/tokens/${mint}/report/summary`).then(r => r.json()),
]);

const pair = (ds || [])
  .filter(p => p.chainId === 'solana')
  .sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0];

const buys = pair.txns?.m5?.buys || 0;
const sells = pair.txns?.m5?.sells || 0;
const buyRatio = buys + sells ? ((buys / (buys + sells)) * 100).toFixed(1) : 0;

console.log({
  symbol: pair.baseToken.symbol,
  mcapUsd: Math.round(pair.marketCap || pair.fdv || 0),
  liqUsd: Math.round(pair.liquidity?.usd || 0),
  m5Flow: `${buys} buys / ${sells} sells (${buyRatio}%)`,
  vol5mUsd: Math.round(pair.volume?.m5 || 0),
  chg5mPct: pair.priceChange?.m5,
  rugScore: rug?.score ?? 'unverified',
  risks: (rug?.risks || []).map(r => `${r.level}:${r.name}`),
});
```

---

## 6. Position Sizing, Latency & Exit Discipline

Even a 70% win-rate signal loses money with bad risk management. Three rules that protect your bankroll:

1. **Cap every trade to `<= 1%–2%` of total capital** (and `<= 0.5%–1%` of pool liquidity so your own exit doesn't crash the chart).
2. **Don't marry memecoins:** Most Pump.fun impulses peak within **minutes to an hour**. Locking partial profits (`+30%` / `+50%` / `2x`) turns volatile spikes into realized SOL.
3. **Cut invalidations fast:** If dev dumps or 5m buy pressure flips sharply negative (`< 35%` buys) on rising sell volume, exit early instead of hoping for a miracle bounce.

---

## 7. Automated 24/7 Monitoring (Free Tool)

If you don't want to run these checks manually before every trade, we turned the exact anti-rug & microstructure pipeline from this guide into a free 24/7 live radar:

- **📡 Free Live Anti-Rug Signal Feed (with 1m candlestick entry charts & public PnL tracking):** [https://t.me/SolPulseFlowBot1](https://t.me/SolPulseFlowBot1)
- **🔎 Free Instant `/scan <mint>` Bot (paste any Solana CA for a 1-second RugCheck + 5m flow audit):** [@SolPulseFlowBot](https://t.me/SolPulseFlowBot)

---

*Licensed under MIT. PRs, additional rug patterns, and improvements are welcome!*
