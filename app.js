import { firebaseConfig, firebaseReady, firebaseAppCheckSiteKey } from "./firebase-config.js?v=app-check-enterprise-20261230";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app-check.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, collection, addDoc, doc, getDoc, runTransaction, serverTimestamp, query, orderBy, limit, getDocs, where, setDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

const $ = (s) => document.querySelector(s);



// Initialize Firebase once (calling initializeApp on every submit throws a "duplicate app" error).
const app = firebaseReady ? initializeApp(firebaseConfig) : null;
// Initialize App Check before using Firebase services when the public site key is configured.
if (app && firebaseAppCheckSiteKey) {
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(firebaseAppCheckSiteKey),
    isTokenAutoRefreshEnabled: true
  });
}
const db = app ? getFirestore(app) : null;

// Maintenance gate: show the screen only after Firestore explicitly confirms
// that maintenance is ON. A slow or unavailable check must never show a false outage.
let maintenanceRetryTimer = null;
let maintenanceStatusTimer = null;
let maintenanceCountdownTimer = null;
let activeMaintenanceEndAtMs = 0;
let maintenanceCheckInFlight = false;

const maintenanceCheckMessage = textValue => {
  const message = document.getElementById("maintenanceMessage");
  const date = document.getElementById("maintenanceReturnDate");
  if (message) message.textContent = textValue;
  if (date) date.textContent = document.documentElement.lang === "bn" ? "যাচাই চলছে…" : "VERIFYING STATUS…";
  ["maintenanceDays", "maintenanceHours", "maintenanceMinutes", "maintenanceSeconds"].forEach(id => {
    const node = document.getElementById(id);
    if (node) node.textContent = "—";
  });
};
const clearMaintenanceTimer = name => {
  if (name === "retry" && maintenanceRetryTimer !== null) window.clearTimeout(maintenanceRetryTimer);
  if (name === "status" && maintenanceStatusTimer !== null) window.clearTimeout(maintenanceStatusTimer);
  if (name === "countdown" && maintenanceCountdownTimer !== null) window.clearInterval(maintenanceCountdownTimer);
  if (name === "retry") maintenanceRetryTimer = null;
  if (name === "status") maintenanceStatusTimer = null;
  if (name === "countdown") maintenanceCountdownTimer = null;
};
const scheduleMaintenanceRetry = () => {
  clearMaintenanceTimer("retry");
  maintenanceRetryTimer = window.setTimeout(() => {
    maintenanceRetryTimer = null;
    checkMaintenanceMode();
  }, 3500);
};
const scheduleMaintenanceStatusRefresh = () => {
  clearMaintenanceTimer("status");
  maintenanceStatusTimer = window.setTimeout(() => {
    maintenanceStatusTimer = null;
    checkMaintenanceMode();
  }, 30000);
};
const activateMaintenanceScreen = endAt => {
  const screen = document.getElementById("maintenanceScreen");
  if (!screen) return;
  const endAtMs = endAt.getTime();
  if (activeMaintenanceEndAtMs === endAtMs && document.documentElement.classList.contains("maintenance-active")) return;
  clearMaintenanceTimer("countdown");
  activeMaintenanceEndAtMs = endAtMs;
  document.documentElement.classList.remove("maintenance-checking");
  document.documentElement.classList.add("maintenance-active");
  const lang = document.documentElement.lang === "bn" ? "bn" : "en";
  const dateOptions = { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Dhaka" };
  const returnDate = document.getElementById("maintenanceReturnDate");
  if (returnDate) returnDate.textContent = new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", dateOptions).format(endAt);
  const fields = {
    days: document.getElementById("maintenanceDays"),
    hours: document.getElementById("maintenanceHours"),
    minutes: document.getElementById("maintenanceMinutes"),
    seconds: document.getElementById("maintenanceSeconds")
  };
  const digits = value => lang === "bn" ? String(value).replace(/[0-9]/g, d => "০১২৩৪৫৬৭৮৯"[Number(d)]) : String(value);
  const tick = () => {
    const remaining = Math.max(0, endAtMs - Date.now());
    const total = Math.floor(remaining / 1000);
    const values = {
      days: Math.floor(total / 86400),
      hours: Math.floor((total % 86400) / 3600),
      minutes: Math.floor((total % 3600) / 60),
      seconds: total % 60
    };
    Object.entries(fields).forEach(([key, node]) => { if (node) node.textContent = digits(String(values[key]).padStart(2, "0")); });
    if (remaining <= 0) {
      clearMaintenanceTimer("countdown");
      window.location.reload();
    }
  };
  tick();
  if (endAtMs > Date.now()) maintenanceCountdownTimer = window.setInterval(tick, 1000);
};

const checkMaintenanceMode = async () => {
  if (maintenanceCheckInFlight) return;
  maintenanceCheckInFlight = true;
  if (!db) {
    maintenanceCheckMessage(document.documentElement.lang === "bn"
      ? "সার্ভারের সঙ্গে সংযোগ হচ্ছে না। আবার চেষ্টা করা হচ্ছে…" : "Connecting to the maintenance service. Retrying…");
    scheduleMaintenanceRetry();
    maintenanceCheckInFlight = false;
    return;
  }
  try {
    const snapshot = await new Promise((resolve, reject) => {
      const timeoutId = window.setTimeout(() => reject(new Error("Maintenance check timed out")), 12000);
      getDoc(doc(db, "siteSettings", "maintenance"))
        .then(resolve, reject)
        .finally(() => window.clearTimeout(timeoutId));
    });
    const settings = snapshot.exists() ? snapshot.data() : null;
    const endAt = settings?.endAt?.toDate?.();
    if (settings?.enabled === true && endAt instanceof Date && Number.isFinite(endAt.getTime()) && endAt.getTime() > Date.now()) {
      clearMaintenanceTimer("retry");
      activateMaintenanceScreen(endAt);
      scheduleMaintenanceStatusRefresh();
      return;
    }
    if (settings?.enabled === true && (!endAt || !Number.isFinite(endAt.getTime()))) {
      maintenanceCheckMessage(document.documentElement.lang === "bn"
        ? "মেইনটেন্যান্সের সময় যাচাই করা যাচ্ছে না। আবার চেষ্টা করা হচ্ছে…" : "The maintenance schedule could not be verified. Retrying…");
      scheduleMaintenanceRetry();
      return;
    }
    clearMaintenanceTimer("retry");
    clearMaintenanceTimer("status");
    clearMaintenanceTimer("countdown");
    activeMaintenanceEndAtMs = 0;
    document.documentElement.classList.remove("maintenance-checking", "maintenance-active");
  } catch (error) {
    console.warn("Maintenance status check failed; leaving the public website available and retrying:", error);
    // Unknown status is not proof that maintenance is enabled. Keep the normal site visible.
    if (!document.documentElement.classList.contains("maintenance-active")) {
      document.documentElement.classList.remove("maintenance-checking");
    }
    scheduleMaintenanceRetry();
  } finally {
    maintenanceCheckInFlight = false;
  }
};
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && document.documentElement.classList.contains("maintenance-active")) checkMaintenanceMode();
});
checkMaintenanceMode();
const auth = app ? getAuth(app) : null;
const anonymousAuthReady = auth ? (auth.currentUser ? Promise.resolve(auth.currentUser) : signInAnonymously(auth).catch((error) => { console.error("Anonymous sign-in unavailable:", error); return null; })) : Promise.resolve(null);

// Safe localStorage helpers (storage can be blocked in private mode).
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } }
};

const currentYear = new Date().getFullYear();
$("#year").textContent = currentYear;

// Mobile menu
const nav = $("#mainNav"), menuBtn = $("#menuToggle");
menuBtn.addEventListener("click", () => {
  const isOpen = nav.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", String(isOpen));
  menuBtn.setAttribute("aria-label", language === "bn"
    ? (isOpen ? "মেনু বন্ধ করুন" : "মেনু খুলুন")
    : (isOpen ? "Close navigation" : "Open navigation"));
});
nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => { nav.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); }));

// Theme (saved across visits)
const themeBtn = $("#themeToggle");
const applyTheme = (theme) => {
  document.documentElement.classList.toggle("light", theme === "light");
  themeBtn.textContent = theme === "light" ? "☾" : "☼";
};
let theme = store.get("theme") === "light" ? "light" : "dark";
applyTheme(theme);
themeBtn.addEventListener("click", () => { theme = theme === "light" ? "dark" : "light"; store.set("theme", theme); applyTheme(theme); });

