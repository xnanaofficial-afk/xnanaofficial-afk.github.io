## Phase A — Public copy, empty states and request validation
- Removed the developer-facing note under Projects & Labs and hid placeholder project cards that had no verified description or project link.
- Removed the unsupported 95% claim and changed the Drive folder label to “Account Recovery Assistance” / “নিজের অ্যাকাউন্ট পুনরুদ্ধারে সহায়তা”; no account-deletion service is advertised.
- Set the How to Order video title to “How to Order” / “অর্ডার করবেন যেভাবে” in both languages, regardless of the stored legacy title.
- Hid the Blog section when it has no published posts and filtered exact test-title entries from Blog and Certificates.
- Hid the Certificates section when there are no published certificate images.
- Added bilingual order-form validation for names and Bangladesh mobile numbers, email addresses, and Facebook links.
- Added a required account-ownership confirmation and the bilingual notice “We never ask for your password or OTP.”
- Existing Firestore collections and document fields remain unchanged.
- Offer details confirmed by owner: 45%, 12 Dec 2026 through 31 Dec 2026. The offer record is stored in Firestore and cannot be edited by a GitHub source change; it must be updated through Admin Content Manager or a connected Firestore action.
- Status: Code committed; owner live testing pending.

# XNANA Website — Project Changelog & Test Checklist

## Website Maintenance Command Center
- Added an Admin-only Maintenance Control panel with ON/OFF actions and a Bangladesh-local reopening date/time.
- Stores the schedule in Firestore at `siteSettings/maintenance`; only administrators can change it, while the public site can read this single setting.
- Added a custom XNANA cyberpunk command-center maintenance screen with animated reactor/orbit graphics, responsive layout, bilingual copy, and a live days/hours/minutes/seconds countdown.
- The public page checks the schedule on load and returns automatically when the configured end time is reached; expired schedules no longer block visitors.
- Important hosting limitation: GitHub Pages is static. This is a full-screen client-side maintenance gate, not server-level access control; direct static asset URLs remain public. A true site-wide lock would require a proxy/custom-domain hosting change.
- Status: Code committed and static source checks pending owner testing. Firestore rules must be published before the Admin controls can save/read the setting.


Last updated: 2026-12-27

This file records website work so the owner can review changes later. “Implemented” means code was committed; it does not mean the live website was independently tested. User-confirmed tests are marked separately.

## Latest work

### Order tutorial — bilingual spoken narration
- Added a voice on/off control using the browser built-in speech synthesis; no paid API or external audio files.
- Narration follows the selected site language (Bengali or English), reads the active step title and explanation, and updates when the visitor changes steps or language.
- Voice stays off until the visitor enables it, respecting browser audio/autoplay restrictions; the control is disabled if speech synthesis is unavailable.
- Voice quality and Bengali voice availability depend on each visitor browser, operating system, and installed voices. This is synthesized speech, not a professionally recorded voice-over.
- Status: Source implementation; owner must test Bengali and English playback on desktop and mobile.


### Public video gallery — thumbnail reliability and Admin preview
- Kept a branded XNANA fallback behind every thumbnail, so broken, private, or unavailable remote thumbnail images no longer leave a blank preview.
- Standardized video preview banners to a 16:9 frame with improved mobile sizing and keyboard focus visibility.
- Admin now validates that video and optional thumbnail URLs use HTTPS before saving.
- Admin Preview now displays the supplied thumbnail image when one is entered.
- Vimeo and arbitrary-host thumbnails still require an owner-supplied HTTPS thumbnail URL; providers do not expose a universally reliable public thumbnail endpoint.
- Status: Code committed and source-verified; real provider playback and visual layout still require browser testing.


### Website — animated order guide and video thumbnail/player upgrade
- Added an auto-playing, pauseable four-step bilingual order walkthrough showing service selection, contact details, WhatsApp confirmation, and the final Send action.
- Added an Admin-only optional thumbnail/banner URL field for Work Videos; edits preserve an existing thumbnail when the field is left blank.
- Video gallery cards now show YouTube and Google Drive thumbnails where available, custom thumbnails when supplied, and a branded fallback for other sources.
- Added in-page playback for direct MP4, WebM, OGG, MOV, and M4V links alongside existing YouTube, Vimeo, and Google Drive embeds.
- Generic websites and unsupported hosts cannot be guaranteed to embed; the original-link action remains available.
- Status: Code committed and static source checks pending owner visual testing. The walkthrough is an animated on-page guide, not a generated MP4 file; no paid video-generation service was used.


### Security — Firebase App Check client integration
- Added optional reCAPTCHA v3 App Check initialization to both the public website and Admin Panel, before Firestore/Auth service use.
- Added a dedicated public site-key setting in `firebase-config.js`; it remains empty until the owner registers the matching reCAPTCHA v3 key.
- Added setup instructions that keep the reCAPTCHA secret key out of GitHub and warn not to enforce App Check before valid traffic is verified.
- This is an integration scaffold only: App Check is not active until the public site key is configured, and Firebase Console registration/monitoring/enforcement still require owner action.
- Status: Code committed and source-verified; App Check remains pending console setup and live testing.


### Admin Content Manager — exact missing translation details
- Each incomplete content item now lists the exact missing fields: English title, Bangla title, English description, and/or Bangla description.
- The detail list follows the same legacy-field fallback and optional-description rules as the existing translation status calculation.
- Added compact responsive-friendly styling; no content is edited and no Firestore writes are made by this display feature.
- Status: Code committed and source-verified; owner should test several English-only, Bangla-only, and partially translated items.


### Admin Dashboard — missing translation quick action
- Added a dashboard button showing the number of content items that still need translation.
- Clicking it jumps to Manage Existing Content, clears previous search/type filters, and shows every item that is not complete in both languages.
- Added a combined “Needs translation” filter and included missing-title counts in the translation summary.
- The quick action reuses the existing loaded content list and does not write to Firestore or change any content.
- Status: Code committed and source-verified; owner should test the dashboard button and edit flow.


### Admin Dashboard — translation overview
- Added dashboard-wide translation totals for published and draft content collections: both languages complete, English only, Bangla only, partial translation, and missing title.
- Reuses the dashboard's existing Firestore collection reads; no extra database requests or data migrations.
- Added responsive summary cards for desktop and mobile.
- Status: Code committed; live dashboard counts and layout still need owner testing.

### Admin — bilingual translation status
- Added a per-item translation status to Manage Existing Content: English + Bangla complete, English only, Bangla only, or partial translation.
- Added a translation-status filter and live counts that follow the current title/description search and content-type filter.
- Expanded Admin Content Manager and Media Library search to include English and Bangla descriptions as well as titles.
- Status: Code committed; live admin-panel behavior still needs owner testing.

