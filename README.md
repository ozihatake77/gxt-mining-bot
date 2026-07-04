# ⛏️ GXT Mining Auto-Claim Bot

Auto-claims GXT mining rewards every hour. Works on **VPS** and **Termux** (Android).

## Features

- ✅ Auto-login via Supabase auth
- ✅ Claims mining rewards every hour
- ✅ Auto-solves slider puzzle captcha
- ✅ Logs balance, rate, and claim history
- ✅ Works on VPS, Termux, or any Node.js environment

## Quick Start

```bash
git clone https://github.com/ozihatake77/gxt-mining-bot.git
cd gxt-mining-bot
npm install
cp .env.example .env
nano .env   # Fill in your GXT email & password
node gxt-miner.mjs
```

## 📱 Termux Setup (Android)

```bash
# Install Termux from F-Droid: https://f-droid.org/packages/com.termux/

# Install Node.js
pkg update && pkg upgrade
pkg install nodejs git

# Clone & setup
git clone https://github.com/ozihatake77/gxt-mining-bot.git
cd gxt-mining-bot
npm install
cp .env.example .env
nano .env   # Fill in credentials

# Run
node gxt-miner.mjs

# Run in background (Termux)
nohup node gxt-miner.mjs > gxt.log 2>&1 &

# Check logs
tail -f gxt.log

# Stop
pkill -f gxt-miner
```

## 🖥️ VPS Setup

```bash
git clone https://github.com/ozihatake77/gxt-mining-bot.git
cd gxt-mining-bot
npm install
cp .env.example .env
nano .env

# Run in screen (persistent)
screen -dmS gxt node gxt-miner.mjs

# Check logs
screen -r gxt

# Detach: Ctrl+A, then D
```

## ⚙️ Configuration (.env)

```env
GXT_EMAIL=your-email@gmail.com
GXT_PASSWORD=your-password
```

## How It Works

1. Authenticates with GXT Exchange via Supabase
2. Checks mining state (last claim, balance, rate)
3. Calls `claim_mining_v1` RPC
4. If slider puzzle required → auto-solves via API
5. Waits until next claim is available (+1 min buffer)
6. Repeats forever

## Mining Info

- **Rate:** ~0.5 GXT/hour (admin configurable)
- **Max accumulation:** 24 hours
- **Claim frequency:** Once per hour

## ⚠️ Notes

- **Never commit `.env`** — it contains your password
- First claim may require slider puzzle (auto-solved by bot)
- Keep the bot running 24/7 for maximum rewards

## License

MIT
