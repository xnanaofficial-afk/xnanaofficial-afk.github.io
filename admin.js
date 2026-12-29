
import { firebaseConfig, firebaseReady, firebaseAppCheckSiteKey } from "./firebase-config.js?v=app-check-enterprise-20261230";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app-check.js";

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  getFirestore,
  getDoc,
  setDoc,
  Timestamp,
  collection,
  addDoc,
  updateDoc,
  getDocs,
  deleteDoc,
  doc,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// =====================================
// INITIALIZE FIREBASE
// =====================================

const $ = selector => document.querySelector(selector);

let auth, db;

if (firebaseReady) {
  const app = initializeApp(firebaseConfig);
  // Keep Admin requests verified too when App Check is configured.
  if (firebaseAppCheckSiteKey) {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(firebaseAppCheckSiteKey),
      isTokenAutoRefreshEnabled: true
    });
  }
  auth = getAuth(app);
  db = getFirestore(app);
} else {
  $("#loginStatus").textContent =
    "Add your Firebase configuration first.";
}

// =====================================
// LOGIN SECURITY
// =====================================

const LOCK_KEY = "adminLoginFails";

const readFails = () => {
  try {
    return JSON.parse(localStorage.getItem(LOCK_KEY)) || {
      count: 0,
      until: 0
    };
  } catch {
    return { count: 0, until: 0 };
  }
};

const writeFails = value => {
  try {
    localStorage.setItem(LOCK_KEY, JSON.stringify(value));
  } catch {}
};

const lockSecondsLeft = () =>
  Math.max(0, Math.ceil((readFails().until - Date.now()) / 1000));

const lockDurationFor = count => {
  if (count >= 8) return 10 * 60 * 1000;
  if (count >= 5) return 2 * 60 * 1000;
  if (count >= 3) return 30 * 1000;
  return 0;
};

let lockTimer = null;

const showLockCountdown = () => {
  clearInterval(lockTimer);

  const tick = () => {
    const left = lockSecondsLeft();

    if (left <= 0) {
      clearInterval(lockTimer);
      $("#loginStatus").textContent = "";
      return;
    }

    $("#loginStatus").textContent =
      `Too many failed attempts. Try again in ${left}s.`;
  };

  tick();
  lockTimer = setInterval(tick, 1000);
};

if (lockSecondsLeft() > 0) {
  showLockCountdown();
}

// =====================================
// LOGIN FORM
// =====================================

$("#loginForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!auth) {
    $("#loginStatus").textContent =
      "Firebase is not initialized.";
    return;
  }

  if (lockSecondsLeft() > 0) {
    showLockCountdown();
    return;
  }

  const form = new FormData(e.currentTarget);
  const email = String(form.get("email") || "").trim();
  const password = String(form.get("password") || "");

  const button = e.currentTarget.querySelector("button");

  button.disabled = true;
  $("#loginStatus").textContent = "Signing in...";

  try {
    await signInWithEmailAndPassword(auth, email, password);

    writeFails({ count: 0, until: 0 });
    $("#loginStatus").textContent = "Login successful.";

  } catch (err) {
    console.error("Firebase Login Error:", err);

    if (err.code === "auth/too-many-requests") {
      $("#loginStatus").textContent =
        "Firebase temporarily blocked sign-in attempts. Please wait.";

    } else if (
      err.code === "auth/invalid-credential" ||
      err.code === "auth/wrong-password" ||
      err.code === "auth/user-not-found"
    ) {
      const fails = readFails();
      const count = fails.count + 1;
      const until = Date.now() + lockDurationFor(count);

      writeFails({ count, until });

      if (until > Date.now()) {
        showLockCountdown();
      } else {
        $("#loginStatus").textContent =
          "Email or password is incorrect.";
      }

    } else {
      $("#loginStatus").textContent =
        `Login error: ${err.code || err.message}`;
    }

  } finally {
    button.disabled = false;
  }
});

// =====================================
// FORGOT PASSWORD
// =====================================

$("#forgotPasswordBtn").addEventListener("click", async () => {
  if (!auth) {
    $("#loginStatus").textContent = "Firebase is not initialized.";
    return;
  }
  const email = $("#loginForm").elements.email.value.trim();
  if (!email) {
    $("#loginStatus").textContent = "Enter your admin email first, then tap Forgot password.";
    $("#loginForm").elements.email.focus();
    return;
  }
  const button = $("#forgotPasswordBtn");
  button.disabled = true;
  $("#loginStatus").textContent = "Sending password reset email…";
  try {
    await sendPasswordResetEmail(auth, email);
    $("#loginStatus").textContent = "If this email is registered, a password reset link has been sent. Check Inbox and Spam.";
  } catch (err) {
    console.error("Password reset error:", err);
    $("#loginStatus").textContent = err.code === "auth/invalid-email"
      ? "Please enter a valid email address."
      : "Could not send reset email. Check the email and Firebase Authentication settings.";
  } finally {
    button.disabled = false;
  }
});

// =====================================
// ADMIN WORKSPACE NAVIGATION
// =====================================

const adminViewPanels = [...document.querySelectorAll("[data-admin-view]")];
const adminTabs = [...document.querySelectorAll("[data-admin-tab]")];

function setAdminView(viewId, options = {}) {
  const target = adminViewPanels.find(panel => panel.dataset.adminView === viewId);
  if (!target) return;
  adminViewPanels.forEach(panel => {
    panel.hidden = panel !== target;
  });
  adminTabs.forEach(tab => {
    const active = tab.dataset.adminTab === viewId;
    tab.classList.toggle("is-active", active);
    if (active) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  });
  if (options.scroll !== false) {
    requestAnimationFrame(() => target.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
}

adminTabs.forEach(tab => {
  tab.addEventListener("click", () => setAdminView(tab.dataset.adminTab));
});

const passwordToggle = $("#toggleAdminPassword");
if (passwordToggle) {
  passwordToggle.addEventListener("click", () => {
    const field = $("#loginForm").elements.password;
    const show = field.type === "password";
    field.type = show ? "text" : "password";
    passwordToggle.textContent = show ? "Hide" : "Show";
    passwordToggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
    passwordToggle.setAttribute("aria-pressed", String(show));
  });
}

// =====================================
// ADMIN MENU
// =====================================

const adminMenuBtn = $("#adminMenuBtn");
const adminMenu = $("#adminMenu");
adminMenuBtn.addEventListener("click", () => {
  const open = adminMenu.hidden;
  adminMenu.hidden = !open;
  adminMenuBtn.setAttribute("aria-expanded", String(open));
});
document.addEventListener("click", event => {
  if (!event.target.closest(".admin-menu-wrap")) {
    adminMenu.hidden = true;
    adminMenuBtn.setAttribute("aria-expanded", "false");
  }
});
adminMenu.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener("click", () => {
    adminMenu.hidden = true;
    adminMenuBtn.setAttribute("aria-expanded", "false");
    const target = link.getAttribute("href").slice(1);
    const panel = document.getElementById(target);
    if (panel?.matches("[data-admin-view]")) setAdminView(target);
  });
});
$("#menuSignOutBtn").addEventListener("click", () => {
  if (auth) signOut(auth);
});

// =====================================
// WEBSITE MAINTENANCE CONTROL
// =====================================

const maintenanceStatus = $("#maintenanceAdminStatus");
const maintenanceDetail = $("#maintenanceAdminDetail");
const maintenanceYearInput = $("#maintenanceEndYear");
const maintenanceMonthInput = $("#maintenanceEndMonth");
const maintenanceDayInput = $("#maintenanceEndDay");
const maintenanceHourInput = $("#maintenanceEndHour");
const maintenanceMinuteInput = $("#maintenanceEndMinute");
const maintenancePeriodInput = $("#maintenanceEndPeriod");
const maintenanceMessage = $("#maintenanceAdminMessage");
const maintenanceEnableButton = $("#maintenanceEnableBtn");
const maintenanceDisableButton = $("#maintenanceDisableBtn");