### Admin & Public Website — bilingual content management
- Added separate English and Bangla title and description fields to the Admin Content Manager.
- Existing single-language posts remain compatible: their original `title` and `description` values are preserved and used as a fallback until a translation is entered.
- Saves both language variants while retaining the legacy fields used by older site data.
- Public Certificates, Daily News, Blog posts, work-video titles, and Gallery items now select the matching language; switching language updates visible content without reloading.
- Gallery search and Admin content/media search check both English and Bangla titles and descriptions.
- Status: Code committed and source-verified; owner should test new bilingual posts and existing legacy posts on the live website.

### Website — circular real-logo loading animation refinement
- Replaced the plain X text with the repository's actual `logo-mark.png` image, centered and contained inside a circular neon frame without cropping.
- Rebuilt the loader around concentric circular orbits, orbiting light points, a soft center pulse, and a smoother loading beam.
- Used fluid sizing, square aspect-ratio constraints, and a short-screen layout so the composition stays centered and proportionate across phones, tablets, and desktops.
- Moved loader dismissal into a small inline controller that runs independently of the main JavaScript module; it fades away after page load and retains a 12-second safety fallback.
- Preserved Bangla/English loading copy and added reduced-motion behavior.
- Status: Implemented and source-verified; visual review on the owner's devices remains pending.


### Public Website — complete English/Bangla language switching
- Added Bangla and English text pairs for remaining hard-coded hero, skills, project cards, marquee labels, gallery counters, and accessibility labels.
- Updated the browser tab title and search/social description when the visitor switches language.
- Localized dynamically generated video controls, gallery category labels, photo/video numbering, reaction labels and error messages.
- Daily Updates and Blog dates now use Bangla or English date formatting and update immediately when the language changes.
- Kept visitor/admin-submitted titles and descriptions as originally written; the language switch translates the website interface, not personal content entered by the owner.
- The language selector now displays the currently selected language, and missing photo/video titles use localized fallback names.
- Status: Implemented and committed; owner should review every section in both language modes.
- Added an early language bootstrap before the main JavaScript module to prevent the default English copy briefly appearing after refresh when Bangla was previously selected.
- Also localized the browser metadata and improved the request/reaction messages so Bengali mode does not leave English interface words behind.
- Localized the visible year, skill-card indexes, reaction counts, and service-request number digits in Bangla mode.


### Website — animated initial loading screen
- Added a full-screen XNANA-themed loader with rotating orbit rings, a glowing animated X mark, and a moving progress beam.
- Added English and Bangla loading labels that follow the existing language setting.
- The overlay fades away after the page finishes loading, with a 12-second safety limit so it cannot cover the site indefinitely.
- Added responsive sizing and reduced-motion support for visitors who prefer less animation.
- Status: Implemented and committed; the owner should review the visual effect on desktop and mobile.


### Public Gallery — keyboard and screen-reader accessibility
- Added explicit dialog relationships and descriptive accessible names to photo zoom and video Preview buttons.
- Opening a photo or video preview now moves keyboard focus to its Close button; closing the dialog returns focus to the button that opened it.
- Kept native dialog Escape-key behavior and added explicit modal semantics and a live announcement area for video preview fallback messages.
- Strengthened visible keyboard focus indicators and made dialog/action controls easier to target.
- Added high-contrast-mode focus styling and kept reduced-motion preferences respected.
- Status: Implemented and committed; manual keyboard and screen-reader review still needs owner testing.


### Public Gallery — broken media fallbacks
- Added an in-card fallback when a published photo URL fails to load; the failed image control is disabled so it cannot open an empty lightbox.
- Added a visible “open original video” option inside the in-page video preview, so visitors still have a direct route to YouTube, Vimeo, or Google Drive if an embedded preview does not work.
- Added a preview error message for browser-reported iframe errors and kept the original Watch Video link on every video card.
- Localized fallback messages in Bangla and English.
- Note: browsers do not reliably expose playback failures inside cross-origin video embeds, so the original-video link is always available rather than relying only on automatic error detection.
- Status: Implemented and committed; failed-photo and blocked-video behavior still needs owner testing.


### Public Gallery — bilingual loading, empty and error states
- Added a visible loading indicator for Photos and Videos while published media is being fetched.
- Added separate empty messages when there are no published photos or videos, and when a search/filter has no matches.
- Added readable error messages when a gallery cannot load, plus a partial-load warning when some photo collections fail but others still return images.
- Localized gallery status messages and media counts in English and Bangla; switching the site language refreshes the visible gallery state.
- Added a Firebase-unavailable message so the Gallery does not remain stuck on “Loading” when the database is not configured.
- Status: Implemented and committed; live connection/error and bilingual display still need owner review.


### Public Gallery — photo card design refinement
- Restyled photo entries with a clear green accent, subtle depth, balanced spacing, and a more readable image/details layout.
- Added separate category and photo-number labels plus a visible “Select to view full photo” hint.
- Kept images contained within a moderate, consistent frame so portrait and landscape uploads remain visible without oversized cards.
- Improved mobile stacking and kept the preview hint visible on touch devices.
- Preserved chronological order, photo search/category filters, and the existing full-size lightbox.
- Status: Implemented and committed; desktop and mobile appearance still needs owner review.


### Public Gallery — video card design refinement
- Restyled each video entry with a clear accent edge, subtle depth, responsive spacing, and improved title/description hierarchy.
- Separated the video number and source into compact labels (YouTube, Vimeo, Google Drive, or Other).
- Improved Preview and Watch Video button sizing and mobile stacking while preserving search, source filters, chronological order, and playback behavior.
- Added reduced-motion handling for card hover effects.
- Status: Implemented and committed; visual layout still needs owner review on desktop and mobile.

### Public Gallery — video search and source filters
- Added visitor-side search across video titles and descriptions.
- Added source filters for All, YouTube, Vimeo, Google Drive, and Other sources, inferred safely from each HTTPS video URL without changing stored content.
- Video counts update to show matching and total published videos.
- Preserved chronological order, supported in-page Preview, and the original Watch Video link.
- Status: Implemented and committed; live filtering and playback still need owner testing.


### Public Gallery — photo search and category filters
- Added visitor-side search by photo title and description.
- Added category filters for All, Certificates, Daily News, Blog, and Projects.
- Filters update the visible photo list immediately and show matching/total image counts.
- Existing chronological order, full-size photo preview, and separate video gallery remain intact.
- Status: Implemented and committed; live filtering still needs owner testing.

### Public Gallery — video preview player
- Added an in-page Preview button for supported YouTube, Vimeo, and Google Drive video links.
- Video playback opens only after the visitor clicks Preview; the player is unloaded when the dialog closes.
- Kept the original Watch Video external link for every video, including links from unsupported providers.
- Added responsive 16:9 player styling, close button, backdrop close, and native Escape handling.
- Only known HTTPS video hosts are converted to embed URLs; other links are left as ordinary external links.
- Status: Implemented and committed; live playback still needs owner testing.

