# forwardkeyhomes.com on Cloudflare

An Astro copy of the Lovable-built forwardkeyhomes.com, served by a Cloudflare
Worker with static assets. Pages, wording, styles and images are taken from the
live Lovable site and render the same at desktop and phone widths.

## What changed from the Lovable version

| Lovable | Here |
| --- | --- |
| Request form saved to Lovable Cloud | `/api/request` emails each request to the owner through Resend |
| Options guide used Lovable AI | `/api/guide` uses Cloudflare Workers AI (Llama 3.3 70B) |
| `/admin` page and footer link | Removed: there is no database to browse; requests arrive by email |
| Lovable analytics script | Removed |
| Logo and share image hosted by Lovable | Served from this site (`public/`) |

Wording that named Lovable was changed in three places (form privacy notice,
options guide notice and consent box). Everything else is word for word.

## Files

- `src/pages/*.astro`: one file per page, markup carried over from the live site
- `src/components/Header.astro`, `Footer.astro`, `src/layouts/Base.astro`: shared shell
- `public/assets/styles.css`: the original compiled stylesheet (Tailwind output)
- `public/scripts/site.js`: mobile menu, FAQ accordion, request form, options guide
- `worker/index.js`: the two API routes; everything else is static
- `wrangler.jsonc`: Worker, assets, Workers AI and rate-limit settings

## Run locally

```
npm install
npm run preview      # builds, then serves the Worker at http://localhost:8787
```

The options guide needs `npx wrangler login` first, because Workers AI always runs
on Cloudflare. The request form needs the email settings below.

## One-time setup

1. **Cloudflare account and login.** `npx wrangler login`
2. **Email for the request form (Resend, free tier).**
   - Create an account at resend.com, add the domain `forwardkeyhomes.com`, and
     add the DNS records Resend lists (they sit on a `send.` subdomain and do not
     touch the existing mailbox MX records).
   - `npx wrangler secret put RESEND_API_KEY`
   - Set `REQUEST_TO` in `wrangler.jsonc` to the inbox that should receive requests.
3. **Deploy.** `npm run deploy`. The site is then live at
   `https://forwardkeyhomes.<account>.workers.dev`.

## Moving the domain (removes Lovable)

1. In the Cloudflare dashboard, **Add a domain** → `forwardkeyhomes.com` (Free plan).
   Cloudflare imports the current DNS records. Before continuing, check that these
   are present, because they keep the domain's email working:
   - `MX  forwardkeyhomes.com  mx1.supremebox.com  (priority 10)`
   - `MX  forwardkeyhomes.com  mx2.supremebox.com  (priority 10)`
   - `TXT _dmarc  "v=DMARC1; p=none;"`
   - any SPF/DKIM or other records shown in the registrar's DNS panel
   Delete the imported `A` records for `forwardkeyhomes.com` and `www` that point
   to `185.158.133.1` (Lovable).
2. At the registrar (the account behind supremedns.com), change the nameservers
   to the two Cloudflare gives you. Wait until Cloudflare shows the domain as Active.
3. Workers & Pages → `forwardkeyhomes` → Settings → Domains & Routes → add Custom
   Domains `forwardkeyhomes.com` and `www.forwardkeyhomes.com`.
4. Rules → Redirect Rules → template **Redirect from WWW to root** (the old site
   sent www to the bare domain with a 301).
5. Once the new site is live on the domain, disconnect the custom domain in
   Lovable and cancel the Lovable plan.
