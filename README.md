# Datazo (`datazo.io`)

Single-page B2B lead list and data enrichment website deployed on **Cloudflare Workers + Static Assets + Cloudflare Email Service**, auto-deploying on every push to `main`.

- **Live URLs:** https://datazo.io · https://www.datazo.io
- **Repository:** https://github.com/uguazelli/datazo

## Project Structure

```text
public/
  index.html    # 7-section marketing site (sticky nav, hero, sample data, steps, pricing, form, footer)
  styles.css    # Crisp light-mode design system (Inter + JetBrains Mono, fully tokenized)
  app.js        # Interactive filters/inspector, CSV export, plan sync, signal chips, draft persistence, form submit
  favicon.svg   # Geometric Datazo mark
  og-image.png  # 1200×630 Open Graph / social preview card
src/
  index.js      # Cloudflare Worker handling POST /api/lead-request via env.EMAIL.send() + static ASSETS
wrangler.jsonc  # Worker configuration, custom domain routes, assets, observability, and send_email binding
```

## Local Preview

Static preview (UI only; form falls back to local preview confirmation on `localhost` when no Worker is running):

```bash
python3 -m http.server 4173 --directory public
```

Full Worker + Static Assets preview:

```bash
cf dev
# or
npx wrangler dev
```

## Live Cloudflare Setup (Active)

- **Custom Domains:** `datazo.io` and `www.datazo.io` bound via `wrangler.jsonc` `routes`.
- **Auto-Deploy:** GitHub (`uguazelli/datazo`, branch `main`) is connected to Cloudflare Workers Builds (`npx wrangler deploy`).
- **Email Routing (Inbound):** `hello@datazo.io` and catch-all `*@datazo.io` forward to `guazelli.ugo@gmail.com`.
- **Email Sending (Outbound Form Intake):** Enabled on `datazo.io` (`cf-bounce.datazo.io` MX/SPF/DKIM). Form submissions deliver from `leads@datazo.io` to `guazelli.ugo@gmail.com` with `Reply-To` set to the prospect's work email.
- **Gmail Reply Setup:** Apex SPF includes `_spf.google.com` and `_dmarc.datazo.io` uses `p=none` so replies from `hello@datazo.io` via Gmail SMTP work on Cloudflare's free plan.

## Environment Variables (`wrangler.jsonc`)

- `LEAD_TO_EMAIL` (`guazelli.ugo@gmail.com`) — destination inbox for new lead requests.
- `LEAD_FROM_EMAIL` (`leads@datazo.io`) — verified sender address on your Cloudflare Email Sending domain.
- `LEAD_FROM_NAME` (`Datazo Lead Intake`) — display name for lead alert emails.
- `SEND_CONFIRMATION_TO_LEAD` (`"false"`) — set to `"true"` to also send an automated confirmation email to the prospect (requires Workers Paid plan for non-verified recipients).

### Optional: Cloudflare Turnstile Bot Protection

The Worker already verifies `TURNSTILE_SECRET_KEY` when configured:

```bash
npx wrangler secret put TURNSTILE_SECRET_KEY
```

Then add the Turnstile widget script + `turnstileToken` field in `public/index.html` and `public/app.js`.