### Admin Notification System
- Added an unread alert button to the Admin toolbar for incoming Contact Messages and Service Orders.
- Shows the combined unread count and changes its appearance when new items exist.
- Clicking the alert button opens the Inbox with the New / Unread filter selected.
- Admin Inbox refreshes automatically every 60 seconds while an authorized admin session is active; no browser notification permission is requested.
- Kept notifications inside the existing Firebase Admin Inbox; no new collection or paid service is required.
- Status: Implemented and committed; live behavior still needs owner testing.

### Public Gallery — full-size photo preview
- Added a click-to-enlarge preview for each photo in the public Gallery.
- Added a close button and click-outside-to-close behavior.
- Uses the browser's native dialog, so Escape closes the preview and keyboard focus is handled by the browser.
- Kept the normal gallery layout compact; the full image opens only when selected.
- Files: `app.js`, `index.html`, `styles.css`.
- Status: Implemented and committed; live test still pending.

### Earlier Gallery improvements
- Public Gallery has separate Photos and Videos sections.
- Published photos from Certificates, Daily News, Blog, and Projects are listed newest-first in a vertical layout.
- Published videos are listed separately with a Watch Video link.
- Gallery photo display size was reduced to avoid oversized images.
- Older content without a `createdAt` value is included in public queries.
- Status: Implemented; the owner should verify the live Gallery and publishing/unpublishing behavior.

### Admin publishing and content management
- Draft / Preview / Publish / Unpublish controls.
- Content Manager supports title search and content-type filtering.
- Edit, cancel edit, delete, and image preview.
- Single-item unpublish targeting was hardened so document identity cannot be overwritten by stored data fields.
- Legacy content without a published flag is migrated to published; explicit drafts are preserved.
- Media Library aggregates uploaded images and supports preview, search, and content-type filtering.
- Status: Search/filter, Media Library, and content preview were confirmed by the owner. Publishing and unpublishing need a final live check after the latest identity fix.

### Admin dashboard and inbox
- Dashboard overview with content totals, inbox totals, recent activity, refresh, loading and error states.
- Contact Messages and Service Orders inbox with filters, read/new status, delete, and email/WhatsApp reply actions.
- Admin toolbar with profile identity, navigation menu, View Website, and Sign Out.
- Firebase password-reset flow.
- Status: Admin UI was confirmed visible by the owner; individual dashboard/inbox actions may be checked during final review.

### Uploads and media
- Secure ImageKit upload through a Cloudflare Worker.
- Upload support for Certificates, Daily News, and Blog images.
- JPG, PNG, and WebP accepted; maximum upload size 5 MB.
- Worker checks Firebase admin authorization and allowed website origin; private ImageKit key stays in Cloudflare secrets.
- Status: Owner confirmed certificate, Daily News, and Blog upload tests passed.

### Public reactions
- Like, Love, Wow, Sad, and Angry reactions on supported Daily News and Blog posts.
- One reaction per signed-in anonymous Firebase user per post; users can change their reaction.
- Status: Implemented; owner previously postponed testing.

### Earlier website improvements
- Responsive dark cyber-security portfolio with English/Bangla language toggle and light/dark theme.
- Navigation, project/work, service request, updates, certificates, blog, gallery, and contact sections.
- SEO title/description, canonical URL, Open Graph/Twitter metadata, structured Person data, sitemap, and robots.txt.
- Status: Existing site features; continue checking on desktop and mobile.

## Final test checklist

- [ ] Open the public website on desktop and mobile.
- [ ] Open Gallery and click a photo; verify it opens large and closes with ×, outside click, and Escape.
- [ ] Confirm published photos appear in Photos and published videos appear in Videos.
- [ ] In Admin, publish one item and confirm it appears publicly.
- [ ] Unpublish only that same item and confirm other items remain published.
- [ ] Save a draft and confirm it stays hidden from the public site.
- [ ] Test the Admin Content Manager search and type filter.
- [ ] Test Media Library preview and search.
- [ ] Test certificate, Daily News, and Blog image uploads.
- [ ] Test a reaction on a Daily News or Blog post.
- [ ] Create a Daily News item with both English and Bangla title/description, then switch languages on the public site.
- [ ] Repeat the bilingual test for a Blog post and a work video title.
- [ ] Edit an older single-language post, add its second-language translation, and confirm its image and publish status remain unchanged.
- [ ] Test contact form submission and confirm the message appears in Admin Inbox.
- [ ] Check dashboard totals and inbox read/new controls.

## Important safety notes
- Never place Firebase credentials, ImageKit private keys, Cloudflare secrets, or access tokens in this repository.
- Firebase Storage is not used; media uploads go through the Cloudflare Worker to ImageKit.
- Keep the project on free tiers unless the owner explicitly approves a paid service.


## Maintenance Help Center
- Added a bilingual Help Center panel to the public maintenance screen.
- The WhatsApp support link opens a chat with the existing XNANA support number and a prefilled maintenance-help message.
- Added responsive neon-green styling and keyboard-accessible link behavior.
- Status: committed; owner visual and WhatsApp click test pending.


## Maintenance Screen Motion Upgrade
- Added cinematic entrance transitions for the maintenance header, headline, reactor, countdown, Help Center, and footer.
- Added animated scanlines and subtle vertical digital-data flow in the background, plus pulsing system indicators, logo float, countdown glow, and WhatsApp Help Center breathing glow.
- Preserved mobile layout and added a comprehensive reduced-motion override.
- Updated the stylesheet cache-buster.
- Status: source committed and statically verified; visual behavior still requires owner browser testing.


## Maintenance Layout & Help Button Refinement
- Refined the maintenance screen grid to reduce unnecessary vertical overflow and improve content balance.
- Added dedicated tablet, narrow-phone, and short-desktop viewport adjustments for the reactor, headline, countdown, and Help Center.
- Replaced the generic Help Center symbol with a WhatsApp-style vector icon and added a visible keyboard-focus outline.
- Preserved the existing animation and reduced-motion behavior.
- Updated the stylesheet cache-buster.
- Status: source committed; responsive visual testing remains pending.


## Maintenance Countdown Edge-Case Fix
- Made the countdown interval safe when the scheduled reopening time is reached between the initial Firestore check and the first timer tick.
- The countdown now clears an initialized timer safely and avoids creating a new interval when the end time has already passed.
- Status: source committed; browser end-to-end testing still requires Firebase Rules publication and owner testing.


