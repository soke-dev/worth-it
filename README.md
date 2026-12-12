<p align="center">
  <img src="apps/mobile/assets/images/icon.png" width="96" alt="Worth It logo" />
</p>

<h1 align="center">worth it.</h1>

<p align="center">
  <b>See what the world costs in your crypto. Pay, save or split it on the spot.</b><br />
  A Seeker-first Android app for Solana, powered by CoinGecko data.
</p>

<p align="center">
  <a href="https://github.com/soke-dev/worth-it/releases/download/v0.1.0/worth-it.2.apk"><b>Download the APK</b></a> ·
  <a href="https://worth-it.up.railway.app">Website</a> ·
  <a href="https://youtu.be/hougiX4KnaM"><b>Demo video</b></a> ·
  <a href="#try-it-in-2-minutes">Try it</a> ·
  <a href="#coingecko-at-the-core">CoinGecko</a> ·
  <a href="#solana-and-seeker">Solana and Seeker</a>
</p>

<p align="center">
  <img src="docs/banner-features.png" width="860" alt="A mobile app for every price tag: scan any price, pay any shop, even bank-only shops, save for it, split the bill, gasless" />
</p>

Built for the **Long Tail hackathon (CoinGecko × Superteam)**, **Seeker Mobile** track. Runs on **Solana mainnet**.

---

## Contents

