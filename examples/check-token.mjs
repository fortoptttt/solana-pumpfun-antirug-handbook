#!/usr/bin/env node
// Free zero-dependency Solana Token Anti-Rug & 5m Flow Auditor (Node.js 22+)
// Usage: node examples/check-token.mjs <SOLANA_MINT_ADDRESS>

const mint = process.argv[2];
if (!mint) {
  console.error('Usage: node examples/check-token.mjs <SOLANA_MINT_ADDRESS>');
  process.exit(1);
}

const UA = { 'User-Agent': 'SolanaAntiRugHandbook/1.0' };
const [dsRes, rugRes] = await Promise.all([
  fetch(`https://api.dexscreener.com/tokens/v1/solana/${mint}`, { headers: UA }).then(r => (r.ok ? r.json() : null)),
  fetch(`https://api.rugcheck.xyz/v1/tokens/${mint}/report/summary`, { headers: UA }).then(r => (r.ok ? r.json() : null)),
]);

const pair = Array.isArray(dsRes)
  ? dsRes.filter(p => p.chainId === 'solana').sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0]
  : null;

if (!pair) {
  console.error('No active Solana liquidity pair found for:', mint);
  process.exit(1);
}

const buys = pair.txns?.m5?.buys || 0;
const sells = pair.txns?.m5?.sells || 0;
const buyRatio = buys + sells > 0 ? +((buys / (buys + sells)) * 100).toFixed(1) : 0;
const liqUsd = Number(pair.liquidity?.usd || 0);
const vol5mUsd = Number(pair.volume?.m5 || 0);
const turnover5m = liqUsd > 0 ? +((vol5mUsd / liqUsd) * 100).toFixed(1) : 0;
const rugScore = rugRes?.score ?? null;
const risks = (rugRes?.risks || []).map(r => `${r.level}:${r.name}`);

const hasDanger = (rugRes?.risks || []).some(r => r.level === 'danger');
const verdict =
  rugScore === null ? 'UNVERIFIED (skip)' :
  hasDanger || rugScore > 2000 ? 'HIGH RISK (avoid)' :
  liqUsd < 8000 ? 'THIN LIQUIDITY (caution)' :
  buyRatio >= 58 && (pair.priceChange?.m5 || 0) >= 3 && (pair.priceChange?.h1 || 0) >= -10
    ? 'CLEAN + BULLISH FLOW'
    : 'CLEAN (neutral flow)';

console.log(JSON.stringify({
  symbol: pair.baseToken.symbol,
  name: pair.baseToken.name,
  mint,
  dex: pair.dexId,
  mcapUsd: Math.round(pair.marketCap || pair.fdv || 0),
  liqUsd: Math.round(liqUsd),
  vol5mUsd: Math.round(vol5mUsd),
  turnover5mPct: turnover5m,
  m5Buys: buys,
  m5Sells: sells,
  buyRatioPct: buyRatio,
  chg5mPct: pair.priceChange?.m5 ?? 0,
  chg1hPct: pair.priceChange?.h1 ?? 0,
  rugScore,
  risks,
  verdict,
}, null, 2));
