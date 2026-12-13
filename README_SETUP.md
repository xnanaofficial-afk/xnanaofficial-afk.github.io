# MD Arman Islam Shanto — Cyber Security Portfolio

A responsive, custom-coded portfolio starter using HTML, CSS, JavaScript and Firebase.

## Folder structure
Keep the files exactly in this layout — the HTML pages load scripts from `js/` and images from `assets/`.

```
/
├── index.html
├── admin.html
├── 404.html
├── styles.css
├── firestore.rules
├── wrangler.toml
├── README_SETUP.md
├── js/
│   ├── app.js
│   ├── admin.js
│   └── firebase-config.js
└── assets/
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
- English / বাংলা language toggle covering the whole page, including skills, projects and the contact form (remembered across visits)
- Responsive layout for mobile, tablet and desktop
- XNANA logo in the header, footer, About section, favicon and social preview
- Skills and seven project titles supplied by the owner
- **My Work** section: one-click button to the Google Drive "Service List" folder, plus links to its 4 sub-folders
- **How It Works** 3-step guideline (Watch → Get in touch → Start working together)
- Scroll-reveal, hero entrance, floating and hover animations (disabled automatically for users who prefer reduced motion)
- Certificate and blog placeholders
- Contact form (Firestore)
- Firebase Authentication-based admin sign-in
- Firestore content publishing starter
- Admin custom-claim authorization
- Firestore security rules (strict field allow-list, server timestamp and status checks)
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
3. Copy the Firebase web config into `js/firebase-config.js`.
4. Enable **Authentication > Sign-in method > Email/Password**.
5. Create your own admin user in Authentication.
6. Create a Cloud Firestore database.
7. Publish the included `firestore.rules`.
8. Set the admin custom claim `admin: true` for your account using the Firebase Admin SDK from a trusted local environment. Never put a service-account private key in this website or ZIP.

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
This is a starter project, not a completed security audit. Before collecting real visitor data:
- Add Firebase App Check and enforce it for Firestore where supported.
- Add robust server-side spam/rate limiting for the public contact form. The included honeypot is only a basic deterrent.
- Set up a tested backup/export schedule. Firestore backup/export availability and pricing depend on the Firebase/Google Cloud plan.
- Add a proper analytics provider and consent/privacy notice if required.
- Test Firestore rules using the Firebase Emulator Suite.
- Use a strong unique admin password and enable MFA on the Google account protecting Firebase.
- Consider hosting the contact form through a Cloudflare Worker or another server-side endpoint with rate limiting.

## 6. Current contact details
- Email: xnanaofficial@gmail.com
- Facebook: https://www.facebook.com/ARMANISLAMSHANTO2

GitHub, LinkedIn and Telegram links have not been supplied and are intentionally omitted.

## Google Drive folder
The My Work links point to the Drive folder "Service List". Keep its sharing set to **Anyone with the link can view**, otherwise clients will be asked for access. To change a link, edit the `#work` section in `index.html`.
