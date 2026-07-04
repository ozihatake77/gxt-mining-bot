# ⛏️ GXT Mining Auto-Claim Bot

Automatically claims GXT mining rewards every hour from [GXT Exchange](https://gxtexchange.com/mining).

## Features

- ✅ Auto-login via Supabase auth
- ✅ Claims mining rewards every hour
- ✅ Auto-detects claim timing (waits for next available)
- ✅ Logs balance, rate, and claim history
- ✅ Runs in screen/tmux for 24/7 operation

## Setup

```bash
# 1. Clone
git clone https://github.com/ozihatake77/gxt-mining-bot.git
cd gxt-mining-bot

# 2. Install dependencies
npm install

# 3. Configure credentials
cp .env.example .env
nano .env   # Fill in your GXT email & password

# 4. Run
node gxt-miner.mjs
```

## Run in Background (VPS)

```bash
# Start in screen
screen -dmS gxt-miner node gxt-miner.mjs

# View logs
screen -r gxt-miner

# Detach: Ctrl+A, then D
```

## How It Works

1. Authenticates with GXT Exchange via Supabase
2. Checks mining state (last claim, balance, rate)
3. Calls `claim_mining_v1` RPC to claim rewards
4. Waits until next claim is available (+1 min buffer)
5. Repeats forever

## Mining Rate

- Default: **0.5 GXT/hour** (configurable by admin)
- Max accumulation: **24 hours** (claim within 24h or lose excess)

## ⚠️ Important

- **Never commit your `.env` file** — it contains your password
- First claim may require a **slider puzzle** (complete manually at [gxtexchange.com/mining](https://gxtexchange.com/mining))
- The bot cannot solve captchas — claim once manually if needed

## License

MIT