## Maintenance Mode — date/time picker and persistent status verification
- Replaced the single browser-dependent datetime field with separate date, hour, minute, and AM/PM selectors.
- All selected and displayed schedule values are converted explicitly using Bangladesh time (Asia/Dhaka, UTC+06:00), independent of the device timezone.
- Changed the public maintenance gate to remain visible when the Firestore status request fails or times out; it retries automatically instead of briefly exposing the main website.
- Added a clear verification/retry message for temporary service errors and kept the animated maintenance screen active until Firestore confirms maintenance is OFF or the scheduled end time has passed.
- Updated public and Admin asset cache-busters.
- Status: Code committed; live maintenance activation, countdown, date/time selection, and automatic reopening require owner testing.


## Maintenance Screen — centered cinematic redesign
- Reorganized the maintenance composition into a centered, line-by-line layout with the XNANA reactor logo centered beneath the headline.
- Added staggered headline entrance, flowing cyan/violet text gradient, logo glow and float, animated countdown digits, subtle panel glow, and coordinated entrance effects.
- Improved countdown, support panel, and footer alignment across desktop and mobile layouts.
- Added a clear copyright notice: © 2026 XNANA.SEC · ALL RIGHTS RESERVED, with Bangla localization.
- Preserved the reduced-motion accessibility override.
- Updated the public stylesheet cache-buster.
- Status: source committed and static checks pending; owner visual confirmation required.


### Maintenance Admin Control — menu-only panel and dropdown schedule
- Removed the maintenance control panel from the default dashboard view; it is hidden until opened from the Admin three-dot menu.
- Added a dedicated Website Maintenance menu entry.
- Replaced the typed date input with Year, Month, and Day dropdowns. The day list adjusts to month length and leap years. Hour, minute, and AM/PM are selectable dropdowns.
- Defaults the picker to the current Bangladesh date/time and retains explicit UTC+06:00 conversion.
- Activation/deactivation failures now show the Firebase error code and message for diagnosis.
- Refreshed the public app script cache-buster. Code committed; real Firestore activation remains to be verified in the live site.


### Public Maintenance — live Turn Off and schedule refresh
- Added an automatic Firestore status re-check while the public maintenance screen is active, so an Admin can turn maintenance OFF without waiting for the original countdown or asking visitors to reload.
- Public countdown and expected-return time now refresh when an Admin changes the scheduled reopening time.
- Added an immediate status check when a visitor returns to an already-open browser tab.
- Added explicit cleanup for the Firestore request timeout and maintenance timers to avoid leftover timers and overlapping status checks.
- Preserved the fail-closed behavior: temporary Firestore/network errors keep the maintenance gate visible and retry automatically.
- Status: code committed and source-checked; live Firestore and browser behavior still requires owner testing.


### Maintenance Schedule — early-morning Bangladesh time fix
- Fixed schedule validation for Bangladesh local times between 12:00 AM and 5:59 AM. These times correctly convert to the previous UTC calendar date, so validation now round-trips through the Asia/Dhaka timezone instead of incorrectly comparing UTC calendar dates.
- Added a valid day-of-month check before creating the scheduled timestamp.
- Status: source-level checks completed; authenticated live activation still requires a signed-in Admin browser session.


## Maintenance Page — green gear technology redesign
- Redesigned the public maintenance experience around the supplied computer-technology landing-page reference: black canvas, vivid green accents, left-side maintenance copy and a large right-side technology panel.
- Added an original CSS gear cluster with multiple rotating gears, green circuit-board grid, scanning/data-flow accents, floating binary details, glowing XNANA core, and entrance/text animations.
- Re-styled the countdown, support panel, status indicators, and footer to match the green/black technology direction.
- Kept the existing Firestore maintenance status, countdown data bindings, schedule, visitor refresh, and automatic reopening logic unchanged.
- Added responsive stacked layout for tablets and phones, plus reduced-motion handling.
- Status: Source committed; visual appearance and animation still require owner live-browser confirmation.


## Maintenance Page — heading and vertical-overlap correction
- Corrected the escaped apostrophe in the English “WE’RE” headline so no backslash is displayed.
- Replaced the constrained desktop middle grid row with intrinsic content rows; the maintenance copy, expected-return date, gear visual, and countdown now receive separate vertical space instead of overflowing into each other.
- Added compact desktop and short-viewport spacing so the hero fits better on common laptop screens.
- Enabled vertical scrolling inside the maintenance overlay only when the available viewport is too short; no maintenance logic or countdown element IDs were changed.
- Status: Source committed and static structure checks pending owner visual confirmation.


## Maintenance Page — center logo removed
- Removed the XNANA logo image from the center gear/reactor core as requested.
- Kept the animated core ring, XNANA text label, gear animations, countdown, and maintenance behavior unchanged.
- Status: Source committed; owner visual confirmation pending.


## Service Order — atomic serial reservation and order save
- Changed the Request a Service flow so the counter increment and new order document are written in one Firestore transaction.
- A rejected/failed transaction now leaves both the counter and order collection unchanged, preventing skipped serials caused by the previous two-step write.
- Added validation that the current serial is a safe integer and is not below the starting serial 15.
- Kept the existing order fields, WhatsApp message, Admin Inbox collection, public confirmation messages, and Firestore rules contract unchanged.
- Updated the public app.js cache-buster.
- Status: Source committed and static-checked; a live Firestore order still requires owner testing.


## Service Order — WhatsApp popup-blocker fallback
- Opens a lightweight preparation tab directly during the visitor's submit gesture, before asynchronous Firestore work begins.
- Redirects that prepared tab to the final WhatsApp click-to-chat URL after the order serial is reserved.
- If the browser blocks the tab or it is closed before the redirect, the confirmation message now includes a keyboard-accessible “Open WhatsApp” fallback link.
- The atomic counter/order transaction from the previous update remains intact.
- Updated the public app.js cache-buster and fallback-link styling.
- Status: Source committed and statically checked; browser popup behavior still needs owner testing.


## Admin Inbox — live search
- Added a search field for incoming contact messages and service orders.
- Search checks visitor name, email address, message body, service name, contact details, and order serial.
- Search combines with the existing New/Read and Messages/Orders filters.
- Filtering now runs against the already-loaded inbox list instead of making another Firestore request on every keystroke.
- Existing reply, mark-read/new, delete, and notification-count behavior is retained.
- Updated the Admin JavaScript cache-buster.
- Status: Source committed and syntax/structure checked; owner should verify with real inbox entries.


## Bilingual Content — prevent cross-language fallback
- Fixed a translation-status issue where a Bangla-only title/description was counted as English-complete because the legacy generic field was copied into both language calculations.
- Admin translation overview and per-item status now distinguish explicit English and Bangla fields; older single-field records are classified by their script when no locale-specific fields exist.
- The Edit action now places Bangla-only legacy text in the Bangla fields instead of accidentally copying it into English fields.
- Public dynamic content now avoids copying a Bangla-only field into English mode or an English-only field into Bangla mode. Legacy single-field content is mapped to its detected script.
- Existing bilingual values, publish status, images, URLs, and other saved fields remain unchanged.
- Corrected an over-escaped Unicode range in the Bangla-script detector so Bengali characters are recognized reliably.
- Refreshed both public and Admin JavaScript cache-busters after the detector correction.
- Status: Source changes committed and six language-mapping unit cases checked; owner should verify English/Bangla content on the live website.


