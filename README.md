# Datazo (`datazo.io`)

Single-page B2B lead list and data enrichment website built for **Cloudflare Workers + Static Assets + Cloudflare Email Service** with zero build dependencies.

## Project Structure

```text
public/
  index.html    # 7-section marketing site (sticky nav, hero, sample data, steps, pricing, form, footer)
  styles.css    # Crisp light-mode design system (Inter + JetBrains Mono)
  app.js        # Interactive table filters/inspector, CSV copy/download, plan pre-selection, form submission
  favicon.svg   # Geometric Datazo mark
src/
  index.js      # Cloudflare Worker handling POST /api/lead-request via env.EMAIL.send() + static ASSETS
wrangler.jsonc  # Worker configuration, static assets routing, observability, and send_email binding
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

## Cloudflare Domain & Email Setup

1. **Add `datazo.io` to Cloudflare** (DNS zone active in your account).
2. **Set up Email Routing for `hello@datazo.io`** so replies and direct inquiries forward to your real inbox:
   ```bash
   npx wrangler email routing enable datazo.io
   npx wrangler email routing addresses create your-real-inbox@example.com
   ```
   Then map `hello@datazo.io` to that verified destination in **Cloudflare Dashboard → Email → Email Routing → Routing rules**.
3. **Enable Cloudflare Email Sending on `datazo.io`** so the Worker can send form submissions from `leads@datazo.io` to `hello@datazo.io`:
   ```bash
   npx wrangler email sending enable datazo.io
   ```
   *(You can also enable it under **Cloudflare Dashboard → Email → Email Sending**.)*
4. **Attach your custom domain** by uncommenting the `routes` block in `wrangler.jsonc` (or adding `datazo.io` and `www.datazo.io` under **Workers & Pages → datazo → Settings → Domains & Routes**).
5. **Deploy**:
   ```bash
   cf deploy
   # or
   npx wrangler deploy
   ```

## Environment Variables & Optional Upgrades

Configured in `wrangler.jsonc` under `vars`:

- `LEAD_TO_EMAIL` (`hello@datazo.io`) — destination inbox for new lead requests.
- `LEAD_FROM_EMAIL` (`leads@datazo.io`) — verified sender address on your Cloudflare Email Sending domain.
- `LEAD_FROM_NAME` (`Datazo Lead Intake`) — display name for lead alert emails.
- `SEND_CONFIRMATION_TO_LEAD` (`"false"`) — set to `"true"` to also send an automated confirmation email to the prospect.

### Optional: Cloudflare Turnstile Bot Protection

The Worker already verifies `TURNSTILE_SECRET_KEY` when configured:

```bash
npx wrangler secret put TURNSTILE_SECRET_KEY
```

Then add the Turnstile widget script + `turnstileToken` field in `public/index.html` and `public/app.js`.
