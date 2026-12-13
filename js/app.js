import { firebaseConfig, firebaseReady } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = (s) => document.querySelector(s);

// Initialize Firebase once (calling initializeApp on every submit throws a "duplicate app" error).
const db = firebaseReady ? getFirestore(initializeApp(firebaseConfig)) : null;

// Safe localStorage helpers (storage can be blocked in private mode).
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } }
};

$("#year").textContent = new Date().getFullYear();

// Mobile menu
const nav = $("#mainNav"), menuBtn = $("#menuToggle");
menuBtn.addEventListener("click", () => menuBtn.setAttribute("aria-expanded", nav.classList.toggle("open")));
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
  en: { notReady: "Firebase is not configured yet. Follow README_SETUP.md.", sending: "Sending...", sent: "Message sent. Thank you!", failed: "Could not send the message. Please email directly." },
  bn: { notReady: "Firebase এখনো সেটআপ করা হয়নি। README_SETUP.md দেখুন।", sending: "পাঠানো হচ্ছে...", sent: "বার্তা পাঠানো হয়েছে। ধন্যবাদ!", failed: "বার্তা পাঠানো যায়নি। সরাসরি ইমেইল করুন।" }
};
let language = store.get("lang") === "bn" ? "bn" : "en";
let lastStatus = null;
const status = $("#formStatus");
const setStatus = (key) => { lastStatus = key; status.textContent = key ? messages[language][key] : ""; };
const applyLanguage = () => {
  document.documentElement.lang = language;
  $("#langToggle").textContent = language === "en" ? "বাংলা" : "English";
  document.querySelectorAll("[data-en][data-bn]").forEach(el => { el.textContent = el.dataset[language]; });
  setStatus(lastStatus);
};
applyLanguage();
$("#langToggle").addEventListener("click", () => { language = language === "en" ? "bn" : "en"; store.set("lang", language); applyLanguage(); });

// Typing effect
const lines = ["whoami", "learning security", "building responsibly", "root@Xnana"];
let line = 0;
setInterval(() => { const target = $("#typedText"); if (target) target.textContent = lines[++line % lines.length]; }, 2600);

// Contact form
$("#contactForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  if (data.get("website")) return; // honeypot
  if (!db) { setStatus("notReady"); return; }
  const button = form.querySelector("button[type=submit]");
  button.disabled = true; setStatus("sending");
  try {
    await addDoc(collection(db, "messages"), {
      name: String(data.get("name")).trim(),
      email: String(data.get("email")).trim(),
      message: String(data.get("message")).trim(),
      createdAt: serverTimestamp(),
      status: "new"
    });
    setStatus("sent");
    form.reset();
  } catch (error) {
    console.error(error); setStatus("failed");
  } finally { button.disabled = false; }
});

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
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.008);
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

  const SELECTOR = ".btn, nav a, .lang-btn, .theme-btn, .menu-toggle, .work-card, .project-card, .skill-card, .step, footer a";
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
