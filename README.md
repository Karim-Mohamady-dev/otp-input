# OTP Input — "Verifi"

An original OTP (one-time passcode) verification experience, written from
scratch in React 19 + TypeScript + Vite + Tailwind CSS v4. All code, copy, and
demo content in this project is original.

## Honest note on the source

This project was inspired by a Code & Chill Facebook reel titled
"OTP Input Animation 4719 Verified" (20k views). Only the reel's title was
visible — Facebook's login wall blocked watching the video itself — so this
is **not a frame-by-frame copy**. It is a faithful interpretation of that
kind of interaction (an animated OTP input ending in a verified state)
rebuilt in a clean modern house style. The reel's "4719" is kept as the
verification reference number (**Reference #4719**) shown on the success
screen, and the demo code is the 6-digit **471902**.

## What it does

- **6-box OTP input** — digits only; typing auto-advances to the next box,
  Backspace clears and moves back, arrow keys navigate, and pasting 6 digits
  fills all boxes at once. When all 6 boxes are filled the code submits
  automatically.
- **Demo code 471902** — shown in a clearly-labeled amber demo hint ("Demo
  code: 471902 — sent via SMS"). No real SMS, WhatsApp or email is ever sent.
- **Countdown + resend** — a 60-second timer; the Resend button is disabled
  while it runs. Resending generates a **new random 6-digit code**, shows it
  in the demo hint, and restarts the timer. Resends are capped at 5 per demo
  session, with a limit note when reached.
- **Wrong code** — the boxes shake, an inline error appears, and a wrong-
  attempt counter increments; the boxes clear and refocus for another try.
- **Correct code** — an animated success screen: a drawing checkmark (CSS
  stroke animation), "Verified ✓", and **Reference #4719**.
- **Phone entry + Change number** — the flow starts with a validated phone
  input (digits only, at least 9 digits); "Change number" returns to it.
- **Where OTP fits** — a 4-step login-flow view (Enter phone → Receive code
  → Verify → You're in); tapping a step highlights it and shows a short
  description.
- **Delivery channel settings** — SMS / WhatsApp / Email toggles that really
  change which channel label the demo hint (and the success screen) mentions.
- **Bilingual EN / عربي** — full language toggle (saved in `localStorage`
  under `otp-input-lang`); switches the whole UI to Arabic with RTL layout.
- **Persistence** — code, phone, channel, attempts and resends persist in
  `localStorage` under `otp-input-state`. A "Reset demo" button restores the
  initial state (code 471902, no phone, SMS channel).

## Demo data

Everything is fictional sample data for a made-up brand ("Verifi"). The
footer labels the page as a demo, and changes are stored only in the
visitor's own browser — nothing is sent anywhere.

## Run it

```bash
npm run build   # tsc + vite build -> dist/
npm run dev     # local dev server
npm run preview # serve the production build
```

## Tech

- React 19, TypeScript (strict), Vite 8
- Tailwind CSS v4 (`@tailwindcss/vite`)
- Phosphor icons (`@phosphor-icons/react`)
- Hand-rolled JSON i18n (`src/i18n.ts`, `locales/en/common.json`,
  `locales/ar/common.json`) — no i18n library
- Pure OTP helpers in `src/data/otp.ts` (code generation, timer formatting,
  paste extraction, verification) — smoke-tested with node