## Firestore Security — bind order counter increments to order creation
- Hardened `meta/orderCounter`: a public counter increment is now allowed only when the same atomic transaction creates the matching order document.
- Added `lastSerial` and `lastOrderId` metadata to the counter write and Firestore `getAfter()` checks on both sides of the transaction.
- The `orders` create rule now requires the resulting counter document to point back to that exact order and serial.
- This prevents visitors from incrementing the public serial counter without actually submitting a corresponding order.
- Updated the public app.js cache-buster and preserved the existing Order document fields and Admin Inbox display.
- Updated the setup guide to explain the atomic order/counter pairing and first-order initialization.
- Status: Source committed and static policy structure checked; publish the updated Firestore Rules in Firebase Console before testing public order submissions.


## Service Order — keep WhatsApp fallback after language switch
- Kept the popup-blocker “Open WhatsApp” fallback URL in the request status state.
- Switching between English and Bangla now rebuilds the confirmation text and preserves the fallback link instead of removing it.
- Starting a new request clears the previous fallback URL so an old order link is never reused.
- Updated the public app.js cache-buster.
- Status: Source committed and syntax/structure checked; browser language-toggle test remains pending.


## ImageKit Upload Worker — file-content validation
- Added file-signature checks for JPEG, PNG, and WebP, so a renamed or spoofed MIME type is not enough to pass the upload allow-list.
- Added an early Content-Length check to reject obviously oversized multipart requests before parsing the upload body.
- Normalized stored filenames to a safe base name and a file extension that matches the verified image MIME type.
- Added no-store and nosniff response headers and require ImageKit to return a valid HTTPS image URL before reporting upload success.
- Documented Worker environment variables, secret handling, and the manual Cloudflare Dashboard deployment step in README_SETUP.md.
- Did not change any existing Cloudflare secrets, Worker environment settings, or paid services.
- Status: Source committed and syntax/logic checks pending; Cloudflare Worker must be updated and deployed from the new repository source before these protections are active.


## Setup Guide — correct ImageKit vs Firebase Storage instructions
- Updated the Included feature list and Firebase setup steps to reflect the active Cloudflare Worker → ImageKit upload flow.
- Removed the outdated instruction to create a Firebase Storage bucket for certificate photos.
- Clarified that Firebase Storage and the legacy storage.rules file are not required for the current image upload path.
- Documented JPG/PNG/WebP format limits and the 5 MB upload cap in the photo/video explanation.
- Status: README content updated; Worker security source is committed separately but still needs manual deployment in Cloudflare.

## Maintenance Screen — remove false outage flash and reactor label
- Removed the startup maintenance-checking class so the maintenance page is not shown while Firestore is still checking its setting.
- The maintenance screen now appears only after Firestore explicitly confirms maintenance is enabled with a valid future end time.
- If the maintenance status request fails while the site is not already in maintenance mode, the normal website remains visible and the check retries in the background.
- If maintenance is already active, a failed refresh does not prematurely dismiss the active maintenance screen.
- Removed the “XNANA / CORE / 01” label from the center reactor while preserving the animated gear/core artwork.
- Refreshed the public app and stylesheet cache-busters.
- Status: source committed; verify on the live site with maintenance OFF and ON, including a slow connection.

## Order Guide — replace animated walkthrough with uploaded MP4 video
- Replaced the old four-step animated order tutorial in the Request a Service section with a responsive native MP4 video player.
- Added bilingual English/Bangla video title and description on the public page.
- Added Admin MP4 upload (up to 50 MB) through the authenticated Cloudflare Worker → ImageKit pipeline; video files are signature-checked and stored in the dedicated `/xnana/videos` folder.
- Added an Admin toggle to designate a published video as the main Order Guide. The public page displays the newest published item marked as the order guide; other work videos remain in My Work.
- Added title style controls for Bold, Underline, and Italic. The chosen style is stored with the video record and applied to its public title.
- Updated public and Admin cache-busters and the setup guide.
- Status: website/Admin/Worker source committed. The Cloudflare Worker update must be deployed before MP4 upload; then upload the supplied 71.6-second MP4 in Admin and publish it as the main Order Guide. Live playback remains to be verified by the owner.


## Separate Gallery Photos and Certificates
- Added a dedicated **Gallery photo** content type in Admin; photo uploads are saved to the new Firestore `gallery` collection.
- Kept Certificates in their existing `certificates` collection and public Certificates section; Gallery now reads only published documents from `gallery`, so certificate images, news images, blog images, and project images no longer appear in Photos.
- Simplified the public Gallery to a responsive photo-only grid with click-to-enlarge preview and removed extra explanatory copy and visible photo filters.
- Added Gallery Photos to Admin content management, search/type filtering, Media Library, and dashboard totals.
- Extended Firestore rules so only published Gallery photos are publicly readable and only admins can create/update/delete them.
- Status: source committed; publish the updated Firestore Rules in Firebase Console before Gallery uploads can be publicly read. Existing certificate documents and images are unchanged.
- Certificate cards are image-only on the public site; uploaded certificate names remain available in Admin for management and accessibility metadata.

## 2026-12-28 — Admin content naming
- Standardized the Admin Content Manager options to Certificate, Photo, Video, News, Project, and Blog.
- Matched content type labels and dashboard totals to the same simple names; replaced the older “Daily Updates” and “Work Videos” labels with “News” and “Videos”.

## 2026-12-28 — Responsive Admin workspace
- Improved Admin section spacing, headings, form controls, and touch target sizes.
- Reworked mobile filters and content rows into clearer layouts, with a full-width mobile menu and responsive action buttons.
- Kept the desktop dashboard layout while improving narrow-screen usability.

## 2026-12-28 — Separate Video library and feed playback
- Added a dedicated Videos navigation item and moved the published video list into its own Videos section, separate from the Photo Gallery and Certificates sections.
- Reworked the Videos section into a vertical, mobile-friendly feed with larger native players for direct MP4/WebM/MOV files while keeping YouTube, Vimeo, and Drive previews supported.
- When a direct video reaches the end, the next direct video in the visible feed is brought into view and playback is attempted automatically; browser autoplay restrictions may still require a tap.
- Increased the synthesized interface tap sound moderately and kept the existing reduced-motion behavior.
- Refreshed public app and stylesheet cache-busters. Status: source committed; visual and playback behavior still needs owner browser testing.


