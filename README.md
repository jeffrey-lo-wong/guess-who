# Who's That? — Cozy Online Guess Who

A two-player online Guess Who web app built for playing over voice chat. Create custom decks by pasting a list of names (with optional photos), share a private room link, flip cards down in 3D, and keep a synced record of clues, scores, and past rounds.

## Features
- **Encrypted Online Relay (WSS):** Works reliably across mobile 4G/5G, home Wi-Fi, and strict routers with no accounts or database needed. Room traffic is end-to-end encrypted in the browser with AES-GCM.
- **Shareable Room Link:** Click **Copy Invite Link** and send it to your partner.
- **Custom Name Decks:** Bulk-paste names (one per line or comma-separated), save multiple decks in `localStorage`, and export/import as JSON.
- **Optional Photo Uploads:** Automatically resized & compressed in your browser so decks load quickly and sync smoothly over WebRTC. Cards without photos get crisp monogram avatars.
- **Voice-Friendly Record Log:** Jot down questions & answers (`YES` / `NO` / `?` / `NOTE`) synced live between both players, plus a persistent **Match History** tab with winners, secret cards, and clue counts.
- **Tactile Board:** 3D flip animation (or dim style), search/filter (`All` / `Left` / `Out`), subtle Web Audio sound effects, and live remaining-card counters (without revealing which cards you flipped).

## Local Development

```bash
npm install
npm run dev
```

## Free Online Deployment

Because it uses peer-to-peer WebRTC, you can deploy the static build anywhere for free:

- **Vercel:** Push to GitHub and import the repo on [vercel.com](https://vercel.com), or run `npx vercel` inside this folder.
- **Netlify:** Run `npm run build` and drag the `dist/` folder onto [app.netlify.com/drop](https://app.netlify.com/drop).
- **Cloudflare Pages:** Connect the repo with build command `npm run build` and output directory `dist`.

> **Tip:** Both players should stay on the game tab while playing. On strict corporate/campus Wi-Fi networks that block peer-to-peer UDP, switching one device to cellular or home Wi-Fi usually connects right away.
