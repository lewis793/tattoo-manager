# Mica Grice Tattoos

Mica's website and booking system in one. Clients see her portfolio, reviews, prices and policies, and join her waiting list or send an enquiry. She manages everything from a private studio area.

## What's in it

**Website** (public)
| Page | What's on it |
|---|---|
| `/` Home | Hero with her work, waiting list banner, recent work, Bottomless sessions, reviews, about, how booking works, flash and prints, studio location |
| `/#/work` | Full portfolio, filter by style, swipeable lightbox |
| `/#/about` | Her story, in her own words |
| `/#/info` | Prices (custom, Bottomless, flash, prints), policies, aftercare, FAQ |
| `/#/try-on` | **Try it on**: pick one of her flash designs or upload your own, open the camera and drag / pinch / turn it onto your body live, then **Hold in place** so it sticks to the skin as you move. Freeze a frame, save the picture, or add it straight to the enquiry form. |
| `/#/book` | Her Google Form questions as a 4-step form: you → your tattoo → timing → check & send. Saves a draft as you go. |
| `/#/c/<token>` | Each client's private page: status, quote, Monzo deposit button, appointments, messages, photo upload, aftercare |

**Studio** (`/#/admin`, her login)
- **Enquiries board**: Waiting list (oldest first, numbered) → New → Messaged → Awaiting deposit → Booked → In progress → Completed. A 2-week strip shows each appointment at its real length.
- **Enquiry page**: every form answer, photos, quote (sessions × hours, price, deposit), "Deposit received", sessions with Google Calendar links, messages, private notes, "Copy DM with link" for Instagram.
- **Portfolio**: upload photos, caption, style, star for the home page, reorder, remove.
- **Flash**: upload flash designs for the try-on page (black linework on white or transparent; white paper is removed automatically). Until she adds some, the try-on shows six simple sample shapes from `public/flash/`.
- **Settings**: books **Open / Waiting list / Closed**, waiting list message, Monzo link, default deposit, policy and aftercare wording.

Text that rarely changes (her About, reviews, prices, policies, FAQ) lives in `src/content/site.ts`. Edit it there.

## Run it locally (demo mode)

```bash
npm install
npm run dev
```

With no Supabase keys it runs in **demo mode**: sample enquiries, everything saved in your browser, studio password `demo`.

## Go live

### 1. Supabase (database, photos, login)
Use a **personal** account (not a work one). Mica never needs the Supabase dashboard.
1. Create a free project at supabase.com (region: London).
2. SQL Editor → paste all of `supabase/schema.sql` → Run.
3. Authentication → Users → **Add user** with Mica's email and a password. That's her studio login.
4. Authentication → Sign In / Providers → turn **off** "Allow new users to sign up". (Important: otherwise anyone could register and read enquiries.)
5. Project Settings → API: copy the **Project URL** and the **anon public** key.

### 2. GitHub Pages
1. Settings → Secrets and variables → Actions → add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. (The anon key is meant to be public. The rules in `schema.sql` protect the data.)
2. Settings → Pages → Source: **GitHub Actions**.
3. Push to `main`. The site goes live at `https://<user>.github.io/tattoo-manager/`. A custom domain (e.g. micagrice.co.uk) can be added in Pages settings.

Put the site link in her Instagram bio and Linktree in place of the Google Form.

## Known limits / next steps
- **Hold in place.** After placing a design the client taps **Hold in place** and it sticks to that patch of skin as they move: any body part. It follows tiny details around the design (pores, hairs, freckles, the edge of the limb, other tattoos) with optical flow (`src/lib/skinTracker.ts`), and those points bend the design like a rubber sheet (`src/lib/meshWarp.ts`, drawn with WebGL in `src/lib/meshGL.ts`), so as a hand or limb turns, the ink squashes with the skin and fades where it turns away.
- **Clipped to skin.** While holding, ink only shows on skin: Google's MediaPipe selfie-multiclass model (free, Apache 2.0, runs on the phone) finds the skin (`src/lib/skinSegmenter.ts`), so a design hanging off the arm or rolling round the side disappears there instead of floating over the table. Existing tattoos inside the skin count as skin. It's a one-off ~31 MB download (engine + model, cached after) that starts when the camera opens; until it's ready the design still follows, just unclipped. If the model can't see skin where the design is, clipping is skipped rather than hiding the design.
- Limits: very plain evenly-lit skin gives it little to grip; very fast moves blur the frame (it says "Lost it" and they tap again); it's 2D tracking, not a 3D body model, so it's convincing for turns of a limb rather than full rotations.
- **Already set up Supabase before the try-on was added?** Run `supabase/schema.sql` again (it's safe to re-run) to create the `flash` table.
- **No email notifications yet.** Next step: a Supabase Edge Function + Resend to email Mica on new enquiries and clients when she replies.
- **Monzo can't confirm payments automatically**, so she taps "Deposit received".
- **Portfolio photos** were taken from her Instagram at 1080px. Her originals will look sharper; upload them from Studio → Portfolio.
- **Her photo**: the About page uses her work. Add a portrait if she'd like one.
- Anyone can upload to the private enquiry-photo bucket (the public form needs it). Files are private and capped at 10 MB images. Add a captcha if spam ever shows up.