### Public Photo Gallery and Certificates — clean separation polish
- Renamed the public Gallery heading to Photo Gallery so it no longer implies that videos are included in this section.
- Removed the unused hidden photo-category filter markup; Gallery now remains a simple photo-only section.
- Simplified certificate rendering to image-only cards, with the certificate title retained as accessible image alternative text.
- Refined certificate image sizing for desktop and mobile while preserving aspect ratio and avoiding crop.
- Refreshed public app and stylesheet cache-busters. Status: source committed; owner visual review remains pending.


### Certificates — full-size image preview
- Made each published certificate image keyboard-accessible and clickable.
- Certificate previews now open in the existing full-size Photo Gallery lightbox, with the certificate title used as its accessible label.
- Kept the public certificate cards image-only and preserved their responsive, uncropped layout.
- Refreshed the public app and stylesheet cache-busters. Status: source committed; owner browser visual check pending.


### Public section numbering consistency
- Corrected the Contact section's sequence number to 12 after adding the separate Videos section at number 11.
- Updated the English and Bangla section labels together so the public page outline stays consistent in both languages.
- Status: source committed; browser visual review remains pending.

### Public Videos — mixed-source feed progression
- Updated the end-of-video handler to follow the next visible feed card in its actual order, including mixed MP4/WebM and YouTube/Vimeo/Drive entries.
- If the next card contains a direct media file, playback is attempted automatically and falls back to focusing the player if the browser blocks autoplay.
- If the next card uses an external provider, the page scrolls to it and focuses its Play control; provider playback still requires a visitor action because browser and embed autoplay policies cannot be bypassed reliably.
- Updated the public app.js cache-buster. Status: source committed and static-checked; live mixed-provider playback needs owner browser testing.

### Admin Media Library — include uploaded videos
- Expanded the Media Library from image-only items to both uploaded images and video records.
- Video cards show the saved thumbnail when available, otherwise a clear Open Video link; each video also has a direct original-video link.
- Updated search/filter wording and the media item count to reflect mixed media rather than images only.
- Preserved image lightbox previews and existing content edit/publish/delete actions.
- Status: source committed; Admin visual review and real video-link checks remain pending.

### Admin Content Manager — clearer video source controls
- Added a short video-source guide that appears only when VIDEO is selected.
- Clarified that admins can paste an external/direct video URL or upload an MP4; when both are supplied, the uploaded MP4 takes precedence.
- Clarified the optional thumbnail URL field and the MP4-only upload limit.
- Changed the main How to Order checkbox to start unchecked for new video entries, reducing accidental assignment; editing an existing item still restores its saved checkbox state.
- Added compact responsive-friendly visual styling and refreshed Admin asset cache keys.
- Status: source committed and static-checked; visual behavior still needs owner review in the Admin Panel.

### Admin Content Manager — real video preview
- Preview now renders a native HTML5 player for a newly selected MP4 file or a direct MP4/WebM/MOV URL.
- Optional thumbnail URL is used as the player's poster image; external provider links retain a thumbnail/link preview rather than pretending to play inside the Admin dialog.
- Preview object URLs are revoked and players are stopped when the dialog closes to avoid leaving temporary file URLs and playback active.
- Added responsive player styling and refreshed the Admin script cache key.
- Status: source committed and static-checked; actual playback depends on the selected file/browser and still needs owner review.

### Admin Video Edit / Replace guidance
- When editing a video, Admin now shows a clear current-source note and a safe link to open the saved video.
- The note explains the replacement rules: editing the link changes the source; selecting a new MP4 takes priority; leaving the current link unchanged keeps the saved source.
- The temporary edit note is removed when the editor is reset or cancelled. Added compact responsive styling.
- Status: source committed and static-checked; owner review in Admin is still required.

## 2026-12-28 — Public website Media section structure
- Combined the public Photo Gallery and Videos library into one Media section while retaining separate Photos and All Videos groups inside it.
- Kept the existing photo/video gallery element IDs, search/filter controls, lightbox, and video feed containers unchanged so existing app.js behavior remains connected.
- Replaced the two separate header navigation links with one bilingual Media link.
- Renamed the Daily Updates heading to Offers & Updates to make the section purpose clearer without changing its Firestore collection or saved data.
- Corrected the missing closing section boundary around the video library, keeping the contact section outside Media.
- Added responsive spacing and a divider between Photos and Videos.
- Status: GitHub source committed and section-tag counts checked; live visual, navigation, photo, and video testing still requires owner confirmation.

## 2026-12-28 — Public website layout refinement
- Reordered the About, Skills, and hidden Projects block to follow Offers & Updates, bringing the public page closer to the agreed content flow without changing any Firestore collection or document fields.
- Removed numeric section prefixes from public headings for a cleaner, less cluttered page.
- Simplified the header navigation by removing the hidden Projects link and adding How It Works; the Media link points to the combined Photos/Videos section.
- Added a responsive navigation dropdown at tablet widths, keeping the desktop navigation and mobile menu behavior.
- Made the 11 static Skills cards more compact and responsive: four columns on wide screens, three on medium screens, and two on phones.
- Added three-line previews with bilingual Read more / Read less controls for long Updates and Blog descriptions; short descriptions do not show an unnecessary control.
- Status: source committed and navigation targets/section boundaries checked; live layout and interaction testing remains pending.

## 2026-12-28 — Admin Panel workspace navigation and content controls (Phase C)
- Added six focused Admin workspace views: Dashboard, Orders & Messages, Add Content, Manage, Media, and Settings (Website Maintenance).
- Replaced the old three-dot menu as the primary navigation with a desktop sidebar and a fixed mobile bottom navigation bar.
- Preserved the existing Dashboard metrics, recent activity, Firestore reads, content manager, media library, inbox, and maintenance data paths; navigation only switches visible panels.
- Added a show/hide password control to the Admin login and clarified the sign-in helper text.
- Made Content Type a required explicit choice with no preselected type, reducing accidental saves into the wrong collection.
- Added English/Bangla tabs in Add Content; switching language changes the visible title and description fields without clearing either language's values.
- Added All / Orders / Messages category tabs in the Inbox while retaining existing search, unread/read filters, reply links, and Firestore status behavior.
- Routed the notification bell and legacy menu links into the matching workspace view.
- Status: GitHub source committed; static source/ID checks are being run. Live sign-in, mobile navigation, Firestore operations, and form flows still require owner testing.


## 2026-12-28 — Admin Dashboard inbox snapshot
- Expanded Dashboard content totals to include Photos and use the current Videos and News labels.
- Added an Inbox Snapshot with separate Total Orders, New Orders, Total Messages, and New Messages counts, using the existing `status` field and existing `orders` / `messages` collections only.
- Preserved the existing unread total, translation overview, five-item Recent Activity list, Firestore collection names, and all saved document fields.
- Standardized Recent Activity timestamps to a readable `DD Mon YYYY, HH:MM` format.
- Refreshed the Admin JavaScript cache-buster.
- Status: GitHub source committed; static source checks passed. Live Firestore counts and visual layout still require owner verification.