- [The problem](#the-problem)
- [What Worth It does](#what-worth-it-does)
- [Demo](#demo)
- [Try it in 2 minutes](#try-it-in-2-minutes)
- [Features in detail](#features-in-detail)
- [CoinGecko at the core](#coingecko-at-the-core)
- [Solana and Seeker](#solana-and-seeker)
- [How a payment works](#how-a-payment-works)
- [Fees and limits](#fees-and-limits)
- [Architecture](#architecture)
- [API reference](#api-reference)
- [Run it yourself](#run-it-yourself)
- [Security and privacy](#security-and-privacy)
- [Status and roadmap](#status-and-roadmap)
- [Team](#team)

## The problem

Crypto prices mean nothing until you're standing in front of something you want. "SOL is $160" doesn't tell you
whether you can afford the ₦450,000 headphones on the shelf in Ikeja, or whether waiting a week would have made them
cheaper in your tokens. And if you can afford them, paying a shop in crypto still means swaps, addresses and fees,
and most shops here don't take crypto at all: they take bank transfers.

## What Worth It does

Worth It opens on the camera. What you point it at decides what happens.

| You point at | Worth It shows | Then you can |
|---|---|---|
| **A price tag** (₦450,000, $299, £80) | What it costs in SOL, USDC, SKR and every safe token you hold, whether your wallet covers it, and what the same price cost 30 days ago | **Pay** with any token, or **Save for it** |
| **A shop's Solana Pay QR** | The shop and the amount (or the price you just scanned) | Pay in one wallet approval; the shop receives USDC |
| **A shop's "pay by transfer" sign** | The bank, 10-digit account number and account name, read on the phone | Pay in crypto; the shop receives an ordinary **naira bank transfer** |
| **A receipt** | Each line as an item, with VAT shared in proportion | **Split**: share one link; friends claim what they had and pay in any token; you get USDC |

<p align="center">
  <img src="docs/screens/01-home.png" width="132" alt="Home screen with Connect wallet" />
  <img src="docs/screens/02-cost.png" width="132" alt="What it costs you: the price in SOL, USDC and SKR, with last month vs today" />
  <img src="docs/screens/03-save.png" width="132" alt="Save for it: a goal set aside in USDC" />
  <img src="docs/screens/04-pay.png" width="132" alt="Confirm payment: pay in SKR, the shop receives USDC, gasless" />
  <img src="docs/screens/05-paid.png" width="132" alt="Paid: 43.70 SKR became 0.37 USDC, confirmed on Solana" />
  <img src="docs/screens/06-wallet.png" width="132" alt="Wallet: balances priced by CoinGecko, Genesis perk, Activity" />
</p>

**Nigeria first** (naira prices, Lagos shops), but any local currency works: NGN, USD, GBP, EUR, KES, GHS, ZAR.

**Why only on a phone:** the camera reads the tag (or the shop's bank sign) while you're in the shop, and the wallet
that pays is already in your pocket.

## Demo

[![Worth It demo video](https://img.youtube.com/vi/hougiX4KnaM/maxresdefault.jpg)](https://youtu.be/hougiX4KnaM)

**[Watch the demo on YouTube](https://youtu.be/hougiX4KnaM)** (2:53): the price-tag scan, Mobile Wallet Adapter sign-in,
a gasless Solana Pay payment in SKR, paying a bank-only shop in naira, a bill split, and how it's built.

## Try it in 2 minutes

1. Download [the APK](https://github.com/soke-dev/worth-it/releases/download/v0.1.0/worth-it.2.apk) on an Android
   phone or a Seeker and install it (allow installs from your browser if Android asks).
2. Have a Solana wallet app installed: **Seeker Wallet**, Phantom or Solflare.
3. Open Worth It and tap **Connect wallet**. Your wallet asks once to connect and sign in; nothing moves.
4. Point the camera at any price tag, or tap the keypad to type one, like `450000`.
5. Pick a token to see the cost, the coverage and the 30-day line. Tap **Save for it** or **Pay**.
6. On **Pay**, scan a shop's Solana Pay code, or tap the shutter on its "pay by transfer" sign (or type the bank
   details) to pay a bank-only shop in naira.
7. On the **Split** tab, scan a receipt, tap your own items, and share the link with friends.

Worth It pays the network fee for every transaction, so you need no SOL for gas. Payments are real mainnet payments.

## Features in detail

### Scan a price
- Text recognition runs **on the device** (ML Kit). No photo is uploaded.
- The parser picks the most likely price: lines with a currency marker (`₦`, `NGN`, `$`, `£`, `€`, `KSh`, `GH₵`, `R`)
  first, then the largest text. It fixes common misreads such as `O` for `0`.
- The currency pill on the camera switches between NGN, USD, GBP, EUR, KES, GHS and ZAR.

### What it costs you
- The price in every token you hold that passes the safety rules, with **Covered** or **Short by …** for each.
- **Last month vs today**: what the same item cost in that token 30 days ago, with a small chart.
- Every price on screen carries **Prices by CoinGecko** with a link.

### Save for it
- Turns a scanned price into a goal. Choose an amount, repeat weekly or monthly, and see when you'd reach it.
- Savings are **non-custodial**: the USDC stays in your own wallet and is tracked against the goal (saving in USDC
  needs no transaction; saving from another token swaps it to USDC in your own wallet).
- When your wallet covers the price, the goal shows **Wallet covers it** with **Pay now**.

### Pay with Solana Pay
- Scans `solana:` transfer requests. A code without an amount uses the price you just scanned.
- Pay with SOL, USDC, SKR or any safe token. The shop receives exactly the USDC it asked for, with its Solana Pay
  reference keys attached so its checkout sees the payment.
- One approval in your wallet. No SOL needed for gas.

### Pay a shop that only takes bank transfers
- On the **Pay** tab, tap the shutter on the shop's "pay by transfer" sign. Worth It reads the bank (OPay, Moniepoint,
  Kuda, GTBank, Nomba and 20+ others), the 10-digit account number and the account name. You check them and confirm.
- You pay in crypto; the USDC settles to the Worth It settlement wallet, and the shop is paid in **naira** to the
  account on its sign.
- The receipt screen tracks the payout ("Sending ₦500 to Nomba ••7928", then "sent"). Each payout is managed in the
  admin console.

### Split the bill
- Scan a receipt: each line becomes an item, VAT is shared in proportion to what each person had, and you can fix
  anything the camera misread.
- Tap your own items, then share one link (`https://worth-it.up.railway.app/bill/<id>`). On Android it opens the bill
  in Worth It, or offers the download. The bill's QR code works too.
- Friends tap what they had and pay their share in any token; you receive USDC. **Paid back** tracks progress.

### Wallet and activity
- Total balance in your local currency, with each token's price and 24h change from CoinGecko.
- **Activity**: every payment, save and split share, filterable, with naira payout status for bank payments.
- Seeker Genesis Token status, local currency, goal alerts, Solscan link and disconnect.

### Admin console (`/admin`)
- **Overview**: scans, volume, fees, wallets, CoinGecko calls and cache hit rate, fee-sponsor balance and spend.
- **Tokens and risk**: the safety rules, per-token overrides, and a live check of any mint.
- **Payments and splits**, **Naira payouts** (mark a payout sent with its reference), **Users, goals and alerts**.

## CoinGecko at the core

<p align="center">
  <img src="docs/banner-coingecko-seeker.png" width="860" alt="Powered by CoinGecko, built for Seeker" />
</p>

Every number in Worth It comes from CoinGecko, through our backend, which holds the key. The APK contains no API key.

| CoinGecko endpoint | What it powers |
|---|---|
| `/simple/price` with local `vs_currencies` | Token prices in naira and other local currencies, and the dollar rate |
| `/onchain/simple/networks/solana/token_price/{addresses}` | Prices for any Solana token in the wallet, by mint address |
| `/coins/{id}/market_chart` | "Last month vs today", in local currency |
| `/onchain/networks/solana/pools/{pool}/ohlcv/day` | 30-day history for tokens without a CoinGecko coin id |
| `/onchain/networks/solana/tokens/{addr}` and `/pools` | Best pool liquidity: a token is offered only if it can really be swapped |
| `/onchain/networks/solana/tokens/{addr}/info` | Top-10 holder share and mint/freeze authority |
| `/search`, `/coins/{id}` | Finding the SKR mint |
| `/simple/supported_vs_currencies` | Checking local currencies |

**Token safety rules** (editable in the admin console). A token is offered for payment only if it passes all of them:

| Rule | Default |
|---|---|
| Pool liquidity | at least **$50,000** |
| Top-10 holders | at most **60%** of supply |
| Mint authority | none (renounced) |
| Freeze authority | none |
| Price | must exist on CoinGecko |

Tokens that fail are shown as "can't pay with this" or hidden; an admin can override any mint.

Every screen that shows a price says **Prices by CoinGecko** and links to it, and so does the website. Responses are
cached per endpoint, and the admin console tracks calls, errors, latency, cache hit rate and monthly usage.

## Solana and Seeker

- **Mobile Wallet Adapter, Seeker first.** Connect and Sign In With Solana happen in one wallet prompt, with a
  server-issued single-use nonce verified on the backend, which then issues a session token. Every payment is signed
  in the user's wallet over MWA (`signTransactions`): Seeker Wallet, Phantom, Solflare or any MWA wallet.
- **Verified app identity.** The site publishes Digital Asset Links (`/.well-known/assetlinks.json`) for
  `com.worthit.app`, so wallets can verify the app over MWA.
- **Gasless.** The backend's fee wallet is the fee payer for every transaction and pays the rent for any new token
  account.
- **Pay with any token, the shop gets USDC.** A Jupiter ExactOut swap turns the user's token into the exact USDC
  amount, then an SPL `transferChecked` pays the shop, carrying the **Solana Pay** reference keys.
- **SKR** is shown first and accepted for payment everywhere, priced through CoinGecko.
- **Seeker Genesis Token perk.** Holders pay no Worth It fee, checked on chain at every sign-in
  (`@solana-mobile/skr-genesis-token`).
- **No custom program.** Everything uses existing mainnet programs (Jupiter, SPL Token, Associated Token Account,
  Memo, Compute Budget), so there is nothing to audit or upgrade.
- **Built for the dApp Store:** made from the Solana Mobile Expo template, shipped as a signed APK with package
  `com.worthit.app`.

## How a payment works

1. The app sends `/pay/build` the token to pay with and the amount (a Solana Pay request, a local price, a split share
   or a bank payout).
2. The backend checks the token against the safety rules and the user's daily limit, converts the price to USDC with
   CoinGecko, and asks Jupiter for an **ExactOut** route into that USDC.
3. It builds one versioned transaction: compute budget, Jupiter swap, create the recipient's USDC account if needed,
   `transferChecked` with the Solana Pay references, the Worth It fee when it applies, and a memo. The **fee payer is
   the Worth It sponsor**.
4. It simulates the transaction on mainnet (Helius RPC). If it would fail, the user is told before the wallet opens.
5. The wallet signs over **Mobile Wallet Adapter**.
6. `/pay/submit` checks the signed transaction: the user's signature, the fee payer, and that **every instruction the
   server built is still there and unchanged**. Some wallets add a priority fee or read-only Lighthouse checks; those
   are accepted (priority fee capped), anything else is refused.
7. The sponsor adds its signature, sends it, and waits for confirmation. Goals, split lines and naira payouts update
   once it confirms.

## Fees and limits

| | |
|---|---|
| Network fee | **Paid by Worth It** (the sponsor wallet), for every user |
| Worth It fee | **0.3%** of the payment, waived for **Seeker Genesis Token** holders and for saving |
| Sponsored transactions | up to 25 per wallet per day, and 0.25 SOL of sponsored fees per day overall |
| Bank payouts | up to ₦200,000 per payment |

## Architecture

```
 Android app (Expo, React Native)          Backend (Hono, Node 24)               Outside
 ─────────────────────────────────         ─────────────────────────             ───────────────
 Camera + on-device text recognition  ──▶  /quote  ── CoinGecko proxy + cache ─▶  CoinGecko API
 Mobile Wallet Adapter (sign in, sign) ◀─▶  /pay/build  ── Jupiter quote ──────▶  Jupiter
                                           /pay/submit ── check, co-sign, send ▶  Solana mainnet (Helius RPC)
 Goals, Split, Wallet, Activity       ──▶  Postgres: users, goals, bills, payments, payouts
 Bank sign → naira payout             ──▶  settlement wallet ── naira bank transfer to the shop
 Split links (https …/bill/<id>)      ◀──  link page + Digital Asset Links
                                           /admin: tokens, payments, naira payouts, users, alerts
```

| Folder | What's inside |
|---|---|
| `apps/mobile` | Expo app from the Solana Mobile `expo-kit-wallet` template: Solana Kit, Wallet UI (MWA), ML Kit text recognition, expo-camera, expo-router, over-the-air updates |
| `apps/api` | Hono on Node 24, Postgres, CoinGecko client with caching, token safety, Jupiter, transaction builder and fee sponsor, sign-in, bills, payouts, goal alerts |
| `apps/admin` | Admin console (React + Vite), served by the API at `/admin` |
| `apps/web` | The website, served by the API at `/` |

## API reference

App routes are under `/v1`. Routes marked 🔒 need the session token from sign-in.

| Route | What it does |
|---|---|
| `GET /config` | Public settings: token mints (USDC, SOL, SKR), the fee sponsor, the fee rate, the sign-in domain and CoinGecko attribution |
| `POST /auth/nonce`, `POST /auth/verify` | Sign In With Solana: issue a nonce, verify the signed message, return a session |
| `GET /me`, `PATCH /me` 🔒 | The user, local currency and alert settings |
| `GET /wallet` 🔒 | Balances priced by CoinGecko, with a safety status per token |
| `GET /quote` | A local price in every token, with coverage and 30-day history |
| `GET /tokens/:mint/check` | The safety check for one token |
| `GET /goals`, `POST /goals`, `PATCH /goals/:id` 🔒 | Goals, with saved amount, progress and coverage |
| `GET /bills`, `POST /bills`, `GET /bills/:id`, `POST /bills/:id/claim` | Splits: create, read, claim or release items |
| `POST /pay/build`, `POST /pay/submit` 🔒 | Build a sponsored transaction; check, co-sign and send it |
| `GET /payments`, `GET /payments/:id` 🔒 | Activity, and one payment with its naira payout status |
| `GET /bill/:id` (no `/v1`) | The shareable split page, which opens the app |
| `GET /.well-known/assetlinks.json` | Digital Asset Links for `com.worthit.app` |

## Run it yourself

**Backend.** One Node service plus Postgres. The root `package.json` builds the API and admin console.
Variables are listed in [`apps/api/.env.example`](apps/api/.env.example):

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres |
| `COINGECKO_API_KEY`, `COINGECKO_PLAN` | CoinGecko key and plan (`demo` or `pro`) |
| `HELIUS_RPC_URL` | Solana RPC |
| `SPONSOR_SECRET_KEY` | Fee wallet that pays network fees (fund it with a little SOL) |
| `JWT_SECRET`, `ADMIN_PASSWORD` | Sessions and the admin console |
| `FEE_WALLET`, `FEE_BPS` | Optional Worth It fee |
| `SETTLEMENT_WALLET` | Receives the USDC for naira bank payouts |

```
cd apps/api && cp .env.example .env && npm install && npm run dev
cd apps/admin && npm install && npm run dev
```

**App.** Mobile Wallet Adapter needs a real build; Expo Go won't work.

```
cd apps/mobile
echo EXPO_PUBLIC_API_URL=https://your-api-domain > .env
npm install
npm run android                                     # development build on a phone or emulator
npx eas-cli build -p android --profile preview      # installable APK
```

No Seeker? Test with Phantom or Solflare, or Solana Mobile's Fake Wallet:
`npx solana-mobile@latest device install fakewallet`.

## Security and privacy

- No API keys, RPC keys or private keys in the app or this repository. They live only in the server's environment.
- The fee wallet only signs transactions the server built itself: after the user signs, every instruction is checked,
  and only a capped priority fee or read-only Lighthouse checks may be added.
- Sign-in nonces are single use and expire after five minutes.
- Price tags, signs and receipts are read on the phone; no images leave the device.
- Users are wallets: no names, emails or phone numbers are stored. Bank details are stored only with the payout they
  belong to.

## Status and roadmap

**Working on mainnet:** wallet connect and sign-in, price scanning, cost in your tokens with 30-day history, Solana
Pay payments with any token (gasless), paying bank-only shops in naira, saving for goals, receipt splitting with
shareable links, payment activity, Seeker Genesis Token perk, SKR, admin console, over-the-air app updates.

**In progress:** naira payouts are confirmed from the admin console while the payout API is connected; goal push
alerts run on the server, and delivery to phones needs Firebase set up.

**Next:** Android home-screen widget for goals, NFC tap to join a split, dApp Store listing.

## Team

Built by Soke: [@soke_decentra](https://x.com/soke_decentra) on X, [@soke-dev](https://github.com/soke-dev) on GitHub.
