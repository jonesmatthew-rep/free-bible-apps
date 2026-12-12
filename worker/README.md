# Forms backend

A small Cloudflare Worker behind wordandlamp.app's Contact and "Have an app idea?" forms, and the
"Hear what's next" news sign-up on Davar's course-complete screen (davarhebrew.app/#finish). Each submission is
saved to a database, then emailed to the site owner. Both are on Cloudflare's free plan.

- Forms post to `https://forms.wordandlamp.app/submit`
- The list of everything received: `https://forms.wordandlamp.app/admin`
- Status check: `https://forms.wordandlamp.app/health`

## One-time setup

1. **Deploy**: Cloudflare dashboard → Workers & Pages → Create → Import a repository → pick this
   repository, set the root directory to `worker`, and deploy. Every push to GitHub then redeploys it.
   The first deploy creates the database by itself.
2. **Turn on email** (done 2026-12-09): in the dashboard, Compute → Email Service. Under **Email Routing**,
   wordandlamp.app has its DNS records added and the inbox is a verified **destination address**. Under
   **Email Sending**, wordandlamp.app is onboarded. On the free plan, mail can only go to verified
   destination addresses, which is all this needs.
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
- `/admin` lists submissions newest first, filters questions, app ideas, and news sign-ups, marks items done, deletes,
  and downloads everything as a spreadsheet (CSV).

## Welcome email for news sign-ups

New "Hear what's next" sign-ups can get a welcome email with a free sample lesson (Genesis 1:6). The wording
is in `src/welcome.js`.

- **Free, by hand (the current setup)**: in `/admin?show=news`, tap **Send welcome by hand** on a sign-up. Tap
  **Copy the email**, open a new email to them (Gmail or your mail app), paste, send, then tap **I sent it**.
- `/admin?show=news` also has **Preview the welcome email** and **Send me a test** (goes to `MAIL_TO`). Each
  sign-up shows whether its welcome was sent.
- **Automatic sending**: set `WELCOME_AUTO = "on"` in `wrangler.toml`. Each address is welcomed once.
- **Plan**: Cloudflare's free Workers plan only emails verified addresses, so the test works but welcomes to
  sign-ups come back "not sent: E_RECIPIENT_PLAN_RESTRICTED". Workers Paid ($5/month) includes 3,000 emails a month.
- Every welcome has an unsubscribe link and the one-click unsubscribe header. Unsubscribed sign-ups are marked in
  `/admin` and never get another welcome. Unsubscribe links are signed with `ADMIN_KEY`, so changing that key
  breaks links in emails already sent (the page then asks people to reply instead).
- Replies go to `hello@wordandlamp.app` (`WELCOME_REPLY_TO`); make sure that address reaches an inbox.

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