// Language (saved across visits)
const messages = {
  en: { notReady: "Firebase is not configured yet. Follow README_SETUP.md.", sending: "Sending...", sent: "Message saved to the website Inbox. WhatsApp is open — tap Send there.", savedFallback: "Message saved to the website Inbox. If WhatsApp did not open, use the link below.", failed: "The website Inbox copy could not be saved. Open WhatsApp below and tap Send.", failedOpened: "WhatsApp is open — tap Send there. The website Inbox copy could not be saved.", cooldown: "Please wait 60 seconds before sending another message." },
  bn: { notReady: "Firebase এখনো সেটআপ করা হয়নি। README_SETUP.md দেখুন।", sending: "পাঠানো হচ্ছে...", sent: "বার্তাটি ওয়েবসাইটের Inbox-এ সেভ হয়েছে। WhatsApp খুলেছে — সেখানে Send চাপুন।", savedFallback: "বার্তাটি ওয়েবসাইটের Inbox-এ সেভ হয়েছে। WhatsApp না খুললে নিচের লিংকে চাপুন।", failed: "ওয়েবসাইটের Inbox-এ কপি সেভ হয়নি। নিচের WhatsApp লিংকে চাপুন এবং Send দিন।", failedOpened: "WhatsApp খুলেছে — সেখানে Send চাপুন। ওয়েবসাইটের Inbox-এ কপি সেভ হয়নি।", cooldown: "আরেকটি বার্তা পাঠানোর আগে ৬০ সেকেন্ড অপেক্ষা করুন।" }
};
const reqMessages = {
  en: { sending: "Preparing your request...", sent: "Request #%d confirmed. Opening WhatsApp — tap Send there.", failed: "Could not reserve an order number, but WhatsApp is opening anyway.", cooldown: "Please wait 60 seconds before sending another request.", invalidName: "Enter a valid name using letters and normal name punctuation.", invalidContact: "Enter a valid Bangladesh mobile number, email address, or Facebook profile/page link.", ownership: "Please confirm that this request is for your own or an authorized account." },
  bn: { sending: "অনুরোধ তৈরি হচ্ছে...", sent: "অনুরোধ #%d নিশ্চিত হয়েছে। WhatsApp খুলছে — সেখানে পাঠান চাপুন।", failed: "অর্ডার নম্বর সংরক্ষণ করা যায়নি, তবে WhatsApp খুলছে।", cooldown: "আরেকটি অনুরোধ পাঠানোর আগে ৬০ সেকেন্ড অপেক্ষা করুন।", invalidName: "সঠিক নাম লিখুন। নামের মধ্যে অক্ষর ও স্বাভাবিক যতিচিহ্ন ব্যবহার করুন।", invalidContact: "সঠিক বাংলাদেশি মোবাইল নম্বর, ইমেইল অথবা Facebook প্রোফাইল/পেজের লিংক দিন।", ownership: "এই রিকোয়েস্টটি আপনার নিজের অথবা অনুমোদিত অ্যাকাউন্টের জন্য—এটি নিশ্চিত করুন।" }
};
// Basic abuse deterrence: block rapid repeat submissions from the same browser tab
// (on top of the honeypot field). Not a substitute for server-side rate limiting,
// but it stops casual spam-clicking without needing a paid service.
const COOLDOWN_MS = 60000;
let lastContactSubmit = 0, lastRequestSubmit = 0;
let language = store.get("lang") === "bn" ? "bn" : "en";
const localizedDigits = value => language === "bn"
  ? String(value).replace(/[0-9]/g, digit => "০১২৩৪৫৬৭৮৯"[Number(digit)])
  : String(value);
let lastStatus = null;
const status = $("#formStatus");
const setStatus = (key) => { lastStatus = key; status.textContent = key ? messages[language][key] : ""; };
let lastReqStatus = null, lastReqNumber = null, lastReqWhatsAppUrl = "";
const reqStatus = $("#requestStatus");
const setReqStatus = (key, num) => {
  lastReqStatus = key;
  lastReqNumber = num;
  if (!reqStatus) return;
  reqStatus.textContent = key ? reqMessages[language][key].replace("%d", localizedDigits(num)) : "";
  if (lastReqWhatsAppUrl && key && key !== "sending" && key !== "cooldown") {
    const link = document.createElement("a");
    link.className = "request-whatsapp-fallback";
    link.href = lastReqWhatsAppUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = language === "bn" ? "WhatsApp খুলুন ↗" : "Open WhatsApp ↗";
    reqStatus.append(document.createTextNode(" "), link);
  }
};
const applyLanguage = () => {
  document.documentElement.lang = language;
  $("#year").textContent = localizedDigits(currentYear);
  document.querySelectorAll(".skill-card > span").forEach((el, index) => {
    el.textContent = localizedDigits(String(index + 1).padStart(2, "0"));
  });
  $("#langToggle").textContent = language === "bn" ? "বাংলা" : "English";
  document.querySelectorAll("[data-en][data-bn]").forEach(el => { el.textContent = el.dataset[language]; });
  document.querySelectorAll("[data-en-placeholder][data-bn-placeholder]").forEach(el => { el.placeholder = el.dataset[language + "Placeholder"]; });
  document.querySelectorAll("[data-en-aria-label][data-bn-aria-label]").forEach(el => { el.setAttribute("aria-label", el.dataset[language + "AriaLabel"]); });
  document.querySelectorAll("[data-en-title][data-bn-title]").forEach(el => { el.title = el.dataset[language + "Title"]; });
  document.title = language === "bn"
    ? "MD Arman Islam Shanto | সাইবার নিরাপত্তা অনুরাগী"
    : "MD Arman Islam Shanto | Cyber Security Enthusiast";
  const description = language === "bn"
    ? "MD Arman Islam Shanto-এর ব্যক্তিগত পোর্টফোলিও — সাইবার নিরাপত্তা, গবেষণা ও প্রযুক্তি নিয়ে শেখা এবং কাজের পরিচিতি।"
    : "The personal portfolio of MD Arman Islam Shanto — Cyber Security Enthusiast exploring security, research and technology.";
  document.querySelector('meta[name="description"]')?.setAttribute("content", description);
  document.querySelector('meta[property="og:title"]')?.setAttribute("content", document.title);
  document.querySelector('meta[property="og:description"]')?.setAttribute("content", language === "bn"
    ? "হুমকি বোঝা। জ্ঞান তৈরি। ডিজিটাল নিরাপত্তার প্রসার।"
    : "Understanding threats. Building knowledge. Promoting digital security.");
  menuBtn.setAttribute("aria-label", language === "bn"
    ? (nav.classList.contains("open") ? "মেনু বন্ধ করুন" : "মেনু খুলুন")
    : (nav.classList.contains("open") ? "Close navigation" : "Open navigation"));
  themeBtn.setAttribute("aria-label", language === "bn" ? "থিম পরিবর্তন করুন" : "Switch theme");
  $("#langToggle").setAttribute("aria-label", language === "bn" ? "ইংরেজিতে পরিবর্তন করুন" : "Switch to Bangla");
  setStatus(lastStatus);
  setReqStatus(lastReqStatus, lastReqNumber);
  document.dispatchEvent(new Event("site-language-change"));
};
applyLanguage();
$("#langToggle").addEventListener("click", () => { language = language === "en" ? "bn" : "en"; store.set("lang", language); applyLanguage(); });

// Typing effect
const lines = {
  en: ["whoami", "learning security", "building responsibly", "root@Xnana"],
  bn: ["whoami", "সিকিউরিটি শিখছি", "দায়িত্বশীলভাবে তৈরি করছি", "root@Xnana"]
};
let line = 0;
setInterval(() => {
  const target = $("#typedText");
  if (target) target.textContent = lines[language][++line % lines[language].length];
}, 2600);
document.addEventListener("site-language-change", () => {
  const target = $("#typedText");
  if (target) target.textContent = lines[language][line % lines[language].length];
});
const localizedDate = value => {
  if (!value) return "";
  const date = value.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Dhaka" }).format(date);
};
document.addEventListener("site-language-change", () => {
  document.querySelectorAll("[data-localized-date]").forEach(node => {
    const timestamp = Number(node.dataset.localizedDate);
    if (Number.isFinite(timestamp)) node.textContent = localizedDate(new Date(timestamp));
  });
});

