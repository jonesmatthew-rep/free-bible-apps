# Forms backend

A small Cloudflare Worker behind wordandlamp.app's Contact and "Have an app idea?" forms. Each submission is
saved to a database, then emailed to Matt. Both are on Cloudflare's free plan.

- Forms post to `https://forms.davarhebrew.app/submit`
- The list of everything received: `https://forms.davarhebrew.app/admin`
- Status check: `https://forms.davarhebrew.app/health`

## One-time setup

1. **Deploy**: Cloudflare dashboard → Workers & Pages → Create → Import a repository → pick this
   repository, set the root directory to `worker`, and deploy. Every push to GitHub then redeploys it.
   The first deploy creates the database by itself.
2. **Turn on email**: in the dashboard, open **davarhebrew.app** → Email → set up sending
   (Email Service / Email Routing) and add the DNS records it offers. Then add your own inbox as a
   **destination address** and click the link in the confirmation email.
3. **Add the secrets**: open the `free-bible-apps-forms` Worker → Settings → Variables and Secrets → Add,
   type **Secret**:
   - `MAIL_TO` — the inbox that should receive submissions (the address confirmed in step 2)
   - `ADMIN_KEY` — a long password you make up; it opens the `/admin` list
4. **Check**: `/health` should show `database`, `emailBinding`, `mailToSet`, and `adminKeySet` all `true`.
   Then send a test from the site's Contact page.

## How it behaves

- A submission is saved first and emailed second. If email ever fails, nothing is lost: it's in
  `/admin`, marked "not emailed."
- Replying to a notification email replies to the person who wrote.
- `/admin` lists submissions newest first, filters questions from app ideas, marks items done, deletes,
  and downloads everything as a spreadsheet (CSV).

## Spam protection

- Only the site's own pages may post (`ALLOWED_ORIGINS` in `src/index.js`).
- A hidden field and a minimum time on the page catch most scripts; they get a normal-looking reply.
- At most 5 submissions per minute from one visitor.
- **If spam still gets through**, turn on Cloudflare Turnstile (free): create a widget in the dashboard
  (Turnstile → Add widget), add its secret key to the Worker as a Secret named `TURNSTILE_SECRET`, and put
  its site key in `TURNSTILE_SITE_KEY` at the top of `assets/site.js`.

## Testing on your computer

In `worker/`: create `.dev.vars` with `MAIL_TO` and `ADMIN_KEY`, run `npx wrangler dev`, and serve the
site with `python3 -m http.server 8080` from the repo root. Local emails are only logged, not sent.
