#!/usr/bin/env node
/**
 * GXT Mining Auto-Claim Bot
 * Claims GXT mining rewards every hour via Supabase RPC.
 *
 * Setup:
 *   1. npm install
 *   2. cp .env.example .env
 *   3. Edit .env with your GXT email & password
 *   4. node gxt-miner.mjs
 *
 * Run in background:
 *   screen -dmS gxt-miner node gxt-miner.mjs
 */

import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import { readFileSync, existsSync } from 'fs';

// ═══════════════════════════════════════════
// LOAD .env FILE (simple parser, no deps)
// ═══════════════════════════════════════════
function loadEnv() {
  const envPath = new URL('.env', import.meta.url).pathname;
  if (!existsSync(envPath)) return;
  const lines = readFileSync(envPath, 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}
loadEnv();

// ═══════════════════════════════════════════
// CONFIG (from environment or .env)
// ═══════════════════════════════════════════
const SUPABASE_URL = 'https://eoerppzmsxhgmrcxrika.supabase.co';
const SUPABASE_KEY = 'sb_publishable_j-w0ixQxY1i505RyOrepyQ_9KosAIBA';
const EMAIL = process.env.GXT_EMAIL;
const PASSWORD=process.env.GXT_PASSWORD;
const CHECK_INTERVAL = 60 * 1000; // Check every 60s

if (!EMAIL || !PASSWORD) {
  console.error('❌ Missing GXT_EMAIL or GXT_PASSWORD in environment or .env file.');
  console.error('   cp .env.example .env && nano .env');
  process.exit(1);
}

// ═══════════════════════════════════════════
// SUPABASE CLIENT
// ═══════════════════════════════════════════
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

function log(level, msg) {
  const ts = new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta', hour12: false });
  const icons = { info: 'ℹ️', success: '✅', error: '❌', warn: '⚠️' };
  console.log(`[${ts}] ${icons[level] || '•'} ${msg}`);
}

// ═══════════════════════════════════════════
// AUTH
// ═══════════════════════════════════════════
let accessToken = null;
let tokenExpiry = 0;

async function authenticate() {
  if (accessToken && Date.now() < tokenExpiry - 5 * 60 * 1000) return accessToken;
  log('info', 'Authenticating...');
  const { data, error } = await supabase.auth.signInWithPassword({ email: EMAIL, password: PASSWORD });
  if (error) { log('error', `Auth failed: ${error.message}`); return null; }
  accessToken = data.session.access_token;
  tokenExpiry = Date.now() + (data.session.expires_in * 1000);
  log('success', `Authenticated as ${data.user.email}`);
  return accessToken;
}

// ═══════════════════════════════════════════
// MINING CLAIM
// ═══════════════════════════════════════════
async function claimMining() {
  const key = crypto.randomUUID();
  log('info', `Calling claim_mining_v1 (${key.slice(0, 8)}...)`);
  const { data, error } = await supabase.rpc('claim_mining_v1', {
    _idempotency_key: key,
    _puzzle_id: null,
  });

  if (error) {
    const msg = error.message || '';
    if (msg.includes('puzzle_required') || msg.includes('puzzle_invalid')) {
      log('warn', 'Slider puzzle required — claim once manually at https://gxtexchange.com/mining');
      return { status: 'puzzle_required' };
    }
    log('error', `Claim failed: ${msg} (${error.code})`);
    return { status: 'error', error: msg };
  }

  if (data?.ok) {
    const reward = Number(data.reward || 0);
    const next = data.next_claim_at ? new Date(data.next_claim_at) : null;
    log('success', `+${reward.toFixed(4)} GXT mined! Next: ${next?.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }) || 'unknown'}`);
    return { status: 'success', reward, nextClaim: next };
  }

  if (data?.next_in_seconds) {
    const s = Math.ceil(Number(data.next_in_seconds));
    log('info', `Too soon. Next in ${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m ${s % 60}s`);
    return { status: 'too_soon', nextIn: s };
  }

  log('warn', `Unknown: ${JSON.stringify(data)}`);
  return { status: 'unknown', data };
}

// ═══════════════════════════════════════════
// MAIN LOOP
// ═══════════════════════════════════════════
async function runCycle() {
  const token = await authenticate();
  if (!token) return 5 * 60 * 1000;

  // Fetch current state
  const { data: state } = await supabase.from('mining_state').select('*').maybeSingle();
  const { data: rateData } = await supabase.from('admin_settings').select('value').eq('key', 'mining_rate_per_hour').maybeSingle();
  const { data: balData } = await supabase.from('balances').select('amount').eq('asset', 'GXT').maybeSingle();

  const rate = Number(rateData?.value || 0.1);
  const balance = Number(balData?.amount || 0);
  const totalMined = Number(state?.total_mined || 0);
  const lastClaim = state?.last_claim_at ? new Date(state.last_claim_at).getTime() : 0;
  const hoursAgo = ((Date.now() - lastClaim) / 3600000).toFixed(1);

  log('info', `Balance: ${balance.toFixed(4)} GXT | Rate: ${rate}/hr | Mined: ${totalMined.toFixed(4)} | Last: ${hoursAgo}h ago`);

  const result = await claimMining();

  if (result.status === 'success') {
    const wait = result.nextClaim ? (result.nextClaim.getTime() - Date.now() + 60000) : 3600000;
    return Math.max(CHECK_INTERVAL, wait);
  }
  if (result.status === 'too_soon') return Math.max(CHECK_INTERVAL, result.nextIn * 1000 + 60000);
  if (result.status === 'puzzle_required') return 3600000;
  return 5 * 60 * 1000;
}

// ═══════════════════════════════════════════
// START
// ═══════════════════════════════════════════
console.log('═══════════════════════════════════════════');
console.log('       GXT MINING AUTO-CLAIM BOT');
console.log(`       LIVE - ${new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta', hour12: false })} WIB`);
console.log('═══════════════════════════════════════════');
console.log('');

while (true) {
  try {
    const wait = await runCycle();
    log('info', `Next check in ${Math.round(wait / 60000)} min\n`);
    await new Promise(r => setTimeout(r, wait));
  } catch (err) {
    log('error', `Unexpected: ${err.message}`);
    await new Promise(r => setTimeout(r, 60000));
  }
}