## 2026-12-28 — Admin Orders: progress status and private notes
- Added an Admin-only order workflow control with Processing, Completed, and Cancelled progress states, separate from the existing inbox read/new \`status\` field.
- Added a private admin note field (up to 2,000 characters) to each order card; notes are displayed only in the authenticated Admin inbox UI and are not added to public order confirmations.
- Saving an order update writes \`orderStatus\`, \`privateNote\`, and \`updatedAt\` to the existing order document. Existing orders remain compatible: an order without the new fields displays Processing until the Admin saves a selection.
- Preserved the existing \`orders\` collection, order serial transaction, original fields, messages flow, and read/unread behavior. Firestore rules already restrict order reads and updates to admins, so no rule or collection change is required.
- Status: GitHub source committed and static checks pending; live Firestore save/read behavior requires owner testing.


### Admin Orders — lock completed work and prepare customer notification
- Once an order is saved with \`orderStatus: "Completed"\`, the progress selector and private note are locked, the save button is removed, and a green ✓ DONE indicator is shown.
- Completed orders remain locked when the Admin inbox is reloaded; existing completed records receive the same UI behavior.
- Added a prepared WhatsApp completion message using the order customer's saved contact number and order details. Admin clicks the message link and then presses Send in WhatsApp; no message is claimed to be delivered automatically.
- Other order states (Processing and Cancelled) retain editable progress and private note controls.
- Status: GitHub source committed; verify lock persistence and WhatsApp handoff with a real test order.


### Admin Inbox — order progress filters and status snapshot
- Added a dedicated order-progress filter for Processing, Completed, and Cancelled orders, independent of the existing message/order and read/unread filters.
- Added a live order summary showing total orders and counts by progress status; older orders without an `orderStatus` field are counted as Processing, matching their existing Admin display.
- Expanded inbox search to include saved order progress and private admin notes, without changing Firestore collections or document fields.
- Kept all filters client-side against the already-loaded inbox list to avoid extra Firestore reads while typing or changing filters.
- Status: GitHub source committed and static checks passed; verify the filter combinations and counts with real inbox records in the Admin Panel.


### Admin Offers — scheduled discount validity
- Added News-only offer controls in Admin Content Manager: mark a News item as an offer, set a whole-number discount percentage, and choose start/end dates.
- Validates that the discount is 1–100% and that both dates are present with the end date not earlier than the start date.
- Saves `isOffer`, `discountPercent`, `startDate`, and `endDate` on the existing `updates` document; editing an existing News item restores these values.
- Public Offers & Updates now displays only scheduled offers within the current Bangladesh calendar date, shows the discount label and validity date, and continues showing ordinary News normally.
- No collection names or existing fields were renamed or removed. Existing offer records are not retroactively changed; edit the existing News item in Admin and enter the confirmed 45% / 12-12-2026 / 31-12-2026 values to activate its schedule.
- Status: source committed; owner should update the existing offer record in Admin and test before/within/outside its date range.


### Admin Edit navigation fix
- Fixed Manage → Edit so it switches to the Add Content / Content Manager workspace before scrolling to the populated editor form. Previously the form was populated while its workspace tab remained hidden, making Edit appear not to open.
- No Firestore data or collection changes.


## 2026-12-28 — Bilingual rich-text descriptions
- Replaced plain description inputs with separate English and Bangla rich-text editors.
- Added working Bold, Underline, and Italic controls for selected text, plus formatted paste support.
- Sanitizes pasted/saved markup to a small formatting allowlist before storage and again before public rendering.
- Keeps existing description fields and Firestore collection structure; existing plain-text content remains compatible.
- Preview and public Offers & Updates render supported formatting.


## 2026-12-28 — Admin inline formatting and editor runtime repair
- Fixed malformed literal newline characters in the Admin and public JavaScript sources that prevented the modules from parsing and stopped the editor, mobile keyboard flow, and other page scripts from running.
- Removed the separate Title style checkbox row and placed B / U / I controls directly above each English and Bangla Title and Description editing area.
- Made all four text areas directly editable, visible while typing, and keyboard-focusable on mobile.
- Preserved existing Firestore field names and saved title/description fields; formatting is stored as sanitized inline HTML and rendered through the existing safe formatting allow-list.
- Improved selection retention when tapping B / U / I, and kept formatted paste support.
- Status: source committed; owner must verify mobile keyboard, typing, selection formatting, edit/reopen, preview, and public rendering.


## 2026-12-29 — Admin Media Library usability update
- Added a visibility filter for Published and Draft media without changing the existing content records.
- Added a live summary for total photos, videos, visible results, published items, and drafts.
- Added clear Published/Draft labels and bilingual title display on media cards.
- Added an Edit details shortcut on each media card that opens the existing content editor for that exact item.
- Preserved existing media previews, video links, search, content-type filters, Firestore collections, and document fields.
- Status: source committed; owner should verify filters, preview links, and Edit details from the Media workspace.


## 2026-12-29 — Admin Media Library copy-link action
- Added a Copy link action to each Media Library card, copying the original image URL or video URL as appropriate.
- Added clipboard API support with a legacy browser fallback and visible Copied / Copy failed feedback.
- Kept existing Preview, Open video, Edit details, search, filters, and stored Firestore fields unchanged.
- Status: source committed; owner should verify copying links on desktop and mobile browsers.


### Admin Media Library — in-panel video preview (2026-12-29)
- Added an in-page video preview dialog for supported YouTube, Vimeo, Google Drive, and direct MP4/WebM/OGG/MOV/M4V media URLs when a thumbnail is available.
- Clicking a supported video thumbnail now opens the preview without navigating away from the Media Library; unsupported links retain the existing open-in-new-tab behavior.
- The dialog stops playback and clears the media source when closed.
- Reused existing public video dialog styling; no Firestore collections or document fields changed.
- Status: Code committed; owner browser testing pending.


## Final audit — security, date consistency and media resilience (2026-12-29)
- Sanitized both English and Bangla public content descriptions before inserting them into the page. The allowed inline formatting remains bold, underline, italic, paragraphs, and lists; unsupported elements and attributes are stripped.
- Standardized public dates to `DD MMM YYYY` (for example, `28 Dec 2026`) using Bangladesh time. Admin inbox timestamps now use the same date order and Bangladesh time.
- Added a visible fallback inside Admin Media Library cards when an image or video thumbnail fails to load; preview/edit/copy actions remain available where applicable.
- Corrected the root-level `security.txt` canonical URL and refreshed the sitemap last-modified date.
- Rechecked repository rules: Firestore rules restrict inbox reads/updates to admins, limit public content reads to published items, and validate public order/message submissions. The ImageKit Worker validates admin ID tokens, upload MIME/signatures, file size, and allowed website origin.
- No Firestore collection names or existing document fields were changed.
- **Remaining external setup / owner verification:** reCAPTCHA Enterprise App Check is initialized in the public site and Admin Panel using the configured public site key, but Firebase App Check metrics and Cloud Firestore enforcement status must be checked in Firebase Console; enforcement must remain OFF until legitimate traffic is verified. Anonymous-UID server-enforced cooldowns are implemented in Firestore Rules and were browser-tested by the owner, but they are not IP-based and can be bypassed by creating new anonymous identities. Existing Firestore offer document (45%, 12-12-2026 through 31-12-2026) and the authenticity of certificate media require review/update inside the authenticated Admin/Firebase data; GitHub source edits cannot modify those records.
- **Test status:** source-level checks only. Live browser flows, Firebase Rules deployment state, App Check enforcement, and media records have not been independently verified.

- Tightened public order Firestore validation to accept only the five services shown in the live form, require a 2–80 character name, and validate Bangladesh phone / email / Facebook HTTPS contacts at the rules layer as well as in the browser.
- Deployment note: this updated `firestore.rules` file still must be published in Firebase Console before the stronger checks take effect.

- Completed the Admin order-status set from the original specification: New, Processing, Completed, and Cancelled. New/legacy orders now appear as New until an administrator advances them; filters and the summary include the New count.

- Matched the compact Skills section to the requested 11 items and hid empty Certificates/Blog sections and their navigation links until verified published content exists. These sections reveal automatically when published entries are available.
- Completed the phone-prefix expression with a standard RE2-compatible capture group for Firestore Rules.

- Removed a duplicate trailing fragment from the Firestore Rules file and verified the final rules document has balanced syntax delimiters.


## 2026-12-30 — Firebase App Check: reCAPTCHA Enterprise migration
- Replaced the previous reCAPTCHA v3 public key with the owner's newly created reCAPTCHA Enterprise site key.
- Updated both public website and Admin Panel to initialize Firebase App Check with ReCaptchaEnterpriseProvider before accessing Firebase services.
- Updated module cache-busters so browsers load the Enterprise configuration and provider.
- Kept token auto-refresh enabled. App Check enforcement remains OFF until request metrics and live site behavior are verified.
- Secret keys are not stored in frontend code or GitHub.
- Status: GitHub source committed; owner must verify live website/Admin behavior and App Check metrics.


## 2026-12-30 — Server-enforced public form rate limiting
- Added separate 60-second cooldowns for Contact Messages and Service Orders, tied to each visitor's Firebase anonymous-auth UID.
- Contact submission now atomically writes its message and cooldown record in one Firestore transaction.
- Service Order submission now atomically writes the order, order counter, and cooldown record in one transaction; existing serial numbering and WhatsApp handoff are preserved.
- Firestore Rules require the matching cooldown record to be updated with server request time in the same atomic commit, rejecting another submission from that UID for 60 seconds.
- Visitors can read only their own two cooldown records; other visitors' limits cannot be read or changed.
- The browser cooldown remains for usability; Firestore Rules enforce the actual cooldown.
- Limitation: this is per anonymous Firebase UID, not per IP. Creating new anonymous accounts can bypass a UID-only limit; App Check enforcement should be enabled after metrics are verified for additional abuse protection.
- **Deployment required:** publish the updated `firestore.rules` in Firebase Console. GitHub Pages will serve the updated frontend after deployment.
- Status: source committed; live Firestore transaction and Rules testing still required.


## 2026-12-30 — Contact Form Cooldown Fix
- Start the browser-side 60-second contact cooldown only after Firestore confirms a successful message submission.
- Failed submissions no longer trigger a misleading local cooldown; server-side rate limiting remains in place.


## 2026-12-30 — Contact Form WhatsApp Flow
- Contact form now opens a prefilled WhatsApp chat to the existing XNANA contact number after submission.
- Firestore message saving is attempted independently; WhatsApp still opens if Firebase saving fails.
- If the browser blocks the automatic tab, a manual Open WhatsApp link is shown.
- The visitor must review and tap Send in WhatsApp; messages are never sent automatically.


### 2026-12-30 — Contact form WhatsApp and Inbox status clarity
- Corrected line breaks in the prefilled Contact WhatsApp message so the name, email, and message appear on separate lines.
- Separated four outcomes in the Contact Form status: Firestore Inbox save + WhatsApp opened, Inbox save + manual WhatsApp fallback, WhatsApp opened but Inbox save failed, and both fallback conditions.
- Updated English and Bangla messages so the visitor can tell whether the message was saved to the Admin Inbox or still needs to be sent through WhatsApp.
- Refreshed the public app.js cache key. Existing Firestore fields and collections are unchanged.
- Status: source committed; owner should test both successful and failed Firebase-save paths in the browser.


## 2026-12-30 — App Check documentation and final source review
- Rewrote the setup guide to match the deployed reCAPTCHA Enterprise provider instead of the obsolete reCAPTCHA v3 instructions.
- Added direct Firebase App Check console link and clarified that Cloud Firestore enforcement must stay OFF until both public and admin legitimate traffic are verified in metrics.
- Removed obsolete reCAPTCHA v3 comments from the Firebase config file; the public site key remains public configuration, not a secret.
- Performed a source-level review of Firebase initialization, Firestore Rules, form writes, rich-text sanitization, dynamic HTML insertion points, and media loading fallbacks. No `eval()` or `document.write()` use was found. Dynamic HTML insertion sites were reviewed for sanitization/escaping patterns; this is a static review, not a penetration test.
- Confirmed the public offer renderer filters offer documents by Bangladesh date and renders the stored discount and expiry fields. The actual Firestore offer document cannot be inspected or changed through GitHub source access.
- Remaining external checks: App Check metrics/enforcement state; actual offer document values; and certificate/media authenticity. Do not claim these are verified from repository code alone.


## 2026-12-30 — Final App Check and owner verification
- Owner enabled Firebase App Check enforcement for Cloud Firestore; Firebase Console showed the API status as **Enforced**.
- The owner's metrics screenshot showed 422/422 verified requests (100%) and 0/422 for outdated-client, unknown-origin, and invalid requests in the displayed seven-day period.
- Owner then tested the public website, Admin Panel login, Dashboard, Orders & Messages, Manage data, content saving, and public forms after enforcement and confirmed all were working.
- Updated README_SETUP.md so its App Check instructions reflect the current enforced state rather than the earlier pending setup state.
- Completed a final static repository review of the Firebase client initialization, Firestore Rules, dynamic HTML insertion points, and page assets. This is a source-level review only; it is not a penetration test or a guarantee against all attacks.
- Remaining data-owner checks are unchanged: verify the actual Firestore offer record and review certificate/media authenticity in Admin. These records cannot be verified from GitHub source alone.