const addMaintenanceOption = (select, value, label) => {
  const option = document.createElement("option");
  option.value = String(value); option.textContent = String(label); select.append(option);
};
const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const bangladeshDateParts = date => Object.fromEntries(
  new Intl.DateTimeFormat("en-GB", {timeZone:"Asia/Dhaka",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"})
    .formatToParts(date).filter(part=>part.type!=="literal").map(part=>[part.type,part.value])
);
const initialParts = bangladeshDateParts(new Date());
const thisYear = Number(initialParts.year);
for(let year=thisYear;year<=thisYear+5;year++) addMaintenanceOption(maintenanceYearInput,year,year);
monthNames.forEach((name,index)=>addMaintenanceOption(maintenanceMonthInput,index+1,name));
for(let hour=1;hour<=12;hour++) addMaintenanceOption(maintenanceHourInput,hour,String(hour).padStart(2,"0"));
for(let minute=0;minute<60;minute++) addMaintenanceOption(maintenanceMinuteInput,String(minute).padStart(2,"0"),String(minute).padStart(2,"0"));
const updateMaintenanceDays = selectedDay => {
  const year=Number(maintenanceYearInput.value), month=Number(maintenanceMonthInput.value);
  const count=new Date(Date.UTC(year,month,0)).getUTCDate();
  const previous=selectedDay || maintenanceDayInput.value || "1";
  maintenanceDayInput.replaceChildren();
  for(let day=1;day<=count;day++) addMaintenanceOption(maintenanceDayInput,day,String(day).padStart(2,"0"));
  maintenanceDayInput.value=String(Math.min(Number(previous),count));
};
maintenanceYearInput.value=String(thisYear);
maintenanceMonthInput.value=String(Number(initialParts.month));
updateMaintenanceDays(initialParts.day);
maintenanceHourInput.value=String(Number(initialParts.hour)%12||12);
maintenanceMinuteInput.value=initialParts.minute;
maintenancePeriodInput.value=Number(initialParts.hour)>=12?"PM":"AM";
maintenanceYearInput.addEventListener("change",()=>updateMaintenanceDays());
maintenanceMonthInput.addEventListener("change",()=>updateMaintenanceDays());
const populateMaintenancePicker = date => {
  const parts=bangladeshDateParts(date);
  maintenanceYearInput.value=parts.year;
  maintenanceMonthInput.value=String(Number(parts.month));
  updateMaintenanceDays(parts.day);
  maintenanceHourInput.value=String(Number(parts.hour)%12||12);
  maintenanceMinuteInput.value=parts.minute;
  maintenancePeriodInput.value=Number(parts.hour)>=12?"PM":"AM";
};
const readMaintenancePicker = () => {
  const year=Number(maintenanceYearInput.value), month=Number(maintenanceMonthInput.value);
  const day=Number(maintenanceDayInput.value), hour=Number(maintenanceHourInput.value);
  const minute=Number(maintenanceMinuteInput.value);
  if(![year,month,day,hour,minute].every(Number.isFinite)||!year||!month||!day||!hour) return null;
  const hour24=(hour%12)+(maintenancePeriodInput.value==="PM"?12:0);
  const daysInMonth=new Date(Date.UTC(year,month,0)).getUTCDate();
  if(day<1||day>daysInMonth) return null;
  // Bangladesh time is UTC+6. Early-morning local hours map to the previous UTC date,
  // which is valid; verify the round-trip in Asia/Dhaka rather than comparing UTC dates.
  const date=new Date(Date.UTC(year,month-1,day,hour24-6,minute));
  const verified=bangladeshDateParts(date);
  return Number(verified.year)===year &&
    Number(verified.month)===month &&
    Number(verified.day)===day &&
    Number(verified.hour)===hour24 &&
    Number(verified.minute)===minute ? date : null;
};
const renderMaintenanceStatus = settings => {
  const endAt = settings?.endAt?.toDate?.();
  const active = settings?.enabled === true && endAt instanceof Date && endAt.getTime() > Date.now();
  maintenanceStatus.textContent = active ? "● MAINTENANCE SCHEDULED" : "○ WEBSITE ONLINE";
  maintenanceStatus.classList.toggle("is-active", active);
  maintenanceDetail.textContent = active
    ? "Automatic reopening: " + new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(endAt) + " (Bangladesh time)"
    : settings?.enabled === true ? "Previous schedule has expired." : "Visitors can access the website.";
  if (active) populateMaintenancePicker(endAt);
  return active;
};
const loadMaintenanceSettings = async () => {
  try {
    const snapshot = await getDoc(doc(db, "siteSettings", "maintenance"));
    renderMaintenanceStatus(snapshot.exists() ? snapshot.data() : null);
  } catch (error) {
    console.error("Maintenance settings load failed:", error);
    maintenanceStatus.textContent = "STATUS UNAVAILABLE";
    maintenanceDetail.textContent = "Check Firestore rules and connection.";
  }
};
maintenanceEnableButton.addEventListener("click", async () => {
  const endAt = readMaintenancePicker();
  if (!endAt || !Number.isFinite(endAt.getTime()) || endAt.getTime() <= Date.now()) {
    maintenanceMessage.textContent = "Choose a future date and time before activating maintenance.";
    return;
  }
  maintenanceEnableButton.disabled = true;
  maintenanceMessage.textContent = "Saving maintenance schedule…";
  try {
    await setDoc(doc(db, "siteSettings", "maintenance"), {
      enabled: true,
      endAt: Timestamp.fromDate(endAt),
      updatedAt: serverTimestamp()
    }, { merge: true });
    renderMaintenanceStatus({ enabled: true, endAt: Timestamp.fromDate(endAt) });
    maintenanceMessage.textContent = "Maintenance is scheduled. Visitors will see the countdown and the site will reopen automatically.";
  } catch (error) {
    console.error("Could not activate maintenance:", error);
    maintenanceMessage.textContent = "Activation failed (" + (error.code || "unknown") + "): " + (error.message || "Check Firestore rules and admin permission.");
  } finally {
    maintenanceEnableButton.disabled = false;
  }
});
maintenanceDisableButton.addEventListener("click", async () => {
  maintenanceDisableButton.disabled = true;
  maintenanceMessage.textContent = "Opening the public website…";
  try {
    await setDoc(doc(db, "siteSettings", "maintenance"), {
      enabled: false,
      updatedAt: serverTimestamp()
    }, { merge: true });
    renderMaintenanceStatus({ enabled: false });
    maintenanceMessage.textContent = "Maintenance is OFF. The public website is open.";
  } catch (error) {
    console.error("Could not disable maintenance:", error);
    maintenanceMessage.textContent = "Could not turn maintenance off (" + (error.code || "unknown") + "): " + (error.message || "Check Firestore rules and admin permission.");
  } finally {
    maintenanceDisableButton.disabled = false;
  }
});

// =====================================
// AUTH STATE & ADMIN PERMISSION
// =====================================


if (auth) {
  onAuthStateChanged(auth, async user => {
    if (!user) {
      if (inboxRefreshTimer) {
        clearInterval(inboxRefreshTimer);
        inboxRefreshTimer = null;
      }
      $("#loginPanel").hidden = false;
      $("#dashboard").hidden = true;
      return;
    }

    try {
      await user.getIdToken(true);
      const token = await user.getIdTokenResult();

      if (token.claims.admin !== true) {
        $("#loginStatus").textContent =
          "This account is not authorized as an administrator.";

        await signOut(auth);
        return;
      }

      $("#loginPanel").hidden = true;
      $("#dashboard").hidden = false;
      $("#adminEmail").textContent = user.email || "Administrator";

      loadMaintenanceSettings();
      loadOverview();
      loadManageList();
      loadInbox();
      if (!inboxRefreshTimer) {
        inboxRefreshTimer = setInterval(() => {
          if (auth?.currentUser && !$("#dashboard").hidden) loadInbox();
        }, 60000);
      }

    } catch (err) {
      console.error("Admin authorization error:", err);

      $("#loginStatus").textContent =
        "Could not verify admin permission.";

      await signOut(auth);
    }
  });
}

// =====================================
// LOGOUT
// =====================================

const legacyLogoutBtn = $("#logoutBtn");
if (legacyLogoutBtn) legacyLogoutBtn.addEventListener("click", () => {
  if (auth) signOut(auth);
});

// =====================================
// CONTENT FORM FIELD SETTINGS
// =====================================

const contentLanguageTabs = [...document.querySelectorAll("[data-content-language]")];
const contentLanguageFields = {
  en: [
    $("#contentForm").elements.title.closest("label"),
    $("#descriptionField")
  ],
  bn: [
    $("#contentForm").elements.titleBn.closest("label"),
    $("#descriptionBnField")
  ]
};
function setContentLanguage(language) {
  Object.entries(contentLanguageFields).forEach(([key, fields]) => {
    fields.forEach(field => { if (field) field.hidden = key !== language; });
  });
  contentLanguageTabs.forEach(tab => {
    const active = tab.dataset.contentLanguage === language;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-pressed", String(active));
  });
}
contentLanguageTabs.forEach(tab => tab.addEventListener("click", () => setContentLanguage(tab.dataset.contentLanguage)));
setContentLanguage("en");

const typeField = $("#contentType");
const descField = $("#descriptionField");
const urlField = $("#urlField");
const videoThumbnailField = $("#videoThumbnailField");
const photoField = $("#photoField");
const videoFileField = $("#videoFileField");
const orderGuideField = $("#orderGuideField");
const videoFileInput = videoFileField.querySelector("input");
const titleFormatInputs = { bold: $("#contentForm").elements.titleBold, underline: $("#contentForm").elements.titleUnderline, italic: $("#contentForm").elements.titleItalic };
const richEditors = {
  titleEn: { editor: $("#titleEditorEn"), field: $("#contentForm").elements.title },
  titleBn: { editor: $("#titleEditorBn"), field: $("#contentForm").elements.titleBn },
  descriptionEn: { editor: $("#descriptionEditorEn"), field: $("#contentForm").elements.description },
  descriptionBn: { editor: $("#descriptionEditorBn"), field: $("#contentForm").elements.descriptionBn }
};
const cleanRichHtml = html => {
  const parsed = new DOMParser().parseFromString(String(html || ""), "text/html");
  const allowed = new Set(["B","STRONG","U","I","EM","BR","P","DIV","UL","OL","LI"]);
  const walk = node => {
    [...node.childNodes].forEach(child => {
      if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child);
        if (!allowed.has(child.tagName)) child.replaceWith(...child.childNodes);
        else {
          [...child.attributes].forEach(attr => child.removeAttribute(attr.name));
          if (child.tagName === "DIV") { const p = document.createElement("p"); p.innerHTML = child.innerHTML; child.replaceWith(p); }
        }
      } else if (child.nodeType !== Node.TEXT_NODE) child.remove();
    });
  };
  walk(parsed.body);
  return parsed.body.innerHTML;
};
const syncRichEditor = key => {
  const item = richEditors[key];
  if (item) item.field.value = cleanRichHtml(item.editor.innerHTML);
};
Object.entries(richEditors).forEach(([key, item]) => {
  item.editor.addEventListener("input", () => syncRichEditor(key));
  item.editor.addEventListener("paste", event => {
    event.preventDefault();
    const html = event.clipboardData?.getData("text/html");
    const plain = event.clipboardData?.getData("text/plain") || "";
    const safe = html ? cleanRichHtml(html) : plain.replace(/[&<>"]/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch])).replace(/\r?\n/g,"<br>");
    item.editor.focus();
    document.execCommand("insertHTML", false, safe);
    syncRichEditor(key);
  });
});
document.querySelectorAll("[data-rich-command]").forEach(button => {
  let savedRange = null;
  button.addEventListener("pointerdown", () => {
    const selection = window.getSelection();
    if (selection && selection.rangeCount) savedRange = selection.getRangeAt(0).cloneRange();
  });
  button.addEventListener("click", () => {
    const editor = button.closest("label")?.querySelector(".rich-editor");
    if (!editor) return;
    editor.focus();
    if (savedRange) {
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(savedRange);
    }
    document.execCommand(button.dataset.richCommand, false, null);
    const key = Object.keys(richEditors).find(name => richEditors[name].editor === editor);
    if (key) syncRichEditor(key);
    savedRange = null;
  });
});
$("#contentForm").addEventListener("reset", () => {
  Object.values(richEditors).forEach(item => { item.editor.innerHTML = ""; item.field.value = ""; });
});
const photoInput = photoField.querySelector("input");
let editingItem = null;

const syncFields = () => {
  const type = typeField.value;

  const supportsImage = ["gallery", "certificates", "updates", "posts"].includes(type);
  photoField.hidden = !supportsImage;
  photoInput.type = "file";
  photoInput.accept = "image/jpeg,image/png,image/webp";
  photoInput.required = ["gallery", "certificates"].includes(type) && !editingItem?.imageUrl;
  photoInput.disabled = !supportsImage;
  $("#videoSourceHelp").hidden = type !== "videos";
  videoFileField.hidden = type !== "videos";
  videoFileInput.disabled = type !== "videos";
  videoFileInput.required = false;
  orderGuideField.hidden = type !== "videos";

  urlField.hidden =
    type === "updates" ||
    type === "certificates" ||
    type === "posts";

  videoThumbnailField.hidden = type !== "videos";
  $("#offerScheduleFields").hidden = type !== "updates";
  descField.hidden = false;
};

typeField.addEventListener("change", syncFields);
syncFields();


const previewContentButton = $("#previewContentBtn");
let activePreviewVideoUrl = "";
previewContentButton.addEventListener("click", () => {
  const form = $("#contentForm");
  Object.keys(richEditors).forEach(syncRichEditor);
  const titleEn = form.elements.title.value.trim();
  const titleBn = form.elements.titleBn.value.trim();
  const descriptionEn = form.elements.description.value.trim();
  const descriptionBn = form.elements.descriptionBn.value.trim();
  const title = titleEn || titleBn || "Untitled content";
  const description = descriptionEn || descriptionBn;
  const type = typeField.value;
  const imageFile = form.elements.photo.files?.[0];
  const videoFile = form.elements.videoFile.files?.[0];
  const existing = editingItem?.imageUrl || "";
  const status = $("#publishState").value === "draft" ? "Draft preview" : "Publish preview";
  let dialog = $("#contentPreviewDialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "contentPreviewDialog";
    dialog.className = "content-preview-dialog";
    dialog.innerHTML = '<div class="image-preview-head"><strong class="image-preview-title">Content preview</strong><button class="btn ghost" type="button">Close ✕</button></div><div class="content-preview-body"></div>';
    document.body.appendChild(dialog);
    dialog.querySelector("button").addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
      const player = dialog.querySelector("video");
      if (player) { player.pause(); player.removeAttribute("src"); player.load(); }
      if (activePreviewVideoUrl.startsWith("blob:")) URL.revokeObjectURL(activePreviewVideoUrl);
      activePreviewVideoUrl = "";
    });
    dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  }
  const body = dialog.querySelector(".content-preview-body");
  body.innerHTML = "";
  const badge = document.createElement("span");
  badge.className = "manage-status " + ($("#publishState").value === "draft" ? "is-draft" : "is-published");
  badge.textContent = status;
  const heading = document.createElement("h2");
  heading.innerHTML = cleanRichHtml(title);
  const typeLabel = document.createElement("p");
  typeLabel.className = "muted";
  typeLabel.textContent = TYPE_LABELS[type] || type;
  body.append(badge, typeLabel, heading);
  if (titleEn && titleBn && titleEn !== titleBn) {
    const translatedTitle = document.createElement("p");
    translatedTitle.className = "muted";
    translatedTitle.textContent = titleEn + " / " + titleBn;
    body.appendChild(translatedTitle);
  }
  if (imageFile || existing) {
    const image = document.createElement("img");
    image.className = "content-preview-image";
    image.alt = title;
    image.src = imageFile ? URL.createObjectURL(imageFile) : existing;
    body.appendChild(image);
  }
  if (type === "videos") {
    if (activePreviewVideoUrl.startsWith("blob:")) URL.revokeObjectURL(activePreviewVideoUrl);
    activePreviewVideoUrl = "";
    const enteredUrl = form.elements.url.value.trim() || editingItem?.url || "";
    const sourceUrl = videoFile && videoFile.size ? URL.createObjectURL(videoFile) : enteredUrl;
    const isDirectVideo = /\.(mp4|webm|mov)(?:$|[?#])/i.test(sourceUrl);
    const thumbnailUrl = form.elements.thumbnailUrl.value.trim() || editingItem?.thumbnailUrl || "";

    if (sourceUrl && (videoFile || isDirectVideo)) {
      activePreviewVideoUrl = videoFile ? sourceUrl : "";
      const player = document.createElement("video");
      player.className = "admin-content-video-preview";
      player.controls = true;
      player.playsInline = true;
      player.preload = "metadata";
      player.src = sourceUrl;
      if (thumbnailUrl && /^https:\/\//i.test(thumbnailUrl)) player.poster = thumbnailUrl;
      player.addEventListener("error", () => {
        const note = document.createElement("p");
        note.className = "muted";
        note.textContent = "This video could not be previewed. Check the file or video URL.";
        player.replaceWith(note);
      }, { once: true });
      body.appendChild(player);
    } else if (thumbnailUrl && /^https:\/\//i.test(thumbnailUrl)) {
      const banner = document.createElement("img");
      banner.className = "content-preview-image";
      banner.alt = "Video thumbnail preview";
      banner.src = thumbnailUrl;
      banner.addEventListener("error", () => { banner.alt = "Thumbnail could not be loaded"; }, { once: true });
      body.appendChild(banner);
    }

    const note = document.createElement("p");
    note.className = "muted";
    note.textContent = videoFile
      ? "Previewing the selected MP4 file. This file will be uploaded when you save."
      : isDirectVideo
        ? "Previewing the direct video URL."
        : sourceUrl
          ? "External video links are shown as a preview card. Open the link to test the provider."
          : "Choose an MP4 file or enter a video URL to preview.";
    body.appendChild(note);
    if (enteredUrl && !videoFile) {
      const link = document.createElement("a");
      link.href = enteredUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Open video source ↗";
      body.appendChild(link);
    }
  }
  const copy = document.createElement("p");
  copy.textContent = description;
  body.appendChild(copy);
  if (descriptionEn && descriptionBn && descriptionEn !== descriptionBn) {
    const translatedCopy = document.createElement("p");
    translatedCopy.className = "muted";
    translatedCopy.textContent = descriptionEn + " / " + descriptionBn;
    body.appendChild(translatedCopy);
  }
  dialog.showModal();
});

// =====================================
// PUBLISH / UPDATE CONTENT
// =====================================

const submitButton = $("#contentForm").querySelector('button[type="submit"]');
const cancelEditButton = $("#cancelEditBtn");

function resetContentEditor() {
  editingItem = null;
  typeField.disabled = false;
  $("#contentForm").reset();
  const videoEditSourceNote = $("#videoEditSourceNote");
  if (videoEditSourceNote) videoEditSourceNote.remove();
  $("#publishState").value = "published";
  syncFields();
  submitButton.textContent = "Save Content";
  cancelEditButton.hidden = true;
  $("#contentStatus").textContent = "";
  $("#uploadProgress").textContent = "";
}

cancelEditButton.addEventListener("click", resetContentEditor);

async function uploadAdminImage(file, progressElement) {
  progressElement.textContent = file.type === "video/mp4" ? "Uploading MP4 video securely…" : "Uploading image securely…";
  const token = await auth.currentUser.getIdToken();
  const uploadForm = new FormData();
  uploadForm.append("file", file, file.name);
  uploadForm.append("fileName", file.name);
  const response = await fetch("https://xnana-imagekit-upload.xnanaofficial.workers.dev", {
    method: "POST",
    headers: { Authorization: "Bearer " + token },
    body: uploadForm
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.url || !/^https:\/\//i.test(result.url)) {
    throw new Error(result.error || result.details || "Image upload failed. Check Worker settings.");
  }
  return result.url;
}

$("#contentForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!auth || !auth.currentUser) return;

  const form = e.currentTarget;
  Object.keys(richEditors).forEach(syncRichEditor);
  const f = new FormData(form);

  const type = editingItem ? editingItem.type : f.get("type");

  const titleEn = String(f.get("title") || "").trim();
  const titleBn = String(f.get("titleBn") || "").trim();
  const descriptionEn = String(f.get("description") || "").trim();
  const descriptionBn = String(f.get("descriptionBn") || "").trim();
  const title = titleEn || titleBn;
  const videoFile = f.get("videoFile");
  const selectedVideo = videoFile instanceof File && videoFile.size > 0 ? videoFile : null;
  const description = descriptionEn || descriptionBn;
  const url = String(f.get("url") || "").trim();
  const thumbnailUrl = String(f.get("thumbnailUrl") || "").trim();
  const imageFile = f.get("photo");
  const selectedImage = imageFile instanceof File && imageFile.size > 0 ? imageFile : null;

  const status = $("#contentStatus");
  const progress = $("#uploadProgress");

  const button = form.querySelector('button[type="submit"]');

  status.textContent = "";
  progress.textContent = "";

  if (!titleEn && !titleBn) {
    status.textContent = "Add a title in English or Bangla.";
    return;
  }

  const supportsImage = ["gallery", "certificates", "updates", "posts"].includes(type);
  if (["gallery", "certificates"].includes(type) && !selectedImage && !editingItem?.imageUrl) {
    status.textContent = type === "gallery" ? "Choose a gallery photo from your device." : "Choose a certificate image from your device.";
    return;
  }
  if (selectedImage && (!supportsImage || !["image/jpeg", "image/png", "image/webp"].includes(selectedImage.type))) {
    status.textContent = "Only JPG, PNG, and WebP images are allowed for certificates, news, and blog posts.";
    return;
  }
  if (selectedImage && selectedImage.size > 5 * 1024 * 1024) {
    status.textContent = "Image must be 5 MB or smaller.";
    return;
  }

  if (type === "videos" && !url && !selectedVideo && !editingItem?.url) {
    status.textContent = "Choose an MP4 video or paste a video link.";
    return;
  }
  if (selectedVideo && (selectedVideo.type !== "video/mp4" || selectedVideo.size > 50 * 1024 * 1024)) {
    status.textContent = "Choose an MP4 video no larger than 50 MB.";
    return;
  }
  if (type === "videos" && url) {
    try {
      const videoAddress = new URL(url);
      if (videoAddress.protocol !== "https:") throw new Error("https required");
    } catch {
      status.textContent = "Use a valid HTTPS video URL (YouTube, Vimeo, Google Drive, or a direct video file).";
      return;
    }
    if (thumbnailUrl) {
      try {
        if (new URL(thumbnailUrl).protocol !== "https:") throw new Error("https required");
      } catch {
        status.textContent = "Video thumbnail must be a valid HTTPS image URL.";
        return;
      }
    }
  }

  button.disabled = true;

  try {
    const payload = {
      title,
      titleEn,
      titleBn,
      description,
      descriptionEn,
      descriptionBn,
      updatedAt: serverTimestamp(),
      published: f.get("publishState") !== "draft",
      titleFormat: {
        bold: Boolean(f.get("titleBold")),
        underline: Boolean(f.get("titleUnderline")),
        italic: Boolean(f.get("titleItalic"))
      }
    };

    if (!editingItem) payload.createdAt = serverTimestamp();

    if (type === "updates") {
      const isOffer = f.get("isOffer") === "on";
      payload.isOffer = isOffer;
      if (isOffer) {
        const discountPercent = Number(f.get("discountPercent"));
        const startDate = String(f.get("startDate") || "");
        const endDate = String(f.get("endDate") || "");
        if (!Number.isInteger(discountPercent) || discountPercent < 1 || discountPercent > 100) throw new Error("Enter a whole discount percentage from 1 to 100.");
        if (!startDate || !endDate) throw new Error("Choose both the offer start date and end date.");
        if (endDate < startDate) throw new Error("Offer end date cannot be earlier than its start date.");
        payload.discountPercent = discountPercent;
        payload.startDate = startDate;
        payload.endDate = endDate;
      } else {
        payload.discountPercent = null;
        payload.startDate = null;
        payload.endDate = null;
      }
      payload.description = description;
      if (selectedImage) payload.imageUrl = await uploadAdminImage(selectedImage, progress);
      else if (editingItem?.imageUrl) payload.imageUrl = editingItem.imageUrl;

    } else if (type === "videos") {
      payload.description = description;
      if (selectedVideo) {
        payload.url = await uploadAdminImage(selectedVideo, progress);
        payload.mediaType = "video/mp4";
      } else {
        payload.url = url || editingItem?.url || "";
        payload.mediaType = "external";
      }
      payload.orderGuide = Boolean(f.get("orderGuide"));
      if (thumbnailUrl) payload.thumbnailUrl = thumbnailUrl;
      else if (editingItem?.thumbnailUrl) payload.thumbnailUrl = editingItem.thumbnailUrl;

    } else if (type === "certificates" || type === "gallery") {
      let uploadedImageUrl = editingItem?.imageUrl || "";
      if (selectedImage) {
        progress.textContent = "Uploading image securely…";
        const token = await auth.currentUser.getIdToken();
        const uploadForm = new FormData();
        uploadForm.append("file", selectedImage, selectedImage.name);
        uploadForm.append("fileName", selectedImage.name);
        const uploadResponse = await fetch("https://xnana-imagekit-upload.xnanaofficial.workers.dev", {
          method: "POST",
          headers: { Authorization: "Bearer " + token },
          body: uploadForm
        });
        const uploadResult = await uploadResponse.json().catch(() => ({}));
        if (!uploadResponse.ok || !uploadResult.url || !/^https:\/\//i.test(uploadResult.url)) {
          throw new Error(uploadResult.error || uploadResult.details || "Image upload failed. Check Worker settings.");
        }
        uploadedImageUrl = uploadResult.url;
      }
      payload.imageUrl = uploadedImageUrl;
      payload.description = description;

    } else {
      payload.description = description;
      payload.url = url;
      if (selectedImage) payload.imageUrl = await uploadAdminImage(selectedImage, progress);
      else if (editingItem?.imageUrl) payload.imageUrl = editingItem.imageUrl;
    }

    const isPublished = payload.published;
    const successMessage = editingItem
      ? (isPublished ? "Changes saved and published." : "Draft saved successfully.")
      : (isPublished ? "Published successfully." : "Draft saved successfully.");
    progress.textContent = payload.published ? (editingItem ? "Saving changes..." : "Publishing...") : "Saving draft...";

    if (editingItem) {
      await updateDoc(doc(db, editingItem.type, editingItem.id), payload);
    } else {
      await addDoc(collection(db, type), payload);
    }
    progress.textContent = "";

    resetContentEditor();
    status.textContent = successMessage;
    loadManageList();

  } catch (err) {
    status.textContent = err.message || "Publish failed. Check Worker settings and admin permissions.";

    console.error("Publish Error:", err);

  } finally {
    button.disabled = false;
    progress.textContent = "";
  }
});

// =====================================
// DASHBOARD OVERVIEW
// =====================================

const overviewStats = $("#overviewStats");
const recentActivity = $("#recentActivity");
const overviewStatus = $("#overviewStatus");
$("#refreshOverviewBtn").addEventListener("click", loadOverview);

async function loadOverview() {
  if (!db || !overviewStats || !recentActivity) return;
  overviewStats.innerHTML = '<div class="about-card"><span class="muted">Loading…</span></div>';
  recentActivity.innerHTML = '<p class="muted">Loading activity…</p>';
  overviewStatus.textContent = "Connecting to Firestore… If this remains here, use Refresh Overview and check the error below.";

  const collections = [
    ["projects", "Projects"],
    ["posts", "Blog Posts"],
    ["certificates", "Certificates"],
    ["gallery", "Photos"],
    ["videos", "Videos"],
    ["updates", "News"],
    ["messages", "Messages"],
    ["orders", "Orders"]
  ];

  try {
    const results = await Promise.race([
      Promise.all(collections.map(async ([name, label]) => {
        try {
          const snap = await getDocs(collection(db, name));
          return { name, label, snap, error: null };
        } catch (error) {
          console.error("Dashboard overview could not load " + name, error);
          return { name, label, snap: null, error };
        }
      })),
      new Promise((_, reject) => setTimeout(() => reject(new Error("Dashboard request timed out. Check your internet connection and Firestore access.")), 20000))
    ]);

    const totals = {};
    const activity = [];
    const translationTotals = { both: 0, english: 0, bangla: 0, partial: 0, missing: 0 };
    let unreadCount = 0;
    let unreadOrders = 0;
    let unreadMessages = 0;
    let failed = false;

    for (const result of results) {
      if (!result.snap) {
        totals[result.name] = null;
        failed = true;
        continue;
      }
      totals[result.name] = result.snap.size;
      result.snap.forEach(entry => {
        const row = entry.data();
        const stamp = row.createdAt && row.createdAt.toMillis ? row.createdAt.toMillis() : 0;
        if (["projects", "posts", "certificates", "gallery", "videos", "updates"].includes(result.name)) {
          const titleValues = getStoredLanguageValues(row, "title");
          const descriptionValues = getStoredLanguageValues(row, "description");
          const enTitle = titleValues.en;
          const bnTitle = titleValues.bn;
          const enDescription = descriptionValues.en;
          const bnDescription = descriptionValues.bn;
          const hasDescription = Boolean(enDescription || bnDescription);
          const enComplete = Boolean(enTitle && (!hasDescription || enDescription));
          const bnComplete = Boolean(bnTitle && (!hasDescription || bnDescription));
          if (enComplete && bnComplete) translationTotals.both++;
          else if (enTitle && bnTitle) translationTotals.partial++;
          else if (enTitle) translationTotals.english++;
          else if (bnTitle) translationTotals.bangla++;
          else translationTotals.missing++;
        }
        if (["messages", "orders"].includes(result.name) && (row.status || "new") !== "read") {
          unreadCount++;
          if (result.name === "orders") unreadOrders++;
          if (result.name === "messages") unreadMessages++;
        }
        activity.push({
          label: result.label,
          title: row.title || row.name || (result.name === "orders" ? "Service order #" + (row.serial ?? "—") : result.label.slice(0, -1)),
          stamp
        });
      });
    }

    const cards = [
      ["Projects", totals.projects], ["Blog Posts", totals.posts],
      ["Certificates", totals.certificates], ["Photos", totals.gallery],
      ["Videos", totals.videos], ["News", totals.updates],
      ["Messages", totals.messages], ["Orders", totals.orders],
      ["Unread Inbox", unreadCount]
    ];

    overviewStats.innerHTML = cards.map(([label, value]) =>
      '<div class="about-card" style="display:block;padding:16px"><span class="muted">' +
      escapeHtml(label) + '</span><h3 style="margin:8px 0 0;font-size:1.8rem">' +
      (value === null ? "—" : String(value)) + '</h3></div>'
    ).join("");

    const inboxOverview = $("#inboxOverview");
    if (inboxOverview) {
      const inboxCards = [
        ["Total Orders", totals.orders], ["New Orders", unreadOrders],
        ["Total Messages", totals.messages], ["New Messages", unreadMessages]
      ];
      inboxOverview.innerHTML = '<div class="translation-overview-head"><div><h4>Inbox Snapshot</h4><p class="muted">Separate order and contact-message counts. “New” includes items not marked as read.</p></div><span class="manage-type">' + unreadCount + ' unread</span></div><div class="translation-overview-grid">' +
        inboxCards.map(([label, value]) => '<div class="about-card translation-overview-card"><span class="muted">' + escapeHtml(label) + '</span><strong>' + (value === null ? "—" : String(value)) + '</strong></div>').join("") + '</div>';
    }

    const translationTotal = Object.values(translationTotals).reduce((sum, count) => sum + count, 0);
    const translationPanel = $("#overviewTranslations");
    if (translationPanel) {
      const translationCards = [
        ["Both languages complete", translationTotals.both],
        ["English only", translationTotals.english],
        ["Bangla only", translationTotals.bangla],
        ["Partial translation", translationTotals.partial],
        ["Missing title", translationTotals.missing]
      ];
      translationPanel.innerHTML =
        '<div class="translation-overview-head"><div><h4>Translation Overview</h4><p class="muted">Bilingual status across your website content (' +
        translationTotal + ' items)</p></div><span class="manage-type">' +
        translationTotals.both + ' complete</span></div>' +
        '<div class="translation-overview-grid">' +
        translationCards.map(([label, value]) =>
          '<div class="about-card translation-overview-card"><span class="muted">' +
          escapeHtml(label) + '</span><strong>' + value + '</strong></div>'
        ).join("") + '</div>' +
        '<div class="translation-quick-action"><button id="showTranslationWorkBtn" class="btn ghost" type="button">Fix missing translations · ' +
        (translationTotal - translationTotals.both) + ' items</button></div>';
      const quickAction = translationPanel.querySelector("#showTranslationWorkBtn");
      if (quickAction) {
        quickAction.addEventListener("click", () => {
          manageSearch.value = "";
          manageTypeFilter.value = "all";
          manageTranslationFilter.value = "needs";
          renderManageList();
          $("#manageContent").scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
    }

    activity.sort((a, b) => b.stamp - a.stamp);
    const latest = activity.slice(0, 5);
    recentActivity.innerHTML = latest.length ? latest.map(item =>
      '<div class="manage-item"><div class="manage-info"><span class="manage-type">' +
      escapeHtml(item.label) + '</span><strong>' + escapeHtml(item.title) +
      '</strong><small class="muted">' +
      (item.stamp ? escapeHtml(new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(item.stamp))) : "Date unavailable") +
      '</small></div></div>'
    ).join("") : '<p class="muted">No recent activity yet.</p>';

    overviewStatus.textContent = failed
      ? "Some collections could not load. Check Firestore rules and browser connection."
      : "Dashboard refreshed successfully.";
  } catch (err) {
    console.error("Dashboard overview failed:", err);
    overviewStats.innerHTML = '<p class="muted">Dashboard data could not be loaded.</p>';
    recentActivity.innerHTML = '<p class="muted">Recent activity is unavailable.</p>';
    overviewStatus.textContent = err.message || "Dashboard failed to load. Please refresh.";
  }
}

// =====================================
// IMAGE PREVIEW
// =====================================

let imagePreviewDialog;

function openImagePreview(src, title) {
  if (!imagePreviewDialog) {
    imagePreviewDialog = document.createElement("dialog");
    imagePreviewDialog.className = "image-preview-dialog";
    imagePreviewDialog.innerHTML = '<div class="image-preview-head"><strong class="image-preview-title"></strong><button class="btn ghost image-preview-close" type="button" aria-label="Close image preview">Close ✕</button></div><img class="image-preview-full" alt="">';
    document.body.appendChild(imagePreviewDialog);
    imagePreviewDialog.querySelector(".image-preview-close").addEventListener("click", () => imagePreviewDialog.close());
    imagePreviewDialog.addEventListener("click", event => {
      if (event.target === imagePreviewDialog) imagePreviewDialog.close();
    });
  }

  imagePreviewDialog.querySelector(".image-preview-title").textContent = title;
  const image = imagePreviewDialog.querySelector(".image-preview-full");
  image.src = src;
  image.alt = title;
  if (!imagePreviewDialog.open) imagePreviewDialog.showModal();
}

// =====================================
// MANAGE EXISTING CONTENT
// =====================================

const TYPE_LABELS = {
  certificates: "Certificate",
  gallery: "Photo",
  videos: "Video",
  updates: "News",
  projects: "Project",
  posts: "Blog"
};

let manageRows = [];

const manageSearch = $("#manageSearch");
const manageTypeFilter = $("#manageTypeFilter");
const manageTranslationFilter = $("#manageTranslationFilter");
const manageTranslationSummary = $("#manageTranslationSummary");

manageSearch.addEventListener("input", renderManageList);
manageTypeFilter.addEventListener("change", renderManageList);
manageTranslationFilter.addEventListener("change", renderManageList);

function getStoredLanguageValues(row, field) {
  const source = row || {};
  const enKey = field + "En";
  const bnKey = field + "Bn";
  const hasEnglishField = Object.prototype.hasOwnProperty.call(source, enKey);
  const hasBanglaField = Object.prototype.hasOwnProperty.call(source, bnKey);
  const legacy = String(source[field] ?? "").trim();
  let en = hasEnglishField ? String(source[enKey] || "").trim() : "";
  let bn = hasBanglaField ? String(source[bnKey] || "").trim() : "";

  if (!hasEnglishField && !hasBanglaField && legacy) {
    if (/[\u0980-\u09FF]/.test(legacy)) bn = legacy;
    else en = legacy;
  } else if (!hasEnglishField && legacy && legacy !== bn) {
    if (/[\u0980-\u09FF]/.test(legacy)) { if (!bn) bn = legacy; }
    else en = legacy;
  } else if (!hasBanglaField && legacy && legacy !== en) {
    if (/[\u0980-\u09FF]/.test(legacy)) bn = legacy;
    else if (!en) en = legacy;
  }
  return { en, bn };
}

function getTranslationStatus(row) {
  const titleValues = getStoredLanguageValues(row, "title");
  const descriptionValues = getStoredLanguageValues(row, "description");
  const englishTitle = titleValues.en;
  const banglaTitle = titleValues.bn;
  const englishDescription = descriptionValues.en;
  const banglaDescription = descriptionValues.bn;
  const hasDescription = Boolean(englishDescription || banglaDescription);
  const englishComplete = Boolean(englishTitle && (!hasDescription || englishDescription));
  const banglaComplete = Boolean(banglaTitle && (!hasDescription || banglaDescription));
  const missing = [];

  if (!englishTitle) missing.push("English title");
  if (!banglaTitle) missing.push("Bangla title");
  if (hasDescription && !englishDescription) missing.push("English description");
  if (hasDescription && !banglaDescription) missing.push("Bangla description");

  if (englishComplete && banglaComplete) return { key: "both", label: "English + Bangla complete", missing };
  if (englishTitle && banglaTitle) return { key: "partial", label: "Partial translation", missing };
  if (englishTitle) return { key: "english", label: "English only", missing };
  if (banglaTitle) return { key: "bangla", label: "Bangla only", missing };
  return { key: "missing", label: "Missing title", missing };
}

async function loadManageList() {
  const list = $("#manageList");

  if (!db) {
    list.innerHTML = "";
    return;
  }

  list.innerHTML = '<p class="muted">Loading…</p>';
  const rows = [];
  const loadErrors = [];
  let restoredCount = 0;
  let restoreErrors = 0;

  for (const type of Object.keys(TYPE_LABELS)) {
    try {
      // Do not use orderBy here: Firestore silently omits older documents
      // that do not have createdAt, preventing their publish status repair.
      const snap = await getDocs(collection(db, type));
      snap.forEach(d => {
        rows.push({ ...d.data(), type, id: d.id });
      });
    } catch (err) {
      console.error(`Could not load ${type}`, err);
      loadErrors.push(type);
    }
  }

  // Restore legacy content without changing items explicitly saved as drafts.
  for (const row of rows) {
    if (typeof row.published !== "boolean") {
      try {
        await updateDoc(doc(db, row.type, row.id), {
          published: true,
          updatedAt: serverTimestamp()
        });
        row.published = true;
        restoredCount++;
      } catch (migrationError) {
        restoreErrors++;
        console.error("Could not restore legacy published content:", row.type, row.id, migrationError);
      }
    }
  }

  const migrationStatus = $("#manageMigrationStatus");
  if (migrationStatus) {
    const parts = [`Loaded ${rows.length} items.`];
    if (restoredCount) parts.push(`Restored ${restoredCount} older items as published.`);
    if (restoreErrors) parts.push(`${restoreErrors} items could not be restored; check Firestore permissions.`);
    if (loadErrors.length) parts.push(`Could not load: ${loadErrors.join(", ")}.`);
    migrationStatus.textContent = parts.join(" ");
  }

  rows.sort((a, b) => {
    const at = a.createdAt && a.createdAt.toMillis ? a.createdAt.toMillis() : 0;
    const bt = b.createdAt && b.createdAt.toMillis ? b.createdAt.toMillis() : 0;
    return bt - at;
  });

  manageRows = rows;
  renderManageList();
  renderMediaLibrary();
}

function renderManageList() {
  const list = $("#manageList");
  if (!list) return;

  if (!manageRows.length) {
    list.innerHTML = '<p class="muted">Nothing published yet.</p>';
    return;
  }

  const searchTerm = manageSearch.value.trim().toLocaleLowerCase();
  const selectedType = manageTypeFilter.value;
  const selectedTranslation = manageTranslationFilter.value;
  const searchRows = manageRows.filter(row => {
    const searchable = [row.titleEn, row.titleBn, row.title, row.descriptionEn, row.descriptionBn, row.description]
      .filter(Boolean).join(" ").toLocaleLowerCase();
    const matchesSearch = !searchTerm || searchable.includes(searchTerm);
    const matchesType = selectedType === "all" || row.type === selectedType;
    return matchesSearch && matchesType;
  });

  if (manageTranslationSummary) {
    const counts = { both: 0, english: 0, bangla: 0, partial: 0, missing: 0 };
    searchRows.forEach(row => counts[getTranslationStatus(row).key]++);
    manageTranslationSummary.textContent =
      `Matching items: ${searchRows.length} · Both: ${counts.both} · English only: ${counts.english} · Bangla only: ${counts.bangla} · Partial: ${counts.partial} · Missing: ${counts.missing}`;
  }

  const visibleRows = searchRows.filter(row => {
    const status = getTranslationStatus(row).key;
    if (selectedTranslation === "needs") return status !== "both";
    return selectedTranslation === "all" || status === selectedTranslation;
  });

  if (!visibleRows.length) {
    list.innerHTML = '<p class="muted">No content matches your search or filter.</p>';
    return;
  }

  list.innerHTML = "";

  visibleRows.forEach(row => {
    const item = document.createElement("div");
    item.className = "manage-item";

    const thumb = row.imageUrl
      ? '<button class="manage-preview" type="button" aria-label="Preview image for ' + escapeHtml(row.title || "content") + '"><img src="' + escapeHtml(row.imageUrl) + '" alt="" class="manage-thumb"></button>'
      : "";

    item.innerHTML = `
      ${thumb}
      <div class="manage-info">
        <span class="manage-type">${TYPE_LABELS[row.type]}</span>
        <span class="manage-type translation-status">${escapeHtml(getTranslationStatus(row).label)}</span>
        ${getTranslationStatus(row).missing.length ? `<small class="translation-missing-detail">Missing: ${escapeHtml(getTranslationStatus(row).missing.join(", "))}</small>` : ""}
        <strong>${escapeHtml(row.titleEn || row.title || row.titleBn || "(untitled)")}</strong>
        ${row.titleBn && row.titleBn !== (row.titleEn || row.title) ? `<small class="muted">${escapeHtml(row.titleBn)}</small>` : ""}
      </div>
      <div class="manage-actions">
        <span class="manage-status ${row.published === false ? "is-draft" : "is-published"}">${row.published === false ? "DRAFT" : "PUBLISHED"}</span>
        <button class="btn ghost manage-edit" type="button">Edit</button>
        <button class="btn ghost manage-toggle" type="button">${row.published === false ? "Publish" : "Unpublish"}</button>
        <button class="btn ghost manage-delete" type="button">Delete</button>
      </div>
    `;

    const previewButton = item.querySelector(".manage-preview");
    if (previewButton) {
      previewButton.addEventListener("click", () => openImagePreview(row.imageUrl, row.title || "Content image"));
    }

    item.querySelector(".manage-edit")
      .addEventListener("click", () => startEdit(row));
    item.querySelector(".manage-toggle").addEventListener("click", async event => {
      const button = event.currentTarget;
      event.preventDefault();
      event.stopPropagation();

      // Update only the exact document represented by this row.
      const targetType = row.type;
      const targetId = row.id;
      const nextPublished = row.published === false;
      const actionLabel = nextPublished ? "Publish" : "Unpublish";
      if (!window.confirm(`${actionLabel} only "${row.title || "this item"}"? Other content will not be changed.`)) return;

      button.disabled = true;
      try {
        await updateDoc(doc(db, targetType, targetId), {
          published: nextPublished,
          updatedAt: serverTimestamp()
        });

        // Change only this in-memory row; never bulk-toggle the list.
        const targetRow = manageRows.find(item => item.type === targetType && item.id === targetId);
        if (targetRow) targetRow.published = nextPublished;
        renderManageList();
        renderMediaLibrary();
      } catch (error) {
        console.error("Could not change publishing status:", targetType, targetId, error);
        alert("Could not update this item's publishing status. Please try again.");
        button.disabled = false;
      }
    });
    item.querySelector(".manage-delete")
      .addEventListener("click", () => deleteItem(row));

    list.appendChild(item);
  });
}


const mediaSearch = $("#mediaSearch");
const mediaTypeFilter = $("#mediaTypeFilter");
const mediaStatusFilter = $("#mediaStatusFilter");
mediaSearch.addEventListener("input", renderMediaLibrary);
mediaTypeFilter.addEventListener("change", renderMediaLibrary);
mediaStatusFilter.addEventListener("change", renderMediaLibrary);

let adminMediaVideoDialog = null;

function getAdminMediaVideoSource(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (/\.(mp4|webm|ogg|mov|m4v)$/i.test(url.pathname)) {
      return { kind: "direct", src: url.href };
    }
    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0] || "";
      return /^[A-Za-z0-9_-]{11}$/.test(id)
        ? { kind: "embed", src: "https://www.youtube-nocookie.com/embed/" + id }
        : null;
    }
    if (["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(host)) {
      const parts = url.pathname.split("/").filter(Boolean);
      const id = url.searchParams.get("v") || (["embed", "shorts", "live"].includes(parts[0]) ? parts[1] : "");
      return /^[A-Za-z0-9_-]{11}$/.test(id || "")
        ? { kind: "embed", src: "https://www.youtube-nocookie.com/embed/" + id }
        : null;
    }
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const id = url.pathname.split("/").filter(Boolean).find(part => /^\d+$/.test(part));
      return id ? { kind: "embed", src: "https://player.vimeo.com/video/" + id } : null;
    }
    if (host === "drive.google.com") {
      const parts = url.pathname.split("/").filter(Boolean);
      const index = parts.indexOf("file");
      const id = (index >= 0 && parts[index + 1] === "d" ? parts[index + 2] : "") || url.searchParams.get("id");
      return id && /^[A-Za-z0-9_-]{10,}$/.test(id)
        ? { kind: "embed", src: "https://drive.google.com/file/d/" + id + "/preview" }
        : null;
    }
  } catch {}
  return null;
}

function openAdminMediaVideoPreview(source, title) {
  if (!adminMediaVideoDialog) {
    adminMediaVideoDialog = document.createElement("dialog");
    adminMediaVideoDialog.className = "public-video-dialog";
    adminMediaVideoDialog.innerHTML = '<div class="public-video-dialog-head"><h3 class="admin-media-video-title"></h3><button class="public-video-dialog-close" type="button" aria-label="Close video preview">×</button></div><iframe class="public-video-frame" title="Media video preview" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" hidden></iframe><video class="public-video-native" controls playsinline hidden></video>';
    document.body.appendChild(adminMediaVideoDialog);
    adminMediaVideoDialog.querySelector(".public-video-dialog-close").addEventListener("click", () => adminMediaVideoDialog.close());
    adminMediaVideoDialog.addEventListener("click", event => {
      if (event.target === adminMediaVideoDialog) adminMediaVideoDialog.close();
    });
    adminMediaVideoDialog.addEventListener("close", () => {
      const frame = adminMediaVideoDialog.querySelector("iframe");
      const video = adminMediaVideoDialog.querySelector("video");
      frame.src = "about:blank";
      video.pause();
      video.removeAttribute("src");
      video.load();
    });
  }
  const frame = adminMediaVideoDialog.querySelector("iframe");
  const video = adminMediaVideoDialog.querySelector("video");
  adminMediaVideoDialog.querySelector(".admin-media-video-title").textContent = title;
  frame.hidden = source.kind !== "embed";
  video.hidden = source.kind !== "direct";
  if (source.kind === "embed") frame.src = source.src;
  else { video.src = source.src; video.load(); }
  if (!adminMediaVideoDialog.open) adminMediaVideoDialog.showModal();
}

// =====================================
// ADMIN MEDIA LIBRARY
// =====================================

function renderMediaLibrary() {
  const grid = $("#mediaGrid");
  const count = $("#mediaCount");
  const summary = $("#mediaSummary");
  if (!grid || !count) return;

  const mediaRows = manageRows.filter(row =>
    (typeof row.imageUrl === "string" && /^https:\/\//i.test(row.imageUrl)) ||
    (row.type === "videos" && typeof row.url === "string" && /^https:\/\//i.test(row.url))
  );
  const photoTotal = mediaRows.filter(row => row.type !== "videos").length;
  const videoTotal = mediaRows.length - photoTotal;
  count.textContent = mediaRows.length + (mediaRows.length === 1 ? " media item" : " media items");

  const term = mediaSearch.value.trim().toLocaleLowerCase();
  const selectedType = mediaTypeFilter.value;
  const selectedStatus = mediaStatusFilter ? mediaStatusFilter.value : "all";
  const visible = mediaRows.filter(row => {
    const searchable = [row.titleEn, row.titleBn, row.title, row.descriptionEn, row.descriptionBn, row.description]
      .filter(Boolean).join(" ").toLocaleLowerCase();
    const matchesStatus = selectedStatus === "all" ||
      (selectedStatus === "draft" ? row.published === false : row.published !== false);
    return (!term || searchable.includes(term)) &&
      (selectedType === "all" || row.type === selectedType) && matchesStatus;
  });

  if (summary) {
    summary.textContent = `Photos: ${photoTotal} · Videos: ${videoTotal} · Showing: ${visible.length} of ${mediaRows.length} · Published: ${mediaRows.filter(row => row.published !== false).length} · Draft: ${mediaRows.filter(row => row.published === false).length}`;
  }

  if (!visible.length) {
    grid.innerHTML = '<p class="muted media-empty">No media items match your search or filter.</p>';
    return;
  }

  grid.innerHTML = "";
  visible.forEach(row => {
    const card = document.createElement("article");
    card.className = "media-card";
    const isVideo = row.type === "videos";
    const previewImage = isVideo ? row.thumbnailUrl : row.imageUrl;
    const hasPreviewImage = typeof previewImage === "string" && /^https:\/\//i.test(previewImage);
    const videoSource = isVideo ? getAdminMediaVideoSource(row.url) : null;
    const title = row.titleEn || row.title || row.titleBn || "(untitled)";
    const isDraft = row.published === false;
    card.innerHTML = `
      ${hasPreviewImage
        ? (isVideo
          ? (videoSource
            ? '<button class="media-preview media-video-preview" type="button" aria-label="Preview video ' + escapeHtml(title) + '"><img src="' + escapeHtml(previewImage) + '" alt="" loading="lazy"><span class="media-video-play-mark" aria-hidden="true">▶</span></button>'
            : '<a class="media-preview media-video-preview" href="' + escapeHtml(row.url) + '" target="_blank" rel="noopener noreferrer" aria-label="Open video ' + escapeHtml(title) + '"><img src="' + escapeHtml(previewImage) + '" alt="" loading="lazy"><span class="media-video-play-mark" aria-hidden="true">▶</span></a>')
          : '<button class="media-preview" type="button" aria-label="Preview ' + escapeHtml(title) + '"><img src="' + escapeHtml(previewImage) + '" alt="' + escapeHtml(title) + '" loading="lazy"></button>')
        : (isVideo
          ? '<a class="media-video-link" href="' + escapeHtml(row.url) + '" target="_blank" rel="noopener noreferrer">▶ Open video ↗</a>'
          : '<div class="media-preview media-preview-empty" aria-hidden="true">IMAGE</div>')}
      <div class="media-card-info">
        <div class="media-card-meta">
          <span class="manage-type">${escapeHtml(TYPE_LABELS[row.type] || "Content")}</span>
          <span class="manage-status ${isDraft ? "is-draft" : "is-published"}">${isDraft ? "DRAFT" : "PUBLISHED"}</span>
        </div>
        <strong>${escapeHtml(title)}</strong>
        ${row.titleBn && row.titleBn !== title ? '<small class="muted media-card-bn">' + escapeHtml(row.titleBn) + '</small>' : ""}
        ${isVideo ? '<a class="media-open-link" href="' + escapeHtml(row.url) + '" target="_blank" rel="noopener noreferrer">Open video ↗</a>' : ""}
        <div class="media-card-actions">
          <button class="btn ghost media-card-copy" type="button">Copy link</button>
          <button class="btn ghost media-card-edit" type="button">Edit details</button>
        </div>
      </div>
    `;
    const previewSurface = card.querySelector(".media-preview");
    const previewImageNode = previewSurface?.querySelector("img");
    if (previewSurface && previewImageNode) {
      previewImageNode.addEventListener("error", () => {
        previewImageNode.remove();
        const fallback = document.createElement("span");
        fallback.className = "media-preview-fallback";
        fallback.textContent = isVideo ? "VIDEO THUMBNAIL UNAVAILABLE" : "IMAGE PREVIEW UNAVAILABLE";
        previewSurface.appendChild(fallback);
      }, { once: true });
    }
    if (!isVideo && hasPreviewImage) {
      card.querySelector(".media-preview").addEventListener("click", () =>
        openImagePreview(row.imageUrl, title)
      );
    } else if (isVideo && hasPreviewImage && videoSource) {
      card.querySelector(".media-preview").addEventListener("click", () =>
        openAdminMediaVideoPreview(videoSource, title)
      );
    }
    const copyButton = card.querySelector(".media-card-copy");
    copyButton.addEventListener("click", async () => {
      const mediaUrl = isVideo ? row.url : row.imageUrl;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(mediaUrl);
        } else {
          const temporary = document.createElement("textarea");
          temporary.value = mediaUrl;
          temporary.setAttribute("readonly", "");
          temporary.style.position = "fixed";
          temporary.style.opacity = "0";
          document.body.appendChild(temporary);
          temporary.select();
          const copied = document.execCommand("copy");
          temporary.remove();
          if (!copied) throw new Error("Clipboard copy is unavailable");
        }
        copyButton.textContent = "Copied ✓";
        copyButton.classList.add("is-copied");
      } catch (error) {
        console.error("Could not copy media link:", error);
        copyButton.textContent = "Copy failed";
      }
      copyButton.disabled = true;
      window.setTimeout(() => {
        copyButton.disabled = false;
        copyButton.textContent = "Copy link";
        copyButton.classList.remove("is-copied");
      }, 1800);
    });
    card.querySelector(".media-card-edit").addEventListener("click", () => startEdit(row));
    grid.appendChild(card);
  });
}

// =====================================
// EDIT CONTENT
// =====================================

function startEdit(row) {
  editingItem = { type: row.type, id: row.id, imageUrl: row.imageUrl || "", thumbnailUrl: row.thumbnailUrl || "", url: row.url || "" };
  typeField.value = row.type;
  typeField.disabled = true;
  syncFields();

  const form = $("#contentForm");
  const titleValues = getStoredLanguageValues(row, "title");
  const descriptionValues = getStoredLanguageValues(row, "description");
  form.elements.title.value = titleValues.en;
  form.elements.titleBn.value = titleValues.bn;
  form.elements.description.value = descriptionValues.en;
  form.elements.descriptionBn.value = descriptionValues.bn;
  richEditors.titleEn.editor.innerHTML = cleanRichHtml(titleValues.en);
  richEditors.titleBn.editor.innerHTML = cleanRichHtml(titleValues.bn);
  richEditors.descriptionEn.editor.innerHTML = cleanRichHtml(descriptionValues.en);
  richEditors.descriptionBn.editor.innerHTML = cleanRichHtml(descriptionValues.bn);
  form.elements.url.value = row.url || "";
  form.elements.thumbnailUrl.value = row.thumbnailUrl || "";
  if (form.elements.isOffer) form.elements.isOffer.checked = row.isOffer === true;
  if (form.elements.discountPercent) form.elements.discountPercent.value = row.discountPercent ?? "";
  if (form.elements.startDate) form.elements.startDate.value = row.startDate || "";
  if (form.elements.endDate) form.elements.endDate.value = row.endDate || "";
  form.elements.photo.value = "";
  form.elements.videoFile.value = "";
  const previousVideoNote = $("#videoEditSourceNote");
  if (previousVideoNote) previousVideoNote.remove();
  if (row.type === "videos") {
    const note = document.createElement("div");
    note.id = "videoEditSourceNote";
    note.className = "admin-video-edit-note";
    const heading = document.createElement("strong");
    heading.textContent = "CURRENT VIDEO SOURCE";
    const detail = document.createElement("p");
    detail.textContent = row.url
      ? "The current video is kept unless you replace it. To change it, edit the video link below or choose a new MP4 file. If both are provided, the MP4 file takes priority."
      : "No current video link is saved. Add a video link or choose an MP4 file below.";
    note.append(heading, detail);
    if (row.url && /^https:\/\//i.test(row.url)) {
      const currentLink = document.createElement("a");
      currentLink.href = row.url;
      currentLink.target = "_blank";
      currentLink.rel = "noopener noreferrer";
      currentLink.textContent = "Open current video ↗";
      note.appendChild(currentLink);
    }
    const sourceField = $("#urlField");
    sourceField.insertAdjacentElement("afterend", note);
  }
  if (form.elements.orderGuide) form.elements.orderGuide.checked = row.orderGuide === true;
  if (row.titleFormat) {
    titleFormatInputs.bold.checked = row.titleFormat.bold === true;
    titleFormatInputs.underline.checked = row.titleFormat.underline === true;
    titleFormatInputs.italic.checked = row.titleFormat.italic === true;
  }
  $("#publishState").value = row.published === false ? "draft" : "published";
  if (["certificates", "gallery"].includes(row.type) && row.imageUrl) {
    photoInput.required = false;
    photoInput.title = "Leave empty to keep the current image. Choose a new file to replace it.";
    photoInput.setAttribute("aria-label", "Choose a replacement certificate image; leave empty to keep current image");
  }

  submitButton.textContent = "Save Content";
  $("#publishState").value = row.published === false ? "draft" : "published";
  cancelEditButton.hidden = false;
  $("#contentStatus").textContent = `Editing ${TYPE_LABELS[row.type]}.`;
  // The editor is a separate hidden workspace tab; reveal it before scrolling.
  setAdminView("contentEditor", { scroll: false });
  requestAnimationFrame(() => $("#contentForm").scrollIntoView({ behavior: "smooth", block: "start" }));
}

// =====================================
// DELETE CONTENT
// =====================================

async function deleteItem(row) {
  if (!confirm(`Delete "${row.title}"? This cannot be undone.`)) {
    return;
  }

  try {
    await deleteDoc(doc(db, row.type, row.id));
    loadManageList();

  } catch (err) {
    alert("Delete failed. Check Firestore rules and admin permissions.");
    console.error(err);
  }
}

// =====================================
// ADMIN INBOX: CONTACT MESSAGES & SERVICE ORDERS
// =====================================

const inboxList = $("#inboxList");
const inboxFilter = $("#inboxFilter");
const inboxSearch = $("#inboxSearch");
const inboxOrderStatusFilter = $("#inboxOrderStatusFilter");
const inboxOrderSummary = $("#inboxOrderSummary");
const inboxStatus = $("#inboxStatus");
const inboxNotificationBtn = $("#inboxNotificationBtn");
let inboxRefreshTimer = null;
let inboxRows = [];

inboxNotificationBtn.addEventListener("click", () => {
  inboxFilter.value = "new";
  loadInbox();
  setAdminView("adminInbox");
});

const inboxTypeTabs = [...document.querySelectorAll("[data-inbox-type]")];
function syncInboxTypeTabs() {
  const current = ["all", "messages", "orders"].includes(inboxFilter.value) ? inboxFilter.value : "all";
  inboxTypeTabs.forEach(tab => {
    const active = tab.dataset.inboxType === current;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-pressed", String(active));
  });
}
inboxTypeTabs.forEach(tab => {
  tab.addEventListener("click", () => {
    inboxFilter.value = tab.dataset.inboxType;
    syncInboxTypeTabs();
    renderInbox();
  });
});
inboxFilter.addEventListener("change", () => { syncInboxTypeTabs(); renderInbox(); });
inboxSearch.addEventListener("input", renderInbox);
inboxOrderStatusFilter.addEventListener("change", renderInbox);
syncInboxTypeTabs();

function formatInboxDate(value) {
  if (!value) return "Date unavailable";
  const date = value.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(date);
}

async function loadInbox() {
  if (!db || !inboxList) return;
  inboxList.innerHTML = '<p class="muted">Loading inbox…</p>';
  inboxStatus.textContent = "";
  const rows = [];
  for (const type of ["messages", "orders"]) {
    try {
      const snap = await getDocs(query(collection(db, type), orderBy("createdAt", "desc")));
      snap.forEach(d => rows.push({ ...d.data(), type, id: d.id }));
    } catch (err) {
      console.error("Could not load " + type, err);
      inboxStatus.textContent = "Some inbox items could not be loaded. Check Firestore permissions.";
    }
  }
  rows.sort((a, b) => {
    const at = a.createdAt && a.createdAt.toMillis ? a.createdAt.toMillis() : 0;
    const bt = b.createdAt && b.createdAt.toMillis ? b.createdAt.toMillis() : 0;
    return bt - at;
  });
  inboxRows = rows;
  const unreadCount = inboxRows.filter(row => (row.status || "new") === "new").length;
  inboxNotificationBtn.textContent = unreadCount ? `🔔 New alerts (${unreadCount})` : "🔔 No new alerts";
  inboxNotificationBtn.classList.toggle("has-alerts", unreadCount > 0);
  inboxNotificationBtn.setAttribute("aria-label", unreadCount
    ? `${unreadCount} unread messages or service orders. Open inbox.`
    : "No unread messages or service orders. Open inbox.");
  renderInbox();
}

function renderInbox() {
  if (!inboxList) return;
  const filter = inboxFilter.value;
  const orderStatus = inboxOrderStatusFilter ? inboxOrderStatusFilter.value : "all";
  const term = inboxSearch.value.trim().toLocaleLowerCase();
  const orderRows = inboxRows.filter(row => row.type === "orders");
  const countStatus = status => orderRows.filter(row => (row.orderStatus || "New") === status).length;
  if (inboxOrderSummary) {
    inboxOrderSummary.textContent = `Orders: ${orderRows.length} total · ${countStatus("New")} new · ${countStatus("Processing")} processing · ${countStatus("Completed")} completed · ${countStatus("Cancelled")} cancelled`;
  }
  const visible = inboxRows.filter(row => {
    const matchesFilter = filter === "all"
      ? true
      : filter === "messages" || filter === "orders"
        ? row.type === filter
        : (row.status || "new") === filter;
    if (!matchesFilter) return false;
    if (row.type === "orders" && orderStatus !== "all" && (row.orderStatus || "New") !== orderStatus) return false;
    if (!term) return true;
    const searchable = [row.name, row.email, row.message, row.service, row.contact, row.serial, row.orderStatus, row.privateNote]
      .filter(value => value !== null && value !== undefined)
      .map(value => String(value))
      .join(" ")
      .toLocaleLowerCase();
    return searchable.includes(term);
  });
  if (!visible.length) {
    inboxList.innerHTML = '<p class="muted">No inbox items match your search or filter.</p>';
    return;
  }
  inboxList.innerHTML = "";
  visible.forEach(row => {
    const isMessage = row.type === "messages";
    const unread = (row.status || "new") === "new";
    const item = document.createElement("article");
    item.className = "manage-item";
    const title = isMessage ? (row.name || "Website visitor") : ("Order #" + (row.serial ?? "—") + " · " + (row.service || "Service request"));
    const detail = isMessage ? (row.message || "") : ("Customer: " + (row.name || "—") + " · Contact: " + (row.contact || "—"));
    const replyHref = isMessage
      ? "mailto:" + encodeURIComponent(row.email || "") + "?subject=" + encodeURIComponent("Re: Your message to XNANA")
      : "https://wa.me/" + String(row.contact || "").replace(/\D/g, "") + "?text=" + encodeURIComponent("Hello " + (row.name || "") + ", regarding your XNANA service request #" + (row.serial ?? "") + ".");
    item.innerHTML = '<div class="manage-info"><span class="manage-type">' + (isMessage ? "CONTACT MESSAGE" : "SERVICE ORDER") + ' · ' + (unread ? "NEW" : "READ") + '</span><strong>' + escapeHtml(title) + '</strong><p class="muted">' + escapeHtml(detail) + '</p><small class="muted">' + escapeHtml(isMessage ? (row.email || "") : "") + (isMessage ? " · " : "") + escapeHtml(formatInboxDate(row.createdAt)) + '</small></div><div class="manage-actions"><a class="btn ghost" href="' + escapeHtml(replyHref) + '" ' + (isMessage ? "" : 'target="_blank" rel="noopener noreferrer"') + '>' + (isMessage ? "Email Reply" : "WhatsApp") + '</a><button class="btn ghost inbox-toggle" type="button">' + (unread ? "Mark Read" : "Mark New") + '</button><button class="btn ghost manage-delete inbox-delete" type="button">Delete</button></div>' +
      (isMessage ? "" : '<div class="order-admin-fields"><label>Order progress<select class="order-progress"><option value="New">New</option><option value="Processing">Processing</option><option value="Completed">Completed</option><option value="Cancelled">Cancelled</option></select></label><label>Private admin note <textarea class="order-private-note" rows="2" maxlength="2000" placeholder="Only administrators can see this note.">' + escapeHtml(row.privateNote || "") + '</textarea></label><button class="btn order-save-fields" type="button">Save order update</button><span class="order-save-status muted" aria-live="polite"></span></div>');
    if (!isMessage) {
      const progress = item.querySelector(".order-progress");
      const note = item.querySelector(".order-private-note");
      const save = item.querySelector(".order-save-fields");
      const saveStatus = item.querySelector(".order-save-status");
      const completed = row.orderStatus === "Completed";
      progress.value = ["New", "Processing", "Completed", "Cancelled"].includes(row.orderStatus) ? row.orderStatus : "New";
      progress.disabled = completed;
      note.disabled = completed;
      save.hidden = completed;
      if (completed) {
        saveStatus.innerHTML = '<span class="order-done-mark">✓ DONE — This order is locked as completed.</span>';
        const completionText = "Hello " + (row.name || "Customer") + ", your XNANA service order #" + (row.serial ?? "") + " (" + (row.service || "service request") + ") has been completed. Thank you for choosing XNANA!";
        const phone = String(row.contact || "").replace(/\D/g, "");
        if (phone) {
          const reply = document.createElement("a");
          reply.className = "btn order-completion-reply";
          reply.href = "https://wa.me/" + phone + "?text=" + encodeURIComponent(completionText);
          reply.target = "_blank";
          reply.rel = "noopener noreferrer";
          reply.textContent = "Send completion message to customer";
          const fields = item.querySelector(".order-admin-fields");
          fields.appendChild(reply);
          const hint = document.createElement("small");
          hint.className = "muted";
          hint.textContent = "WhatsApp will open with a prepared message. Press Send there to deliver it.";
          fields.appendChild(hint);
        }
      }
      save.addEventListener("click", async () => {
        if (row.orderStatus === "Completed") return;
        const nextStatus = progress.value;
        const nextNote = note.value.trim().slice(0, 2000);
        save.disabled = true;
        saveStatus.textContent = "Saving…";
        try {
          await updateDoc(doc(db, "orders", row.id), {
            orderStatus: nextStatus,
            privateNote: nextNote,
            updatedAt: serverTimestamp()
          });
          row.orderStatus = nextStatus;
          row.privateNote = nextNote;
          if (nextStatus === "Completed") {
            progress.disabled = true;
            note.disabled = true;
            save.hidden = true;
            saveStatus.innerHTML = '<span class="order-done-mark">✓ DONE — This order is locked as completed.</span>';
            const phone = String(row.contact || "").replace(/\D/g, "");
            if (phone) {
              const completionText = "Hello " + (row.name || "Customer") + ", your XNANA service order #" + (row.serial ?? "") + " (" + (row.service || "service request") + ") has been completed. Thank you for choosing XNANA!";
              const reply = document.createElement("a");
              reply.className = "btn order-completion-reply";
              reply.href = "https://wa.me/" + phone + "?text=" + encodeURIComponent(completionText);
              reply.target = "_blank";
              reply.rel = "noopener noreferrer";
              reply.textContent = "Send completion message to customer";
              const fields = item.querySelector(".order-admin-fields");
              fields.appendChild(reply);
              const hint = document.createElement("small");
              hint.className = "muted";
              hint.textContent = "WhatsApp will open with a prepared message. Press Send there to deliver it.";
              fields.appendChild(hint);
            } else {
              saveStatus.textContent = "✓ DONE — Order locked. No customer phone number is available.";
            }
          } else {
            saveStatus.textContent = "Saved successfully.";
          }
        } catch (err) {
          console.error("Order admin fields update failed:", err);
          saveStatus.textContent = "Could not save. Check Firestore admin permissions.";
        } finally {
          save.disabled = false;
        }
      });
    }
    item.querySelector(".inbox-toggle").addEventListener("click", async () => {
      try {
        await updateDoc(doc(db, row.type, row.id), { status: unread ? "read" : "new", updatedAt: serverTimestamp() });
        loadInbox();
      } catch (err) {
        console.error("Inbox status update failed:", err);
        inboxStatus.textContent = "Could not update this item. Check Firestore permissions.";
      }
    });
    item.querySelector(".inbox-delete").addEventListener("click", async () => {
      if (!confirm("Delete " + (isMessage ? "this message" : "order #" + (row.serial ?? "")) + "? This cannot be undone.")) return;
      try {
        await deleteDoc(doc(db, row.type, row.id));
        loadInbox();
      } catch (err) {
        console.error("Inbox delete failed:", err);
        inboxStatus.textContent = "Could not delete this item. Check Firestore permissions.";
      }
    });
    inboxList.appendChild(item);
  });
}

// =====================================
// HTML ESCAPE
// =====================================

function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char])
  );
}
