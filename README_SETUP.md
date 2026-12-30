# MD Arman Islam Shanto — Cyber Security Portfolio

A responsive, custom-coded portfolio starter using HTML, CSS, JavaScript and Firebase.

## Folder structure
Every file sits flat at the top level (no subfolders) — this is on purpose, so that
uploading from a phone browser (which flattens folders) still works correctly.

```
/
├── index.html
├── admin.html
├── 404.html
├── app.js
├── admin.js
├── firebase-config.js
├── styles.css
├── firestore.rules
├── storage.rules
├── wrangler.toml
├── README_SETUP.md
├── logo.png            (X + XNANA, 512×512)
├── logo-icon.png       (X only, 512×512)
├── logo-mark.png       (X only, 96×96 — header/footer)
├── og-image.jpg        (1200×630 social preview)
├── favicon.ico
├── favicon-32.png
└── apple-touch-icon.png
```

## Included
- Hacker Dark Theme with optional light mode (remembered across visits)
- English / বাংলা language toggle covering the whole page (remembered across visits)
- Responsive layout for mobile, tablet and desktop
- XNANA logo in the header, footer, About section, favicon and social preview
- Skills and seven project titles supplied by the owner
- A scrolling marquee strip of skill keywords under the hero
- **My Work** section: button to the Google Drive "Service List" folder, links to its sub-folders, plus any video links you add from the admin dashboard
- **How It Works** 3-step guideline (Watch → Get in touch → Start working together)
- **Request a Service**: visitor picks a service, confirms, and it opens a pre-filled WhatsApp chat to you with a reserved order number (starting at #15)
- **Latest Updates**: a daily-news feed you post to from the admin dashboard
- Contact section with icon-only Facebook / Email / WhatsApp buttons (no name/text shown — tapping an icon opens that app directly)
- Scroll-reveal, hero entrance, floating and hover animations (disabled automatically for users who prefer reduced motion)
- Certificates gallery with real photos you upload from the admin dashboard (falls back to a placeholder until you add the first one)
- Contact form (Firestore)
- Firebase Authentication-based admin sign-in, with a progressive lockout after repeated failed login attempts
- Admin dashboard: publish certificates (with photo upload), work videos (MP4 upload or link), projects, blog articles and daily updates — and delete any of them later
- Admin custom-claim authorization
- Firestore security rules (strict field allow-list, server timestamp and status checks); secure image and MP4 video uploads through the Cloudflare Worker to ImageKit (images up to 5 MB; MP4 videos up to 50 MB). Firebase Storage is not used.
- Basic submission cooldown on the contact and request forms, on top of the honeypot field
- SEO metadata, Open Graph preview, favicon and 404 page
- security.txt, robots.txt and sitemap.xml for search engines and security researchers
- JSON-LD structured data (Person schema) so search engines understand who the site belongs to
- Preconnected, non-blocking font loading

## Important truthfulness notes
- Your selected title is **Cyber Security Enthusiast**. The site does not call you a certified expert.
- Project titles are shown as titles only. Add descriptions, screenshots and GitHub URLs only after confirming they are real and ready to share.
- Certificates are not fabricated; the gallery is a placeholder until genuine certificates are uploaded.
- CV download is disabled until you add your own CV.
- Your experience duration was entered as `3-5-29`, which is ambiguous, so no numeric experience duration is displayed.
- The hero shows the XNANA logo (`assets/logo.png`).

## 1. Firebase setup
1. Create a Firebase project at https://console.firebase.google.com/
2. Add a Web App in Project Settings.
3. Copy the Firebase web config into `firebase-config.js`.
4. Enable **Authentication > Sign-in method > Email/Password**.
5. Create your own admin user in Authentication.
6. Create a Cloud Firestore database.
7. Publish the included `firestore.rules`.
8. No Firebase Storage bucket is required for this site. Certificate, Daily News, and Blog images are uploaded through the Cloudflare Worker to ImageKit; configure the Worker secrets/variables in the “Image upload Worker security and deployment” section below.
9. Set the admin custom claim `admin: true` for your account using the Firebase Admin SDK from a trusted local environment. Never put a service-account private key in this website or ZIP.

### Set the admin custom claim (trusted local machine only)
Create a separate private Node.js folder, install `firebase-admin`, download a service-account key securely from Firebase Console, and run a script like this locally:

```js
const admin = require("firebase-admin");
const serviceAccount = require("./serviceAccountKey.json");

admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });

async function main() {
  const uid = "PASTE_YOUR_FIREBASE_AUTH_USER_UID";
  await admin.auth().setCustomUserClaims(uid, { admin: true });
  console.log("Admin claim assigned.");
}
main().catch(console.error);
```

Keep `serviceAccountKey.json` private and outside the public website folder. Do not upload it to GitHub or share it.

### Request-a-Service / WhatsApp orders (optional but recommended)
The **Request a Service** section lets a visitor pick a service, enter their name and contact, and confirm — this opens a pre-filled WhatsApp chat to **+8801720041639** and (if Firestore is set up) reserves an order number starting at **#15**.

- Works without any extra setup: even if you skip this, the WhatsApp message still opens — it just won't have a reserved order number (it will say "(unsaved)" instead of "#15").
- To get real, increasing order numbers:
  1. In Cloud Firestore, create a document at path `meta/orderCounter` with one field: `next` (type: number) = `15`.
  2. Make sure the `firestore.rules` from this ZIP are published (they already include the rules for `orders` and `meta/orderCounter`).
  3. Every confirmed request is also saved to the `orders` collection (serial, service, name, contact, status) — the website writes the order and increments `meta/orderCounter` together in one Firestore transaction.
  4. The published `firestore.rules` require the matching order document and counter increment to appear in the same atomic transaction. This prevents a visitor from increasing the serial counter without creating an order.
  5. The first public order uses serial `#15`; the counter document stores the next available serial. If the counter document is absent, the first successful order creates it automatically.
- **Important about WhatsApp:** a free "click-to-chat" link (`wa.me`) can only *open* WhatsApp with the message already typed — the visitor still has to tap **Send** themselves. There is no free way to make it send automatically; that needs the paid WhatsApp Business API with a verified business account.
- To change the WhatsApp number, edit the `WHATSAPP_NUMBER` constant near the top of the "Request-a-service form" section in `app.js`.
- To add, remove or edit the listed services, edit the `.service-option` blocks inside the `id="request"` section of `index.html`.

## Firebase App Check setup (reCAPTCHA Enterprise)

App Check helps Firebase distinguish requests from your registered website from many unauthorized scripts. It is an additional layer, not a guarantee against all abuse.

The website code is already configured to use the public **reCAPTCHA Enterprise site key** stored in `firebase-config.js`. The matching secret key must remain in Google/Firebase configuration and must never be committed to GitHub.

1. Open [Firebase App Check](https://console.firebase.google.com/project/xnana-cyber-security/appcheck).
2. Confirm the **XNANA Portfolio Website** Web App is registered with **reCAPTCHA Enterprise** and that its site key matches the public key in `firebase-config.js`.
3. In the Google Cloud reCAPTCHA Enterprise key settings, confirm `xnanaofficial-afk.github.io` is an allowed domain.
4. Open the Cloud Firestore App Check metrics and confirm legitimate traffic is being verified.
5. Visit the public website and Admin Panel, then check the metrics again. Confirm the requests are verified and there are no unexpected outdated-client, unknown-origin, or invalid requests.
6. After verification, enable Cloud Firestore enforcement. **Current project status (30 Dec 2026): Cloud Firestore enforcement is already ON**, with 422/422 verified requests (100%) and 0 unverified requests in the owner's submitted metrics screenshot.
7. If setting up a different app or troubleshooting a new client, use Monitoring first and do not enforce until legitimate traffic is verified. Do not enforce Authentication or other Firebase products unless they are separately reviewed and tested.

App Check initialization is already present in both `app.js` and `admin.js`, before their Firestore service is initialized. The site key is public by design; never share or commit a reCAPTCHA secret key.

## 2. Run locally
Because the site uses JavaScript modules and root-relative paths (`/styles.css`, `/assets/...`), run it through a local web server from the project folder rather than opening `index.html` directly:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## 3. Deploy for free with GitHub Pages

1. Create a GitHub account if you don't have one.
2. Create a new repository named **exactly** `xnanaofficial-afk.github.io` (replace `xnanaofficial-afk` with your real GitHub username). This exact name makes GitHub serve the site at your domain's root, so every `/assets/...`, `/styles.css` and `/js/...` path in this project works without any change.
3. Upload every file in this folder to that repository (including the hidden `.nojekyll` and `.well-known` folder — GitHub shows hidden files once uploaded, your file manager might not show them locally, enable "show hidden files" if you don't see them).
4. In the repository, go to **Settings → Pages**. Under "Build and deployment", Source should be "Deploy from a branch", Branch `main` / `/ (root)`. Save.
5. Wait 1–2 minutes, then your site is live at `https://xnanaofficial-afk.github.io/`.
6. **Set your real site address:** in `index.html`, `robots.txt`, `sitemap.xml` and `.well-known/security.txt` (and its root copy `security.txt`), replace every `xnanaofficial-afk` with your actual GitHub username.
7. Push the change (or re-upload the edited files) and wait a minute for GitHub Pages to update.
8. Check the link preview with the Facebook Sharing Debugger (https://developers.facebook.com/tools/debug/) and click **Scrape Again** after any change.

Re-uploading files later (to add certificates, fix a typo, etc.) automatically redeploys the live site within a minute or two — no extra step needed.

### Alternative: Cloudflare Pages
If you'd rather use Cloudflare Pages instead of GitHub Pages:
1. Create a Cloudflare account and connect this GitHub repository under Cloudflare Pages.
2. Framework preset: **None**. Build command: leave blank. Build output directory: `/`.
3. Deploy — Cloudflare gives you a `*.pages.dev` address.
4. Same as step 6 above, but replace `xnanaofficial-afk.github.io` with your `*.pages.dev` address everywhere instead.

## 4. Add your real content
- To change the hero image, replace `assets/logo.png` (square image).
- Add accurate project descriptions, screenshots and repository links.
- Add genuine certificate details and images later.
- Add your CV file only when ready, then enable the download link.
- When adding new text to the page, give it both `data-en` and `data-bn` attributes so the language toggle translates it.
- Review all details before making the site public.

## 5. Security limitations before public launch
This is a starter project, not a completed security audit.

**DDoS protection:** GitHub Pages already sits behind GitHub's own CDN (Fastly), which absorbs ordinary traffic spikes and basic DDoS attempts automatically — nothing to configure. Putting Cloudflare in front for extra protection (WAF, custom rate limiting) only works if you buy your own domain name and point its DNS through Cloudflare; it cannot be added in front of a `*.github.io` address you don't own, since Cloudflare needs to control the domain's DNS.

**Brute-force protection:** Firebase Authentication already rate-limits sign-in attempts on its own servers regardless of this website's code. On top of that, the admin login page here adds a visible client-side lockout: after 3 failed attempts it waits 30 seconds, after 5 it waits 2 minutes, after 8 it waits 10 minutes (resets on a successful login). This is a deterrent, not a hard guarantee — a determined attacker bypassing the browser entirely isn't stopped by it, so a strong unique admin password still matters most.

**Form abuse:** The contact form and the Request-a-Service form both have a honeypot field plus a 15-second cooldown between submissions from the same browser tab. This stops casual spam-clicking but is not server-side rate limiting.

Before collecting real visitor data at scale, also consider:
- Firebase App Check, enforced for Firestore and Storage where supported.
- A tested backup/export schedule (availability and pricing depend on your Firebase/Google Cloud plan).
- A proper analytics provider and consent/privacy notice if required.
- Testing Firestore/Storage rules with the Firebase Emulator Suite.
- Enabling MFA on the Google account that protects Firebase.
- A real server-side endpoint (e.g. a Cloudflare Worker) in front of the contact/request forms for stronger rate limiting than a static site alone can do.

## How to log in to the admin panel
1. Open `https://xnanaofficial-afk.github.io/admin.html` (it is not linked from the public menu on purpose).
2. Sign in with the email + password of the Firebase Authentication user you created in step 1 above.
3. It only works once: Firebase is configured in `firebase-config.js`, **and** that account has the `admin: true` custom claim set (see "Set the admin custom claim" below). Without both, sign-in will either fail or say "not authorized as an administrator."
4. Once signed in, use **Content Manager** to publish a certificate photo, a work video link, a project, a blog article or a daily update — pick the type first, the form fields change to match. Use **Manage Existing Content** below it to delete anything you published.

**About "Photo" and "Video" uploads:** certificate, Daily News, and Blog images are uploaded through the Cloudflare Worker to ImageKit (JPG, PNG, or WebP, up to 5 MB). The Worker keeps the ImageKit private key server-side and verifies the signed Firebase Admin ID token. Firebase Storage is not used, so you do not need to create a Firebase Storage bucket or publish `storage.rules` for these uploads. Videos are **not** uploaded as files — you paste a link (YouTube, Vimeo, Google Drive, or another HTTPS video URL) instead; this avoids video-storage and bandwidth costs.

## Image upload Worker security and deployment

The Admin media uploader uses the Cloudflare Worker source at `cloudflare/imagekit-upload-worker.js`.

The Worker expects these Cloudflare Worker variables/secrets:
- `IMAGEKIT_PRIVATE_KEY` — Secret containing the ImageKit private API key.
- `FIREBASE_PROJECT_ID` — Text variable set to `xnana-cyber-security`.
- `ALLOWED_ORIGIN` — Text variable set to `https://xnanaofficial-afk.github.io`.

To apply future Worker source updates, open Cloudflare Dashboard → Workers & Pages → `xnana-imagekit-upload` → Edit code. Replace the Worker code with the current repository file above and Deploy. Do not paste the ImageKit private key into the code editor or GitHub; keep it in the Worker Secret named `IMAGEKIT_PRIVATE_KEY`.

The Worker verifies the signed Firebase Admin ID token, checks the allowed website origin, accepts JPG/PNG/WebP images up to 5 MB and MP4 videos up to 50 MB, and validates file signatures before sending media to ImageKit. Video files are stored in `/xnana/videos`; images are stored in `/xnana/certificates`. A source change in GitHub does not automatically deploy to the Cloudflare Worker unless a deployment pipeline has separately been configured.

## 6. Current contact details
- Email: xnanaofficial@gmail.com
- Facebook: https://www.facebook.com/ARMANISLAMSHANTO2

GitHub, LinkedIn and Telegram links have not been supplied and are intentionally omitted.

## Google Drive folder
The My Work links point to the Drive folder "Service List". Keep its sharing set to **Anyone with the link can view**, otherwise clients will be asked for access. To change a link, edit the `#work` section in `index.html`.