// Contact form: save to Firestore when available, then open a prefilled WhatsApp chat.
$("#contactForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  if (data.get("website")) return; // honeypot
  if (Date.now() - lastContactSubmit < COOLDOWN_MS) { setStatus("cooldown"); return; }

  const name = String(data.get("name") || "").trim();
  const email = String(data.get("email") || "").trim();
  const message = String(data.get("message") || "").trim();
  if (!name || !email || !message) return;

  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  setStatus("sending");

  // Open a tab synchronously in the submit gesture to avoid popup blocking.
  let whatsappWindow = null;
  try {
    whatsappWindow = window.open("about:blank", "_blank");
    if (whatsappWindow) {
      whatsappWindow.opener = null;
      whatsappWindow.document.title = "XNANA | Preparing WhatsApp";
      whatsappWindow.document.body.style.cssText =
        "margin:0;min-height:100vh;display:grid;place-items:center;background:#07110b;color:#dfffe5;font:16px system-ui,sans-serif;text-align:center";
      const notice = whatsappWindow.document.createElement("p");
      notice.textContent = language === "bn"
        ? "আপনার WhatsApp মেসেজ প্রস্তুত হচ্ছে…"
        : "Preparing your WhatsApp message…";
      whatsappWindow.document.body.appendChild(notice);
    }
  } catch {
    whatsappWindow = null;
  }

  const whatsappText = encodeURIComponent(
    `New Contact Message\nName: ${name}\nEmail: ${email}\nMessage: ${message}`
  );
  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${whatsappText}`;
  let saved = false;
  try {
    if (!db) throw new Error("Firebase is not configured");
    const signedInUser = await anonymousAuthReady;
    if (!signedInUser) throw new Error("Anonymous sign-in unavailable");
    const limitRef = doc(db, "submissionLimits", `${signedInUser.uid}_contact`);
    const messageRef = doc(collection(db, "messages"));
    await runTransaction(db, async (tx) => {
      const limitSnap = await tx.get(limitRef);
      const lastSubmittedAt = limitSnap.data()?.lastSubmittedAt?.toMillis?.();
      if (Number.isFinite(lastSubmittedAt) && Date.now() - lastSubmittedAt < COOLDOWN_MS) {
        throw new Error("RATE_LIMITED");
      }
      tx.set(limitRef, { formType: "contact", lastSubmittedAt: serverTimestamp() });
      tx.set(messageRef, { name, email, message, createdAt: serverTimestamp(), status: "new" });
    });
    lastContactSubmit = Date.now();
    saved = true;
  } catch (error) {
    console.error(error);
  }

  let whatsappOpened = false;
  if (whatsappWindow && !whatsappWindow.closed) {
    try {
      whatsappWindow.location.replace(whatsappUrl);
      whatsappOpened = true;
    } catch (error) {
      console.warn("Could not redirect the prepared WhatsApp tab:", error);
    }
  }
  setStatus(saved ? (whatsappOpened ? "sent" : "savedFallback") : (whatsappOpened ? "failedOpened" : "failed"));
  if (!whatsappOpened && status) {
    const link = document.createElement("a");
    link.href = whatsappUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = language === "bn" ? "WhatsApp খুলুন ↗" : "Open WhatsApp ↗";
    status.append(document.createTextNode(" "), link);
  }
  form.reset();
  button.disabled = false;
});
// Request-a-service form: reserves an order number (starting at 15) via a Firestore
// transaction, saves the order, then opens a prefilled WhatsApp chat so the visitor
// just has to tap Send. If Firebase isn't reachable the order isn't lost — WhatsApp
// still opens, just without a reserved number.
const WHATSAPP_NUMBER = "8801720041639";
const requestForm = $("#requestForm");
if (requestForm) {
  requestForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (data.get("website")) return; // honeypot
    if (Date.now() - lastRequestSubmit < COOLDOWN_MS) { setReqStatus("cooldown"); return; }
    const service = String(data.get("service") || "").trim();
    const name = String(data.get("name") || "").trim();
    const contact = String(data.get("contact") || "").trim();
    const ownershipConfirmed = data.get("ownershipConfirmed") === "on";
    const validName = /^[\p{L}\p{M}][\p{L}\p{M} .’'-]{1,79}$/u.test(name);
    const digitsOnly = contact.replace(/[\s()-]/g, "");
    const validBangladeshPhone = /^(?:\+?88)?01[3-9]\d{8}$/.test(digitsOnly);
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact);
    let validFacebookLink = false;
    try {
      const url = new URL(contact);
      validFacebookLink = url.protocol === "https:" && /(^|\.)((facebook\.com)|(fb\.com))$/i.test(url.hostname) && url.pathname.length > 1;
    } catch { /* not a URL */ }
    if (!service) return;
    if (!validName) { setReqStatus("invalidName"); return; }
    if (!validBangladeshPhone && !validEmail && !validFacebookLink) { setReqStatus("invalidContact"); return; }
    if (!ownershipConfirmed) { setReqStatus("ownership"); return; }
    lastRequestSubmit = Date.now();
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    lastReqWhatsAppUrl = "";
    setReqStatus("sending");

    // Open a tab during the direct submit gesture so popup blockers do not
    // suppress WhatsApp after the asynchronous Firestore transaction finishes.
    let whatsappWindow = null;
    try {
      whatsappWindow = window.open("about:blank", "_blank");
      if (whatsappWindow) {
        whatsappWindow.opener = null;
        whatsappWindow.document.title = "XNANA | Preparing WhatsApp";
        whatsappWindow.document.body.style.cssText =
          "margin:0;min-height:100vh;display:grid;place-items:center;background:#07110b;color:#dfffe5;font:16px system-ui,sans-serif;text-align:center";
        const notice = whatsappWindow.document.createElement("p");
        notice.textContent = language === "bn"
          ? "আপনার WhatsApp মেসেজ প্রস্তুত হচ্ছে…"
          : "Preparing your WhatsApp message…";
        whatsappWindow.document.body.appendChild(notice);
      }
    } catch {
      whatsappWindow = null;
    }

    let serial = null;
    try {
      if (db) {
        const signedInUser = await anonymousAuthReady;
        if (!signedInUser) throw new Error("Anonymous sign-in unavailable");
        const counterRef = doc(db, "meta", "orderCounter");
        const limitRef = doc(db, "submissionLimits", `${signedInUser.uid}_order`);
        // Save the order, serial, and server-enforced cooldown atomically.
        const orderRef = doc(collection(db, "orders"));
        serial = await runTransaction(db, async (tx) => {
          const limitSnap = await tx.get(limitRef);
          const lastSubmittedAt = limitSnap.data()?.lastSubmittedAt?.toMillis?.();
          if (Number.isFinite(lastSubmittedAt) && Date.now() - lastSubmittedAt < COOLDOWN_MS) {
            throw new Error("RATE_LIMITED");
          }
          const snap = await tx.get(counterRef);
          const current = snap.exists() ? snap.data().next : 15;
          if (!Number.isSafeInteger(current) || current < 15 || current >= Number.MAX_SAFE_INTEGER) {
            throw new Error("The order counter is not a valid safe integer.");
          }
          tx.set(counterRef, {
            next: current + 1,
            lastSerial: current,
            lastOrderId: orderRef.id
          }, { merge: true });
          tx.set(limitRef, { formType: "order", lastSubmittedAt: serverTimestamp() });
          tx.set(orderRef, {
            serial: current,
            service,
            name,
            contact,
            createdAt: serverTimestamp(),
            status: "new"
          });
          return current;
        });
      }
    } catch (error) {
      console.error(error);
      if (error?.message === "RATE_LIMITED") {
        if (whatsappWindow && !whatsappWindow.closed) whatsappWindow.close();
        setReqStatus("cooldown");
        form.reset();
        button.disabled = false;
        return;
      }
      serial = null;
    }
    const orderLabel = serial !== null ? `#${serial}` : "(unsaved)";
    const text = encodeURIComponent(
      `New Service Request ${orderLabel}\nService: ${service}\nName: ${name}\nContact: ${contact}`
    );
    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${text}`;
    let whatsappOpened = false;
    if (whatsappWindow && !whatsappWindow.closed) {
      try {
        whatsappWindow.location.replace(whatsappUrl);
        whatsappOpened = true;
      } catch (error) {
        console.warn("Could not redirect the prepared WhatsApp tab:", error);
      }
    }
    lastReqWhatsAppUrl = whatsappOpened ? "" : whatsappUrl;
    setReqStatus(serial !== null ? "sent" : "failed", serial);
    form.reset();
    button.disabled = false;
  });
}

// Public content loader: certificates, daily updates and extra work-sample videos
// published from the admin dashboard. Quietly does nothing if Firebase isn't
// configured yet or a collection is empty — the static placeholders stay as-is.
(async () => {
  if (!db) {
    const bengali = document.documentElement.lang === "bn";
    const imageList = $("#publicImageGallery");
    const videoList = $("#publicVideoGallery");
    if (imageList) imageList.textContent = bengali
      ? "গ্যালারি লোড করা যাচ্ছে না। Firebase সেটআপ পরীক্ষা করে আবার চেষ্টা করুন।"
      : "Gallery is unavailable. Check the site connection and Firebase setup, then try again.";
    if (videoList) videoList.textContent = bengali
      ? "ভিডিও গ্যালারি লোড করা যাচ্ছে না। পরে আবার চেষ্টা করুন।"
      : "Video gallery is unavailable. Please try again later.";
    return;
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));


  const containsBanglaText = value => /[\u0980-\u09FF]/.test(String(value || ""));
  const localizedContentValues = (item, field) => {
    const source = item || {};
    const enKey = field + "En";
    const bnKey = field + "Bn";
    const hasEnglishField = Object.prototype.hasOwnProperty.call(source, enKey);
    const hasBanglaField = Object.prototype.hasOwnProperty.call(source, bnKey);
    const legacy = String(source[field] ?? "").trim();
    let en = hasEnglishField ? String(source[enKey] || "").trim() : "";
    let bn = hasBanglaField ? String(source[bnKey] || "").trim() : "";

    // Older records have only one generic field. Detect its script rather than
    // copying the same text into both languages.
    if (!hasEnglishField && !hasBanglaField && legacy) {
      if (containsBanglaText(legacy)) bn = legacy;
      else en = legacy;
    } else if (!hasEnglishField && legacy && legacy !== bn) {
      if (containsBanglaText(legacy)) { if (!bn) bn = legacy; }
      else en = legacy;
    } else if (!hasBanglaField && legacy && legacy !== en) {
      if (containsBanglaText(legacy)) bn = legacy;
      else if (!en) en = legacy;
    }
    return { en, bn };
  };
  const localizedContentText = (item, field, locale = language) => {
    const values = localizedContentValues(item, field);
    return locale === "bn" ? values.bn : values.en;
  };
  const safeDescriptionHtml = value => {
    const parsed = new DOMParser().parseFromString(String(value || ""), "text/html");
    const allowed = new Set(["B","STRONG","U","I","EM","BR","P","DIV","UL","OL","LI"]);
    const walk = node => [...node.childNodes].forEach(child => {
      if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child);
        if (!allowed.has(child.tagName)) child.replaceWith(...child.childNodes);
        else {
          [...child.attributes].forEach(attr => child.removeAttribute(attr.name));
          if (child.tagName === "DIV") { const p = document.createElement("p"); p.innerHTML = child.innerHTML; child.replaceWith(p); }
        }
      } else if (child.nodeType !== Node.TEXT_NODE) child.remove();
    });
    walk(parsed.body);
    return parsed.body.innerHTML;
  };
  const makeLocalizedContentNode = (tagName, item, field) => {
    const node = document.createElement(tagName);
    const values = localizedContentValues(item, field);
    node.dataset.localizedContentEn = values.en;
    node.dataset.localizedContentBn = values.bn;
    const content = language === "bn" ? values.bn : values.en;
    node.innerHTML = safeDescriptionHtml(content);
    return node;
  };
  document.addEventListener("site-language-change", () => {
    document.querySelectorAll("[data-localized-content-en][data-localized-content-bn]").forEach(node => {
      const content = language === "bn" ? node.dataset.localizedContentBn : node.dataset.localizedContentEn;
      if (node.classList.contains("feed-description") || node.classList.contains("feed-title") || node.classList.contains("order-guide-video-title")) node.innerHTML = safeDescriptionHtml(content);
      else node.textContent = content;
    });
  });

  const setOptionalSection = (id, visible) => {
    const section = document.getElementById(id);
    if (section) section.hidden = !visible;
    document.querySelectorAll('nav a[href="#' + id + '"]').forEach(link => { link.hidden = !visible; });
  };

  try {
    const grid = $("#certificatesGrid"), empty = $("#certificatesEmpty");
    const snap = await getDocs(query(collection(db, "certificates"), where("published", "==", true)));
    if (!snap.empty) {
      const certificateDocs = snap.docs.filter(d => {
        const item = d.data();
        const title = [item.title, item.titleEn, item.titleBn].filter(Boolean).join(" ").trim().toLowerCase();
        return title !== "test 1" && title !== "test1" && !!item.imageUrl;
      }).sort((a, b) => {
        const at = a.data().createdAt?.toMillis?.() || 0;
        const bt = b.data().createdAt?.toMillis?.() || 0;
        return bt - at;
      });
      if (!certificateDocs.length) {
        setOptionalSection("certificates", false);
      } else {
        empty?.remove();
        setOptionalSection("certificates", true);
      }
      certificateDocs.forEach((d) => {
        const c = d.data();
        const card = document.createElement("article");
        card.className = "certificate-card";
        const certificateTitle = localizedContentText(c, "title") || (language === "bn" ? "সার্টিফিকেট" : "Certificate");
        card.innerHTML = c.imageUrl
          ? `<button class="certificate-zoom public-gallery-zoom" type="button" aria-haspopup="dialog" aria-controls="publicGalleryLightbox" aria-label="${esc((language === "bn" ? "সার্টিফিকেট বড় করে দেখুন: " : "View certificate: ") + certificateTitle)}"><img src="${esc(c.imageUrl)}" alt="${esc(certificateTitle)}" loading="lazy"></button>`
          : "";
        grid.appendChild(card);
      });
    } else {
      setOptionalSection("certificates", false);
    }
  } catch (error) {
    console.error("Certificate content could not be loaded:", error);
    setOptionalSection("certificates", false);
  }

  // Reaction controls are shared by Daily Updates and Blog posts.
  const reactionTypes = [
    { key: "like", icon: "👍", label: { en: "Like", bn: "পছন্দ" } },
    { key: "love", icon: "❤️", label: { en: "Love", bn: "ভালোবাসা" } },
    { key: "wow", icon: "😮", label: { en: "Wow", bn: "অবাক" } },
    { key: "sad", icon: "😢", label: { en: "Sad", bn: "দুঃখ" } },
    { key: "angry", icon: "😡", label: { en: "Angry", bn: "রাগ" } }
  ];
  const attachReactions = async (container, postId) => {
    const bar = document.createElement("div");
    bar.className = "reaction-bar";
    bar.setAttribute("aria-label", language === "bn" ? "পোস্টে প্রতিক্রিয়া" : "Post reactions");
    const counts = Object.fromEntries(reactionTypes.map(r => [r.key, 0]));
    let mine = null;
    await anonymousAuthReady;
    const reactionQuery = query(collection(db, "reactions"), where("postId", "==", postId));
    try {
      const snap = await getDocs(reactionQuery);
      snap.forEach((item) => {
        const data = item.data();
        if (counts[data.reaction] !== undefined) counts[data.reaction] += 1;
        if (auth?.currentUser && data.userId === auth.currentUser.uid) mine = data.reaction;
      });
    } catch (error) {
      console.error("Could not load reactions:", error);
      const showUnavailable = () => {
        bar.innerHTML = "";
        const note = document.createElement("span");
        note.className = "reaction-note";
        note.textContent = language === "bn" ? "প্রতিক্রিয়া লোড করা যায়নি" : "Reactions unavailable";
        bar.appendChild(note);
      };
      showUnavailable();
      document.addEventListener("site-language-change", showUnavailable);
      container.appendChild(bar);
      return;
    }
    const paint = () => {
      bar.innerHTML = "";
      reactionTypes.forEach((r) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "reaction-btn" + (mine === r.key ? " is-active" : "");
        button.setAttribute("aria-pressed", String(mine === r.key));
        button.setAttribute("aria-label", `${r.label[language]}: ${localizedDigits(counts[r.key])}`);
        button.innerHTML = `<span>${r.icon}</span><span>${localizedDigits(counts[r.key])}</span>`;
        button.addEventListener("click", async () => {
          if (button.disabled) return;
          button.disabled = true;
          try {
            if (!auth.currentUser) await signInAnonymously(auth);
            const uid = auth.currentUser.uid;
            const ref = doc(db, "reactions", `${postId}_${uid}`);
            const previous = mine;
            if (previous === r.key) return;
            await setDoc(ref, { postId, userId: uid, reaction: r.key, updatedAt: serverTimestamp() });
            if (previous && counts[previous] > 0) counts[previous] -= 1;
            counts[r.key] += 1;
            mine = r.key;
            paint();
          } catch (error) {
            console.error("Reaction failed:", error);
            bar.dataset.error = "true";
            button.title = language === "bn" ? "প্রতিক্রিয়া সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" : "Could not save reaction. Please try again.";
          } finally {
            button.disabled = false;
          }
        });
        bar.appendChild(button);
      });
    };
    paint();
    document.addEventListener("site-language-change", paint);
    container.appendChild(bar);
  };

  const appendExpandableDescription = (card, record) => {
    const hasDescription = localizedContentText(record, "description", "en") || localizedContentText(record, "description", "bn");
    if (!hasDescription) return;
    const description = makeLocalizedContentNode("p", record, "description");
    description.classList.add("feed-description");
    card.appendChild(description);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "feed-read-more";
    const paintLabel = () => {
      const expanded = description.classList.contains("is-expanded");
      const bn = document.documentElement.lang === "bn";
      button.textContent = expanded ? (bn ? "কম দেখুন −" : "Read less −") : (bn ? "আরও পড়ুন +" : "Read more +");
      button.setAttribute("aria-expanded", String(expanded));
      if (!expanded) button.hidden = description.scrollHeight <= description.clientHeight + 2;
    };
    button.addEventListener("click", () => {
      description.classList.toggle("is-expanded");
      paintLabel();
    });
    document.addEventListener("site-language-change", paintLabel);
    card.appendChild(button);
    requestAnimationFrame(paintLabel);
    window.addEventListener("resize", paintLabel, { passive: true });
  };

  try {
    const list = $("#updatesList"), empty = $("#updatesEmpty");
    const snap = await getDocs(query(collection(db, "updates"), where("published", "==", true)));
    if (!snap.empty) {
      empty?.remove();
      const bangladeshDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      const updateDocs = snap.docs.filter(d => {
        const item = d.data();
        if (item.isOffer !== true) return true;
        return Boolean(item.startDate && item.endDate && item.startDate <= bangladeshDate && item.endDate >= bangladeshDate);
      }).sort((a, b) => (b.data().createdAt?.toMillis?.() || 0) - (a.data().createdAt?.toMillis?.() || 0)).slice(0, 10);
      for (const d of updateDocs) {
        const u = d.data();
        const updateDate = u.createdAt && u.createdAt.toDate ? u.createdAt.toDate() : null;
        const when = localizedDate(updateDate);
        const item = document.createElement("article");
        item.className = "update-item";
        item.innerHTML = `${when ? `<time data-localized-date="${updateDate.getTime()}">${esc(when)}</time>` : ""}${u.imageUrl ? `<img class="feed-image" src="${esc(u.imageUrl)}" alt="${esc((language === "bn" ? "সংবাদের ছবি" : "News image") + (localizedContentText(u, "title") ? ": " + localizedContentText(u, "title") : ""))}" loading="lazy">` : ""}`;
        if (u.isOffer === true && Number.isInteger(u.discountPercent)) {
          const offerBadge = document.createElement("strong");
          offerBadge.className = "public-offer-badge";
          offerBadge.textContent = `${u.discountPercent}% OFF`;
          item.appendChild(offerBadge);
          const validity = document.createElement("small");
          validity.className = "public-offer-validity";
          validity.textContent = language === "bn" ? `অফার শেষ: ${u.endDate}` : `Offer valid through: ${u.endDate}`;
          item.appendChild(validity);
        }
        item.appendChild(makeLocalizedContentNode("h3", u, "title"));
        appendExpandableDescription(item, u);
        list.appendChild(item);
        await attachReactions(item, d.id);
      }
    }
  } catch (error) { console.error(error); }

  try {
    const grid = $("#blogPostsGrid"), empty = $("#blogPostsEmpty");
    const snap = await getDocs(query(collection(db, "posts"), where("published", "==", true)));
    if (!snap.empty) {
      empty?.remove();
      const postDocs = snap.docs.filter(d => {
        const item = d.data();
        const title = [item.title, item.titleEn, item.titleBn].filter(Boolean).join(" ").trim().toLowerCase();
        return title !== "test 1" && title !== "test1";
      }).sort((a, b) => (b.data().createdAt?.toMillis?.() || 0) - (a.data().createdAt?.toMillis?.() || 0)).slice(0, 20);
      if (!postDocs.length) setOptionalSection("blog", false);
      else setOptionalSection("blog", true);
      for (const d of postDocs) {
        const post = d.data();
        const card = document.createElement("article");
        card.className = "blog-post-card";
        const postDate = post.createdAt?.toDate ? post.createdAt.toDate() : null;
        card.innerHTML = `<time${postDate ? ` data-localized-date="${postDate.getTime()}"` : ""}>${postDate ? esc(localizedDate(postDate)) : ""}</time>${post.imageUrl ? `<img class="feed-image" src="${esc(post.imageUrl)}" alt="${esc((language === "bn" ? "ব্লগের ছবি" : "Blog image") + (localizedContentText(post, "title") ? ": " + localizedContentText(post, "title") : ""))}" loading="lazy">` : ""}`;
        card.appendChild(makeLocalizedContentNode("h3", post, "title"));
        appendExpandableDescription(card, post);
        grid.appendChild(card);
        await attachReactions(card, d.id);
      }
    } else {
      setOptionalSection("blog", false);
    }
  } catch (error) {
    console.error("Could not load blog posts:", error);
    setOptionalSection("blog", false);
  }

  try {
    const grid = document.querySelector(".work-grid");
    const snap = await getDocs(query(collection(db, "videos"), where("published", "==", true)));
    if (grid && !snap.empty) {
      let n = grid.querySelectorAll(".work-card").length;
      const videoDocs = snap.docs.sort((a, b) => (b.data().createdAt?.toMillis?.() || 0) - (a.data().createdAt?.toMillis?.() || 0));
      const orderGuide = videoDocs.find(d => d.data().orderGuide === true && d.data().mediaType === "video/mp4" && /^https:\/\//i.test(d.data().url || ""));
      const playerHost = document.querySelector("#orderGuideMedia");
      if (playerHost) {
        playerHost.replaceChildren();
        if (orderGuide) {
          const guide = orderGuide.data();
          const titleNode = makeLocalizedContentNode("h3", guide, "title");
          titleNode.dataset.localizedContentEn = "How to Order";
          titleNode.dataset.localizedContentBn = "অর্ডার করবেন যেভাবে";
          titleNode.textContent = language === "bn" ? "অর্ডার করবেন যেভাবে" : "How to Order";
          titleNode.className = "order-guide-video-title";
          const format = guide.titleFormat || {};
          titleNode.style.fontWeight = format.bold === false ? "500" : "700";
          titleNode.style.textDecoration = format.underline ? "underline" : "none";
          titleNode.style.fontStyle = format.italic ? "italic" : "normal";
          const player = document.createElement("video");
          player.className = "order-guide-video";
          player.controls = true;
          player.playsInline = true;
          player.preload = "metadata";
          player.setAttribute("controlsList", "nodownload");
          player.setAttribute("aria-label", language === "bn" ? "অর্ডার করার নির্দেশিকা ভিডিও" : "How to order tutorial video");
          const source = document.createElement("source");
          source.src = guide.url;
          source.type = "video/mp4";
          player.appendChild(source);
          playerHost.append(titleNode, player);
        }
      }
      videoDocs.forEach((d) => {
        const v = d.data(); if (!v.url || v.orderGuide === true) return;
        n += 1;
        const a = document.createElement("a");
        a.className = "work-card"; a.href = v.url; a.target = "_blank"; a.rel = "noopener noreferrer";
        a.innerHTML = `<span class="work-num">${localizedDigits(String(n).padStart(2, "0"))}</span><span class="work-open">${language === "bn" ? "ভিডিও খুলুন ↗" : "Open video ↗"}</span>`;
        const videoTitle = makeLocalizedContentNode("h3", v, "title");
        if (!videoTitle.textContent) videoTitle.textContent = language === "bn" ? "দেখুন" : "Watch";
        a.insertBefore(videoTitle, a.querySelector(".work-open"));
        grid.appendChild(a);
      });
    }
  } catch (error) { console.error(error); }

  // Public Media Gallery: show every published image and video in separate,
  // chronological, single-column lists. Drafts remain hidden by Firestore rules.
  const sortNewest = (a, b) => {
    const at = a.data.createdAt && a.data.createdAt.toMillis ? a.data.createdAt.toMillis() : 0;
    const bt = b.data.createdAt && b.data.createdAt.toMillis ? b.data.createdAt.toMillis() : 0;
    return bt - at;
  };
  const imageList = $("#publicImageGallery");
  const imageCount = $("#publicImageCount");
  const videoList = $("#publicVideoGallery");
  const videoCount = $("#publicVideoCount");
  const gallerySearch = $("#publicGallerySearch");
  const galleryType = $("#publicGalleryType");
  let allGalleryImages = [];
  let imageGalleryLoadIssue = false;
  let videoGalleryLoadIssue = false;

  const galleryMessages = () => {
    const bn = document.documentElement.lang === "bn";
    return bn ? {
      emptyImages: "এখনো কোনো প্রকাশিত ছবি নেই। নতুন ছবি প্রকাশ করলে এখানে দেখা যাবে।",
      errorImages: "ছবিগুলো লোড করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে পেজটি রিফ্রেশ করুন।",
      partialImages: "গ্যালারির কিছু ছবি লোড হয়নি। তাই কয়েকটি ছবি এখানে নাও দেখা যেতে পারে।",
      noImageMatches: "আপনার সার্চ বা ফিল্টারের সঙ্গে মেলে এমন কোনো ছবি পাওয়া যায়নি।",
      emptyVideos: "এখনো কোনো প্রকাশিত ভিডিও নেই। নতুন ভিডিও প্রকাশ করলে এখানে দেখা যাবে।",
      errorVideos: "ভিডিওগুলো লোড করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে পেজটি রিফ্রেশ করুন।",
      noVideoMatches: "আপনার সার্চ বা ফিল্টারের সঙ্গে মেলে এমন কোনো ভিডিও পাওয়া যায়নি।",
      viewPhoto: "বড় করে দেখুন: ",
      closePhotoPreview: "ছবির Preview বন্ধ করুন",
      previewVideo: "ভিডিও Preview দেখুন: ",
      closeVideoPreview: "ভিডিও Preview বন্ধ করুন",
      brokenImage: "এই ছবিটি এখন দেখানো যাচ্ছে না। পরে আবার চেষ্টা করুন।",
      videoPreviewFallback: "Preview কাজ না করলে মূল ভিডিওটি খুলে দেখুন:",
      videoPreviewError: "ভিডিও Preview লোড হয়নি। মূল ভিডিওটি খুলে দেখুন:",
      openOriginalVideo: "মূল ভিডিও খুলুন ↗"
    } : {
      emptyImages: "No published photos yet. New photos will appear here after they are published.",
      errorImages: "Photos could not be loaded. Check your connection and refresh the page.",
      partialImages: "Some photos may be missing because part of the gallery could not be loaded.",
      noImageMatches: "No photos match your search or filter.",
      emptyVideos: "No published videos yet. New videos will appear here after they are published.",
      errorVideos: "Videos could not be loaded. Check your connection and refresh the page.",
      noVideoMatches: "No videos match your search or filter.",
      viewPhoto: "View full-size photo: ",
      closePhotoPreview: "Close photo preview",
      previewVideo: "Preview video: ",
      closeVideoPreview: "Close video preview",
      brokenImage: "This photo is unavailable right now. Please try again later.",
      videoPreviewFallback: "If the preview does not work, open the original video:",
      videoPreviewError: "The video preview could not load. Open the original video:",
      openOriginalVideo: "Open original video ↗"
    };
  };
  const makeGalleryState = (kind, message) => {
    const state = document.createElement("p");
    state.className = "gallery-state is-" + kind;
    state.setAttribute("role", kind === "error" ? "alert" : "status");
    state.textContent = message;
    return state;
  };

  const galleryLightbox = $("#publicGalleryLightbox");
  const galleryLightboxImage = $("#publicGalleryLightboxImage");
  const galleryLightboxTitle = $("#publicGalleryLightboxTitle");
  const closeGalleryLightbox = $("#closePublicGalleryLightbox");

  imageList.addEventListener("click", (event) => {
    const trigger = event.target.closest(".public-gallery-zoom");
    if (!trigger || trigger.disabled) return;
    const image = trigger.querySelector("img");
    if (!image || !galleryLightbox || !galleryLightboxImage) return;
    galleryLightbox._opener = trigger;
    galleryLightboxImage.src = image.currentSrc || image.src;
    galleryLightboxImage.alt = image.alt;
    galleryLightboxTitle.textContent = image.alt || (language === "bn" ? "গ্যালারির ছবি" : "Gallery photo");
    closeGalleryLightbox.setAttribute("aria-label", galleryMessages().closePhotoPreview);
    galleryLightbox.showModal();
    closeGalleryLightbox.focus();
  });

  $("#certificatesGrid")?.addEventListener("click", (event) => {
    const trigger = event.target.closest(".certificate-zoom");
    if (!trigger || trigger.disabled) return;
    const image = trigger.querySelector("img");
    if (!image || !galleryLightbox || !galleryLightboxImage) return;
    galleryLightbox._opener = trigger;
    galleryLightboxImage.src = image.currentSrc || image.src;
    galleryLightboxImage.alt = image.alt;
    galleryLightboxTitle.textContent = image.alt || (language === "bn" ? "সার্টিফিকেট" : "Certificate");
    closeGalleryLightbox.setAttribute("aria-label", galleryMessages().closePhotoPreview);
    galleryLightbox.showModal();
    closeGalleryLightbox.focus();
  });

  closeGalleryLightbox?.addEventListener("click", () => galleryLightbox.close());
  galleryLightbox?.addEventListener("click", (event) => {
    if (event.target === galleryLightbox) galleryLightbox.close();
  });
  galleryLightbox?.addEventListener("close", () => {
    galleryLightboxImage.removeAttribute("src");
    if (galleryLightbox._opener?.isConnected) galleryLightbox._opener.focus();
    galleryLightbox._opener = null;
  });

  const renderPublicGalleryImages = () => {
    const term = (gallerySearch?.value || "").trim().toLocaleLowerCase();
    const type = galleryType?.value || "all";
    const filtered = allGalleryImages.filter(row => {
      if (type !== "all" && row.type !== type) return false;
      const searchable = [
        localizedContentText(row.data, "title", "en"),
        localizedContentText(row.data, "title", "bn"),
        localizedContentText(row.data, "description", "en"),
        localizedContentText(row.data, "description", "bn")
      ].join(" ").toLocaleLowerCase();
      return !term || searchable.includes(term);
    });
    const bn = document.documentElement.lang === "bn";
    imageCount.textContent = bn
      ? localizedDigits(filtered.length) + " / " + localizedDigits(allGalleryImages.length) + "টি ছবি"
      : filtered.length + " / " + allGalleryImages.length + (allGalleryImages.length === 1 ? " image" : " images");
    imageList.innerHTML = "";
    const messages = galleryMessages();
    if (!allGalleryImages.length) {
      imageList.appendChild(makeGalleryState(imageGalleryLoadIssue ? "error" : "empty",
        imageGalleryLoadIssue ? messages.errorImages : messages.emptyImages));
      return;
    }
    if (imageGalleryLoadIssue) imageList.appendChild(makeGalleryState("warning", messages.partialImages));
    if (!filtered.length) {
      imageList.appendChild(makeGalleryState("empty", messages.noImageMatches));
      return;
    }
    filtered.forEach((row, index) => {
      const item = document.createElement("article");
      item.className = "public-gallery-item";
      const labelMap = language === "bn" ? {gallery:"গ্যালারি"} : {gallery:"Gallery"};
      const label = labelMap[row.type] || (language === "bn" ? "ছবি" : "Photo");
      const photoTitle = localizedContentText(row.data, "title") || (language === "bn" ? "আপলোড করা ছবি" : "Uploaded photo");
      const photoDescription = localizedContentText(row.data, "description");
      item.innerHTML =
        '<div class="public-gallery-image-wrap">' +
          '<button class="public-gallery-zoom" type="button" aria-haspopup="dialog" aria-controls="publicGalleryLightbox" aria-label="' + esc(galleryMessages().viewPhoto + photoTitle) + '">' +
            '<img src="' + esc(row.data.imageUrl) + '" alt="' + esc(photoTitle) + '" loading="lazy">' +
          '</button>' +
        '</div>';
      const photoButton = item.querySelector(".public-gallery-zoom");
      const photo = photoButton?.querySelector("img");
      photo?.addEventListener("error", () => {
        if (!photoButton || photoButton.dataset.failed === "true") return;
        photoButton.dataset.failed = "true";
        photoButton.disabled = true;
        photoButton.classList.add("is-broken");
        const fallback = document.createElement("span");
        fallback.className = "public-gallery-image-fallback";
        const icon = document.createElement("span");
        icon.className = "public-gallery-image-fallback-icon";
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = "▧";
        const message = document.createElement("span");
        message.textContent = galleryMessages().brokenImage;
        fallback.append(icon, message);
        photoButton.replaceChildren(fallback);
        photoButton.setAttribute("aria-label", galleryMessages().brokenImage);
      });
      imageList.appendChild(item);
    });
  };
  gallerySearch?.addEventListener("input", renderPublicGalleryImages);
  galleryType?.addEventListener("change", renderPublicGalleryImages);

  try {
    const imageCollections = ["gallery"];
    const imageResults = await Promise.all(imageCollections.map(async (type) => {
      try {
        const snap = await getDocs(query(collection(db, type), where("published", "==", true)));
        return { rows: snap.docs.map(d => ({ id: d.id, type, data: d.data() })), failed: false };
      } catch (error) {
        console.error("Gallery could not load " + type, error);
        return { rows: [], failed: true };
      }
    }));
    imageGalleryLoadIssue = imageResults.some(result => result.failed);
    allGalleryImages = imageResults.flatMap(result => result.rows)
      .filter(row => {
        const item = row.data;
        const title = [item.title, item.titleEn, item.titleBn].filter(Boolean).join(" ").trim().toLowerCase();
        return title !== "test 1" && title !== "test1" &&
          typeof item.imageUrl === "string" && /^https:\/\//i.test(item.imageUrl);
      })
      .sort(sortNewest);
    renderPublicGalleryImages();
  } catch (error) {
    console.error("Public photo gallery failed:", error);
    imageGalleryLoadIssue = true;
    renderPublicGalleryImages();
  }

  const getVideoEmbedUrl = rawUrl => {
    try {
      const url = new URL(rawUrl);
      if (url.protocol !== "https:") return "";
      let host = url.hostname.toLowerCase();
      if (host.startsWith("www.")) host = host.slice(4);
      if (host === "youtu.be") {
        const id = url.pathname.split("/").filter(Boolean)[0] || "";
        return /^[A-Za-z0-9_-]{11}$/.test(id) ? "https://www.youtube-nocookie.com/embed/" + id : "";
      }
      if (["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(host)) {
        const parts = url.pathname.split("/").filter(Boolean);
        const id = url.searchParams.get("v") || (["embed", "shorts", "live"].includes(parts[0]) ? parts[1] : "");
        return /^[A-Za-z0-9_-]{11}$/.test(id || "") ? "https://www.youtube-nocookie.com/embed/" + id : "";
      }
      if (host === "vimeo.com" || host === "player.vimeo.com") {
        const id = url.pathname.split("/").filter(Boolean).find(part => /^\d+$/.test(part));
        return id ? "https://player.vimeo.com/video/" + id : "";
      }
      if (host === "drive.google.com") {
        const parts = url.pathname.split("/").filter(Boolean);
        const fileIndex = parts.indexOf("file");
        const id = (fileIndex >= 0 && parts[fileIndex + 1] === "d" ? parts[fileIndex + 2] : "") || url.searchParams.get("id");
        return id && /^[A-Za-z0-9_-]{10,}$/.test(id) ? "https://drive.google.com/file/d/" + id + "/preview" : "";
      }
    } catch {}
    return "";
  };

  let videoPreviewDialog = null;
  const openVideoPreview = (embedUrl, title, originalUrl, isDirectMedia = false) => {
    if (!videoPreviewDialog) {
      videoPreviewDialog = document.createElement("dialog");
      videoPreviewDialog.className = "public-video-dialog";
      videoPreviewDialog.id = "publicVideoPreviewDialog";
      videoPreviewDialog.setAttribute("aria-modal", "true");
      const head = document.createElement("div");
      head.className = "public-video-dialog-head";
      const heading = document.createElement("h3");
      const close = document.createElement("button");
      close.className = "public-video-dialog-close";
      close.type = "button";
      close.setAttribute("aria-label", galleryMessages().closeVideoPreview);
      close.textContent = "×";
      const frame = document.createElement("iframe");
      frame.className = "public-video-frame";
      frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      const nativeVideo = document.createElement("video");
      nativeVideo.className = "public-video-native";
      nativeVideo.controls = true;
      nativeVideo.playsInline = true;
      nativeVideo.preload = "metadata";
      nativeVideo.setAttribute("aria-label", "Video player");
      const fallback = document.createElement("div");
      fallback.className = "public-video-fallback";
      const fallbackMessage = document.createElement("span");
      const fallbackLink = document.createElement("a");
      fallbackLink.target = "_blank";
      fallbackLink.rel = "noopener noreferrer";
      fallback.append(fallbackMessage, fallbackLink);
      fallback.setAttribute("aria-live", "polite");
      heading.id = "publicVideoPreviewTitle";
      videoPreviewDialog.setAttribute("aria-labelledby", heading.id);
      head.append(heading, close);
      videoPreviewDialog.append(head, frame, nativeVideo, fallback);
      document.body.appendChild(videoPreviewDialog);
      close.addEventListener("click", () => videoPreviewDialog.close());
      videoPreviewDialog.addEventListener("click", event => {
        if (event.target === videoPreviewDialog) videoPreviewDialog.close();
      });
      nativeVideo.addEventListener("error", () => {
        fallback.classList.add("is-error");
        fallbackMessage.textContent = galleryMessages().videoPreviewError;
      });
      frame.addEventListener("error", () => {
        fallback.classList.add("is-error");
        fallbackMessage.textContent = galleryMessages().videoPreviewError;
      });
      videoPreviewDialog.addEventListener("close", () => {
        frame.src = "about:blank";
        nativeVideo.pause();
        nativeVideo.removeAttribute("src");
        nativeVideo.load();
        heading.textContent = "";
        fallback.classList.remove("is-error");
        if (videoPreviewDialog._opener?.isConnected) videoPreviewDialog._opener.focus();
        videoPreviewDialog._opener = null;
      });
      videoPreviewDialog._heading = heading;
      videoPreviewDialog._frame = frame;
      videoPreviewDialog._nativeVideo = nativeVideo;
      videoPreviewDialog._fallback = fallback;
      videoPreviewDialog._fallbackMessage = fallbackMessage;
      videoPreviewDialog._fallbackLink = fallbackLink;
    }
    videoPreviewDialog._opener = document.activeElement;
    videoPreviewDialog._heading.textContent = title;
    videoPreviewDialog._fallback.classList.remove("is-error");
    videoPreviewDialog._fallbackMessage.textContent = galleryMessages().videoPreviewFallback;
    videoPreviewDialog._fallbackLink.href = originalUrl;
    videoPreviewDialog._fallbackLink.textContent = galleryMessages().openOriginalVideo;
    if (isDirectMedia) {
      videoPreviewDialog._frame.src = "about:blank";
      videoPreviewDialog._frame.hidden = true;
      videoPreviewDialog._nativeVideo.hidden = false;
      videoPreviewDialog._nativeVideo.src = embedUrl;
      videoPreviewDialog._nativeVideo.play().catch(() => {});
    } else {
      videoPreviewDialog._nativeVideo.pause();
      videoPreviewDialog._nativeVideo.removeAttribute("src");
      videoPreviewDialog._nativeVideo.load();
      videoPreviewDialog._nativeVideo.hidden = true;
      videoPreviewDialog._frame.hidden = false;
      videoPreviewDialog._frame.src = embedUrl;
      videoPreviewDialog._frame.title = title;
      videoPreviewDialog._frame.setAttribute("title", galleryMessages().previewVideo + title);
    }
    videoPreviewDialog.querySelector(".public-video-dialog-close").setAttribute("aria-label", galleryMessages().closeVideoPreview);
    videoPreviewDialog.showModal();
    videoPreviewDialog.querySelector(".public-video-dialog-close").focus();
  };

  const getVideoThumbnail = (rawUrl, customThumbnail = "") => {
    if (customThumbnail && /^https:\/\//i.test(customThumbnail)) return customThumbnail;
    try {
      const url = new URL(rawUrl);
      const host = url.hostname.toLowerCase().replace(/^www\./, "");
      let id = "";
      if (host === "youtu.be") id = url.pathname.split("/").filter(Boolean)[0] || "";
      if (["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(host)) {
        const parts = url.pathname.split("/").filter(Boolean);
        id = url.searchParams.get("v") || (["embed", "shorts", "live"].includes(parts[0]) ? parts[1] : "");
      }
      if (/^[A-Za-z0-9_-]{11}$/.test(id)) return "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg";
      if (host === "drive.google.com") {
        const parts = url.pathname.split("/").filter(Boolean);
        const fileIndex = parts.indexOf("file");
        id = (fileIndex >= 0 && parts[fileIndex + 1] === "d" ? parts[fileIndex + 2] : "") || url.searchParams.get("id") || "";
        if (/^[A-Za-z0-9_-]{10,}$/.test(id)) return "https://drive.google.com/thumbnail?id=" + encodeURIComponent(id) + "&sz=w1280";
      }
    } catch {}
    return "";
  };

  const isDirectVideoUrl = rawUrl => /\.(mp4|webm|ogg|mov|m4v)(?:$|[?#])/i.test(rawUrl || "");
const videoSearch = $("#publicVideoSearch");
  const videoSourceFilter = $("#publicVideoSource");
  let allGalleryVideos = [];
  const getVideoSource = rawUrl => {
    try {
      const host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, "");
      if (["youtube.com", "m.youtube.com", "youtube-nocookie.com", "youtu.be"].includes(host)) return "youtube";
      if (["vimeo.com", "player.vimeo.com"].includes(host)) return "vimeo";
      if (host === "drive.google.com") return "drive";
    } catch {}
    return "other";
  };
  const renderPublicGalleryVideos = () => {
    const term = (videoSearch?.value || "").trim().toLocaleLowerCase();
    const source = videoSourceFilter?.value || "all";
    const filtered = allGalleryVideos.filter(row => {
      if (source !== "all" && getVideoSource(row.data.url) !== source) return false;
      const searchable = [
        localizedContentText(row.data, "title", "en"),
        localizedContentText(row.data, "title", "bn"),
        localizedContentText(row.data, "description", "en"),
        localizedContentText(row.data, "description", "bn")
      ].join(" ").toLocaleLowerCase();
      return !term || searchable.includes(term);
    });
    const bn = document.documentElement.lang === "bn";
    videoCount.textContent = bn
      ? localizedDigits(filtered.length) + " / " + localizedDigits(allGalleryVideos.length) + "টি ভিডিও"
      : filtered.length + " / " + allGalleryVideos.length + (allGalleryVideos.length === 1 ? " video" : " videos");
    videoList.innerHTML = "";
    const messages = galleryMessages();
    if (!allGalleryVideos.length) {
      videoList.appendChild(makeGalleryState(videoGalleryLoadIssue ? "error" : "empty",
        videoGalleryLoadIssue ? messages.errorVideos : messages.emptyVideos));
      return;
    }
    if (!filtered.length) {
      videoList.appendChild(makeGalleryState("empty", messages.noVideoMatches));
      return;
    }
    filtered.forEach((row, index) => {
      const item = document.createElement("article");
      item.className = "public-gallery-video";
      item.dataset.source = getVideoSource(row.data.url);
      const title = localizedContentText(row.data, "title") || (bn ? "নামহীন ভিডিও" : "Untitled video");
      const videoDescription = localizedContentText(row.data, "description");
      const embedUrl = getVideoEmbedUrl(row.data.url);
      const directMedia = isDirectVideoUrl(row.data.url);
      const playableUrl = directMedia ? row.data.url : embedUrl;
      const sourceKey = getVideoSource(row.data.url);
      const sourceLabel = (bn
        ? {youtube:"YouTube",vimeo:"Vimeo",drive:"Google Drive",other:"অন্যান্য উৎস"}
        : {youtube:"YouTube",vimeo:"Vimeo",drive:"Google Drive",other:"Other source"})[sourceKey];
      const thumbnail = getVideoThumbnail(row.data.url, row.data.thumbnailUrl || "");
      let mediaElement;
      if (directMedia) {
        mediaElement = document.createElement("video");
        mediaElement.className = "public-video-feed-player";
        mediaElement.src = row.data.url;
        mediaElement.controls = true;
        mediaElement.playsInline = true;
        mediaElement.preload = "metadata";
        mediaElement.setAttribute("aria-label", title);
        if (thumbnail) mediaElement.poster = thumbnail;
        mediaElement.addEventListener("play", () => item.classList.add("is-playing"));
        mediaElement.addEventListener("pause", () => item.classList.remove("is-playing"));
        mediaElement.addEventListener("ended", () => {
          // Follow the actual mixed feed order, not just the next native player.
          const nextItem = item.nextElementSibling;
          if (!nextItem?.classList.contains("public-gallery-video")) return;
          nextItem.scrollIntoView({ behavior: "smooth", block: "center" });
          const nextPlayer = nextItem.querySelector(".public-video-feed-player");
          if (nextPlayer) {
            nextPlayer.play().catch(() => nextPlayer.focus({ preventScroll: true }));
            return;
          }
          // External providers need a fresh visitor gesture; bring their Play control into focus.
          const nextPlayControl = nextItem.querySelector(".public-video-thumbnail:not(:disabled), .public-gallery-video-actions button");
          nextPlayControl?.focus({ preventScroll: true });
        });
      } else {
        mediaElement = document.createElement("button");
        mediaElement.className = "public-video-thumbnail";
        mediaElement.type = "button";
        mediaElement.setAttribute("aria-label", (bn ? "ভিডিও চালান: " : "Play video: ") + title);
        const graphic = document.createElement("span");
        graphic.className = "public-video-thumbnail-fallback";
        graphic.innerHTML = '<span class="public-video-thumbnail-mark">XNANA<span> / MEDIA</span></span><span class="public-video-thumbnail-source">' + esc(sourceLabel) + '</span>';
        mediaElement.appendChild(graphic);
        if (thumbnail) {
          const image = document.createElement("img");
          image.src = thumbnail; image.alt = ""; image.loading = "lazy"; image.referrerPolicy = "no-referrer";
          image.addEventListener("error", () => image.remove(), { once: true });
          mediaElement.appendChild(image);
        }
        const playMark = document.createElement("span");
        playMark.className = "public-video-play"; playMark.textContent = "▶";
        mediaElement.appendChild(playMark);
        if (playableUrl) mediaElement.addEventListener("click", () => openVideoPreview(playableUrl, title, row.data.url, false));
        else { mediaElement.disabled = true; mediaElement.title = bn ? "এই লিংকটি সরাসরি এম্বেড করা যাচ্ছে না" : "This link cannot be embedded directly"; }
      }
      const copy = document.createElement("div");
      copy.className = "public-gallery-copy";
      const meta = document.createElement("div");
      meta.className = "public-video-card-meta";
      const number = document.createElement("span");
      number.className = "manage-type";
      number.textContent = (bn ? "ভিডিও" : "VIDEO") + " · " + localizedDigits(String(index + 1).padStart(2, "0"));
      const sourceTag = document.createElement("span");
      sourceTag.className = "public-video-source-tag";
      sourceTag.textContent = sourceLabel;
      const heading = document.createElement("h3");
      heading.textContent = title;
      meta.append(number, sourceTag);
      copy.append(meta, heading);
      if (videoDescription) {
        const paragraph = document.createElement("p");
        paragraph.textContent = videoDescription;
        copy.appendChild(paragraph);
      }
      const actions = document.createElement("div");
      actions.className = "public-gallery-video-actions";
      if (playableUrl) {
        const preview = document.createElement("button");
        preview.className = "btn primary";
        preview.type = "button";
        preview.textContent = bn ? "▶ ভিডিও চালান" : "▶ Play Video";
        preview.addEventListener("click", () => openVideoPreview(playableUrl, title, row.data.url, directMedia));
        actions.appendChild(preview);
      }
      const link = document.createElement("a");
      link.className = "btn ghost";
      link.href = row.data.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = bn ? "মূল ভিডিও ↗" : "Original ↗";
      actions.appendChild(link);
      const content = document.createElement("div");
      content.className = "public-video-card-content";
      content.append(copy, actions);
      item.append(mediaElement, content);
      videoList.appendChild(item);
    });
  };
  videoSearch?.addEventListener("input", renderPublicGalleryVideos);
  videoSourceFilter?.addEventListener("change", renderPublicGalleryVideos);
  $("#langToggle")?.addEventListener("click", () => {
    renderPublicGalleryImages();
    renderPublicGalleryVideos();
  });

  try {
    const snap = await getDocs(query(collection(db, "videos"), where("published", "==", true)));
    allGalleryVideos = snap.docs.map(d => ({ id: d.id, data: d.data() }))
      .filter(row => typeof row.data.url === "string" && /^https:\/\//i.test(row.data.url))
      .sort(sortNewest);
    renderPublicGalleryVideos();
  } catch (error) {
    console.error("Public video gallery failed:", error);
    videoGalleryLoadIssue = true;
    renderPublicGalleryVideos();
  }
})();


// Animated bilingual order walkthrough (self-contained; no external video or paid service required).
(() => {
  const root = document.querySelector("#orderTutorial");
  if (!root) return;
  const bn = () => document.documentElement.lang === "bn";
  const steps = [
    {icon:"◎",en:["Choose the service","Pick the service you need from the five available options.","Facebook Account Recovery","Gmail Account Recovery","SELECT SERVICE"],bn:["সার্ভিস বেছে নিন","পাঁচটি অপশন থেকে আপনার প্রয়োজনীয় সার্ভিসটি নির্বাচন করুন।","Facebook Account Recovery","Gmail Account Recovery","সার্ভিস নির্বাচন"]},
    {icon:"✎",en:["Enter your details","Write your name and a phone number, Facebook profile link or email so we can contact you.","Your name: Arman","Contact: 01XXXXXXXXX","YOUR DETAILS"],bn:["তথ্য লিখুন","আপনার নাম এবং যোগাযোগের ফোন নম্বর, Facebook প্রোফাইল লিংক অথবা ইমেইল লিখুন।","নাম: আপনার নাম","যোগাযোগ: 01XXXXXXXXX","তথ্য পূরণ"]},
    {icon:"↗",en:["Confirm your request","Press the Confirm & Send via WhatsApp button. Your order number is created automatically.","Selected service ✓","Details completed ✓","CONFIRM & SEND"],bn:["রিকোয়েস্ট কনফার্ম করুন","Confirm & Send via WhatsApp বাটনে চাপ দিন। আপনার অর্ডার নম্বর স্বয়ংক্রিয়ভাবে তৈরি হবে।","সার্ভিস নির্বাচন ✓","তথ্য পূরণ ✓","কনফার্ম করুন"]},
    {icon:"✓",en:["Send the WhatsApp message","WhatsApp opens with your request filled in. Press Send there so the order reaches us.","Order number: generated","WhatsApp message: ready","TAP SEND IN WHATSAPP"],bn:["WhatsApp-এ Send চাপুন","আপনার রিকোয়েস্ট লেখা অবস্থায় WhatsApp খুলবে। অর্ডারটি আমাদের কাছে পাঠাতে সেখানে Send চাপুন।","অর্ডার নম্বর: তৈরি হয়েছে","WhatsApp মেসেজ: প্রস্তুত","WhatsApp-এ Send চাপুন"]}
  ];
  const $id = id => document.getElementById(id);
  let current = 0;
  let playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let voiceOn = false;
  let timer = null;
  const voiceButton = $id("orderTutorialVoice");
  const speechAvailable = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  const stopVoice = () => { if (speechAvailable) window.speechSynthesis.cancel(); };
  const speakStep = () => {
    if (!voiceOn || !speechAvailable) return;
    stopVoice();
    const data = bn() ? steps[current].bn : steps[current].en;
    const utterance = new SpeechSynthesisUtterance(data[0] + ". " + data[1]);
    utterance.lang = bn() ? "bn-BD" : "en-US";
    utterance.rate = bn() ? 0.88 : 0.94;
    utterance.pitch = 1;
    const voices = window.speechSynthesis.getVoices();
    const prefix = bn() ? "bn" : "en";
    const match = voices.find(v => v.lang.toLowerCase() === utterance.lang.toLowerCase()) || voices.find(v => v.lang.toLowerCase().startsWith(prefix));
    if (match) utterance.voice = match;
    window.speechSynthesis.speak(utterance);
  };
  const paint = (announce = true) => {
    const step = steps[current];
    const data = bn() ? step.bn : step.en;
    $id("orderTutorialIcon").textContent = step.icon;
    $id("orderTutorialTitle").textContent = data[0];
    $id("orderTutorialDescription").textContent = data[1];
    $id("orderTutorialPhoneTitle").textContent = data[0];
    $id("orderTutorialPhoneLine1").textContent = data[2];
    $id("orderTutorialPhoneLine2").textContent = data[3];
    $id("orderTutorialPhoneAction").textContent = data[4];
    $id("orderTutorialStep").textContent = (bn() ? "ধাপ " : "STEP ") + String(current + 1).padStart(2, "0") + " / 04";
    $id("orderTutorialProgress").setAttribute("aria-valuenow", String(current + 1));
    $id("orderTutorialProgressFill").style.width = ((current + 1) * 25) + "%";
    root.querySelectorAll("[data-step]").forEach((button, i) => {
      button.classList.toggle("is-active", i === current);
      button.setAttribute("aria-current", i === current ? "step" : "false");
    });
    $id("orderTutorialPrev").disabled = current === 0;
    $id("orderTutorialNext").textContent = current === 3 ? (bn() ? "আবার দেখুন ↻" : "Replay ↻") : (bn() ? "পরের ধাপ →" : "Next →");
    $id("orderTutorialPlay").textContent = playing ? (bn() ? "Ⅱ থামান" : "Ⅱ Pause") : (bn() ? "▶ চালান" : "▶ Play");
    $id("orderTutorialPlay").setAttribute("aria-pressed", String(playing));
    if (voiceButton) {
      voiceButton.textContent = voiceOn ? (bn() ? "🔇 ভয়েস বন্ধ করুন" : "🔇 Turn voice off") : (bn() ? "🔊 ভয়েস চালু করুন" : "🔊 Enable voice");
      voiceButton.setAttribute("aria-pressed", String(voiceOn));
      voiceButton.disabled = !speechAvailable;
      voiceButton.title = speechAvailable ? "" : (bn() ? "এই ব্রাউজারে ভয়েস সুবিধা নেই" : "Speech is not available in this browser");
    }
    if (announce) speakStep();
  };
  const stop = () => { if (timer) clearInterval(timer); timer = null; };
  const start = () => {
    stop();
    if (!playing) return;
    timer = setInterval(() => { current = (current + 1) % steps.length; paint(); }, 5200);
  };
  const go = index => { current = (index + steps.length) % steps.length; paint(); start(); };
  $id("orderTutorialPrev").addEventListener("click", () => go(current - 1));
  $id("orderTutorialNext").addEventListener("click", () => go(current + 1));
  $id("orderTutorialPlay").addEventListener("click", () => { playing = !playing; paint(); start(); });
  voiceButton?.addEventListener("click", () => { if (!speechAvailable) return; voiceOn = !voiceOn; if (voiceOn) paint(); else { stopVoice(); paint(false); } });
  root.querySelectorAll("[data-step]").forEach(button => button.addEventListener("click", () => go(Number(button.dataset.step))));
  document.addEventListener("site-language-change", () => paint());
  root.addEventListener("mouseenter", stop);
  root.addEventListener("mouseleave", start);
  root.addEventListener("focusin", stop);
  root.addEventListener("focusout", event => { if (!root.contains(event.relatedTarget)) start(); });
  paint(false);
  start();
  if (speechAvailable) window.speechSynthesis.onvoiceschanged = () => { if (voiceOn) speakStep(); };
})();

// Scroll-reveal animation for every reading block (content stays visible if JS or IntersectionObserver is unavailable)
(() => {
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Whole blocks: fade + rise together (keeps related text, like a card's title and body, moving as one group).
  const blocks = document.querySelectorAll(".about-card, .skill-card, .project-card, .work-hero, .work-card, .step, .empty-state, .contact-form");
  blocks.forEach((el, i) => { el.classList.add("reveal"); el.style.setProperty("--d", ((i % 3) * 0.09) + "s"); });

  // Text that reads top to bottom (headings, standalone paragraphs, link list, footer): reveal line by line.
  const textEls = document.querySelectorAll(
    ".section-heading > *, .contact-info > a, .contact-info span, .cv-box, .hero-copy > p, footer > *"
  );
  textEls.forEach((el, i) => { el.classList.add("reveal-line"); el.style.setProperty("--d", ((i % 4) * 0.08) + "s"); });

  const all = [...blocks, ...textEls];
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target; el.classList.add("in"); io.unobserve(el);
      setTimeout(() => { el.classList.remove("reveal", "reveal-line", "in"); el.style.removeProperty("--d"); }, 1200);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  all.forEach((el) => io.observe(el));
})();

// Click sound + ripple feedback on interactive elements (synthesized, no audio file needed)
(() => {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let audioCtx = null;
  const getCtx = () => {
    try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === "suspended") audioCtx.resume(); return audioCtx; }
    catch { return null; }
  };
  // Short "terminal blip": a quick sine tone with a fast exponential decay.
  const playClick = (variant = "default") => {
    const ctx = getCtx(); if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.type = "sine";
    const freq = variant === "toggle" ? 740 : variant === "submit" ? 620 : 880;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.6, now + 0.09);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.17, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.15);
  };

  const addRipple = (el, evt) => {
    if (reduceMotion) return;
    const r = el.getBoundingClientRect();
    const x = (evt.clientX ?? r.left + r.width / 2) - r.left;
    const y = (evt.clientY ?? r.top + r.height / 2) - r.top;
    const span = document.createElement("span");
    span.className = "click-ripple";
    span.style.left = x + "px"; span.style.top = y + "px";
    el.appendChild(span);
    span.addEventListener("animationend", () => span.remove());
  };

  const SELECTOR = ".btn, nav a, .lang-btn, .theme-btn, .menu-toggle, .work-card, .project-card, .skill-card, .step, .service-option, .icon-btn, .certificate-card, footer a";
  document.addEventListener("click", (evt) => {
    const el = evt.target.closest(SELECTOR);
    if (!el) return;
    const variant = el.matches(".lang-btn, .theme-btn, .menu-toggle") ? "toggle" : el.matches('[type="submit"]') ? "submit" : "default";
    playClick(variant);
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
    el.style.overflow = el.style.overflow || "hidden";
    addRipple(el, evt);
  }, { passive: true });
})();
