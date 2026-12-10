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
  <a href="#demo">Demo video</a> ·
  <a href="#try-it-in-2-minutes">Try it</a> ·
  <a href="#coingecko-at-the-core">CoinGecko</a> ·
  <a href="#solana-and-seeker">Solana and Seeker</a>
</p>

---

## The problem

Crypto prices mean nothing until you're standing in front of something you want. "SOL is $160" doesn't tell you
whether you can afford the ₦450,000 headphones on the shelf in Ikeja, or whether waiting a week would have made them
cheaper in your tokens. And if you can afford them, paying a shop in crypto still means swaps, addresses and fees.

## What Worth It does

Worth It opens on the camera. What you point it at decides what happens.

| You point at | Worth It shows | Then you can |
|---|---|---|
| **A price tag** (₦450,000, $299, £80) | What it costs in SOL, USDC, SKR and every safe token you hold, whether your wallet covers it, and what the same price cost you 30 days ago | **Pay** the shop's Solana Pay QR with any token, or **Save for it** |
| **A receipt** | Each line as an item | **Split**: friends scan your code, claim what they had and pay in any token; you get USDC |
| **A shop's Solana Pay QR** | The amount and shop | Pay in one wallet approval; the shop receives USDC |

Goals keep watching: the moment your wallet covers something you saved for, you get a push, with one tap to pay.

**Nigeria first** (naira prices, Lagos shops), but any local currency works: NGN, USD, GBP, EUR, KES, GHS, ZAR.

**Why only on a phone:** the camera reads the tag in the shop, the wallet is in your pocket, and the alert reaches you
when the price is right.

## Demo

<!-- Add the public demo video link here before submitting -->
Demo video: _coming soon_

## Try it in 2 minutes

1. Install the APK from [Releases](https://github.com/soke-dev/worth-it/releases/latest) on an Android phone (or a
   Seeker).
2. Have a Solana wallet app installed: **Seeker Wallet**, Phantom or Solflare.
3. Open Worth It and tap **Connect wallet**. Your wallet asks once to connect and sign in; nothing moves.
4. Point the camera at any price tag, or tap the keypad to type one, like `450000`.
5. Pick a token to see the cost, the coverage and the 30-day line. Tap **Save for it** or **Pay**.

Worth It runs on **Solana mainnet** and pays the network fee for every transaction, so connecting and signing in costs
nothing.

## CoinGecko at the core

Every number in Worth It comes from CoinGecko, through our backend, which holds the key. The APK contains no API key.

| CoinGecko endpoint | What it powers |
|---|---|
| `/simple/price` with local `vs_currencies` | Token prices in naira and other local currencies, and the dollar rate |
| `/onchain/simple/networks/solana/token_price/{addresses}` | Prices for any Solana token in the wallet, by mint address |
| `/coins/{id}/market_chart` | "Last month this cost you X", in local currency |
| `/onchain/networks/solana/pools/{pool}/ohlcv/day` | 30-day history for tokens without a CoinGecko coin id |
| `/onchain/networks/solana/tokens/{addr}` and `/pools` | Best pool liquidity: a token is offered only if it can really be swapped |
| `/onchain/networks/solana/tokens/{addr}/info` | Top-10 holder share and mint/freeze authority: risky tokens are hidden |
| `/search`, `/coins/{id}` | Finding the SKR mint |
| `/simple/supported_vs_currencies` | Checking local currencies |

Every screen that shows a price says **Prices by CoinGecko** and links to it. Responses are cached per endpoint, and
the admin console tracks calls, errors, latency, cache hit rate and monthly usage.

## Solana and Seeker

- **Mobile Wallet Adapter, Seeker first.** Connect and Sign In With Solana happen in one wallet prompt, with a
  server-issued single-use nonce verified on the backend. Every payment is signed in the user's wallet: Seeker
  Wallet, Phantom, Solflare or any MWA wallet.
- **We pay the fees.** The backend builds each transaction with its own fee wallet as fee payer, and pays the rent for
  any new token account. The user's wallet signs; the server checks the signed transaction is byte-for-byte the one it
  built, then adds its signature and sends it. Daily limits per wallet and overall cap the spend.
- **Pay with any token, the shop gets USDC.** Jupiter ExactOut swaps the user's token into the exact USDC amount, then
  an SPL `transferChecked` pays the shop, carrying the **Solana Pay** reference keys so the shop's checkout sees it.
- **Seeker Genesis Token perk.** Holders pay no Worth It fee, checked on chain at sign-in
  (`@solana-mobile/skr-genesis-token`).
- **SKR.** Shown first and accepted for payment, priced through CoinGecko.
- **No custom program.** Everything uses existing programs, so there is nothing to audit or upgrade.
- **Built for the dApp Store:** made from the Solana Mobile Expo template, shipped as a signed APK with package
  `com.worthit.app`; the listing is next.

## How it fits together

```
 Android app (Expo, React Native)          Backend (Railway)                     Outside
 ─────────────────────────────────         ─────────────────────────             ───────────────
 Camera + on-device text recognition  ──▶  /quote  ── CoinGecko proxy + cache ─▶  CoinGecko API
 Mobile Wallet Adapter (sign in, sign) ◀─▶  /pay/build  ── Jupiter quote ──────▶  Jupiter
                                           /pay/submit ── co-sign, send ──────▶  Solana mainnet (Helius RPC)
 Goals, Split, Wallet                 ──▶  Postgres: users, goals, bills, payments
 Push alerts                          ◀──  Goal worker ── Expo push
                                           /admin: console for tokens, payments, users, alerts
```

| Folder | What's inside |
|---|---|
| `apps/mobile` | Expo app from the Solana Mobile `expo-kit-wallet` template: Solana Kit, Wallet UI, ML Kit text recognition |
| `apps/api` | Hono on Node 24, Postgres, CoinGecko client, Jupiter, fee sponsoring, sign-in, goal alerts |
| `apps/admin` | Admin console (React + Vite), served by the API at `/admin` |

## Run it yourself

**Backend.** One Railway service plus Railway Postgres. The root `package.json` builds the API and admin console.
Variables are listed in [`apps/api/.env.example`](apps/api/.env.example): `DATABASE_URL`, `COINGECKO_API_KEY`,
`COINGECKO_PLAN` (`demo` or `pro`), `HELIUS_RPC_URL`, `SPONSOR_SECRET_KEY` (fee wallet, funded with a little SOL),
`JWT_SECRET`, `ADMIN_PASSWORD`, and optionally `FEE_WALLET` and `FEE_BPS`.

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

## Security

- No API keys, RPC keys or private keys in the app or this repository. They live only in the server's environment.
- The fee wallet only signs transactions the server built itself, compared byte for byte after the user signs.
- Users are wallets: no names or emails are stored.

## Status

Working: wallet connect and sign-in, price scanning, cost in your tokens with 30-day history, Solana Pay payments with
any token, saving for goals, goal alerts (server side), receipt splitting by QR, Seeker Genesis Token perk, SKR,
admin console.

Next: Android home-screen widget for goals, NFC tap to join a split, dApp Store listing.

## Team

<!-- Add team X handles before submitting -->
Built by Soke ([@soke-dev](https://github.com/soke-dev)).
