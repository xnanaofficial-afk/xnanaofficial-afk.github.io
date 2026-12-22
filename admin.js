import { firebaseConfig, firebaseReady } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, deleteDoc, doc, query, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";

const $ = s => document.querySelector(s);
let auth, db, storage;
if (firebaseReady) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);
} else {
  $("#loginStatus").textContent = "Add your Firebase web configuration in firebase-config.js first.";
}

// ---- Login, with a progressive lockout after repeated failed attempts ----
// Firebase Auth itself already rate-limits sign-ins server-side; this just adds
// a visible client-side cooldown so brute-forcing the admin password is slower
// and obvious, even before Firebase's own protection kicks in.
const LOCK_KEY = "adminLoginFails";
const readFails = () => { try { return JSON.parse(localStorage.getItem(LOCK_KEY)) || { count: 0, until: 0 }; } catch { return { count: 0, until: 0 }; } };
const writeFails = (v) => { try { localStorage.setItem(LOCK_KEY, JSON.stringify(v)); } catch { /* ignore */ } };
const lockSecondsLeft = () => Math.max(0, Math.ceil((readFails().until - Date.now()) / 1000));
const lockDurationFor = (count) => {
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
    if (left <= 0) { clearInterval(lockTimer); $("#loginStatus").textContent = ""; return; }
    $("#loginStatus").textContent = `Too many failed attempts. Try again in ${left}s.`;
  };
  tick(); lockTimer = setInterval(tick, 1000);
};
if (lockSecondsLeft() > 0) showLockCountdown();

$("#loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!auth) return;
  if (lockSecondsLeft() > 0) { showLockCountdown(); return; }
  const f = new FormData(e.currentTarget);
  $("#loginStatus").textContent = "Signing in...";
  try {
    await signInWithEmailAndPassword(auth, f.get("email"), f.get("password"));
    writeFails({ count: 0, until: 0 });
  } catch (err) {
    const fails = readFails();
    const count = fails.count + 1;
    const until = Date.now() + lockDurationFor(count);
    writeFails({ count, until });
    if (until > Date.now()) showLockCountdown();
    else $("#loginStatus").textContent = "Sign-in failed. Check credentials and Firebase Authentication setup.";
    console.error(err);
  }
});

if (auth) onAuthStateChanged(auth, async user => {
  if (!user) { $("#loginPanel").hidden = false; $("#dashboard").hidden = true; return; }
  await user.getIdToken(true);
  const token = await user.getIdTokenResult();
  if (token.claims.admin !== true) {
    $("#loginStatus").textContent = "This account is signed in but is not authorized as an administrator.";
    await signOut(auth);
    return;
  }
  $("#loginPanel").hidden = true; $("#dashboard").hidden = false;
  loadManageList();
});
$("#logoutBtn").addEventListener("click", () => auth && signOut(auth));

// ---- Content form: fields change depending on the selected content type ----
const typeField = $("#contentType");
const descField = $("#descriptionField");
const urlField = $("#urlField");
const photoField = $("#photoField");

const syncFields = () => {
  const type = typeField.value;
  photoField.hidden = type !== "certificates";
  urlField.hidden = type === "updates" || type === "certificates";
  descField.hidden = false;
  photoField.querySelector("input").required = type === "certificates";
};
typeField.addEventListener("change", syncFields);
syncFields();

$("#contentForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!auth || !auth.currentUser) return;
  const form = e.currentTarget;
  const f = new FormData(form);
  const type = f.get("type");
  const title = String(f.get("title") || "").trim();
  const description = String(f.get("description") || "").trim();
  const url = String(f.get("url") || "").trim();
  const photo = form.querySelector('input[name="photo"]').files[0];
  const status = $("#contentStatus"); const progress = $("#uploadProgress");
  const button = form.querySelector('button[type="submit"]');
  status.textContent = ""; progress.textContent = "";
  if (!title) { status.textContent = "A title is required."; return; }
  if (type === "certificates" && !photo) { status.textContent = "Choose a photo to upload."; return; }

  button.disabled = true;
  try {
    const payload = { title, createdAt: serverTimestamp(), published: true };
    if (type === "updates") {
      payload.description = description;
    } else if (type === "videos") {
      if (!url) { status.textContent = "Paste a video link."; button.disabled = false; return; }
      payload.description = description; payload.url = url;
    } else if (type === "certificates") {
      progress.textContent = "Uploading photo...";
      const path = `certificates/${Date.now()}-${photo.name.replace(/[^a-zA-Z0-9_.-]/g, "_")}`;
      const fileRef = ref(storage, path);
      await uploadBytes(fileRef, photo, { contentType: photo.type });
      payload.imageUrl = await getDownloadURL(fileRef);
      payload.storagePath = path;
      payload.description = description;
      progress.textContent = "";
    } else {
      payload.description = description; payload.url = url;
    }
    await addDoc(collection(db, type), payload);
    status.textContent = "Published successfully.";
    form.reset(); syncFields();
    loadManageList();
  } catch (err) {
    status.textContent = "Publish failed. Check Firestore/Storage rules and admin permissions.";
    console.error(err);
  } finally {
    button.disabled = false;
  }
});

// ---- Manage existing content: list + delete ----
const TYPE_LABELS = { certificates: "Certificate", videos: "Work video", updates: "Daily update", projects: "Project", posts: "Blog article" };

async function loadManageList() {
  const list = $("#manageList");
  if (!db) { list.innerHTML = ""; return; }
  list.innerHTML = "<p class=\"muted\">Loading…</p>";
  const rows = [];
  for (const type of Object.keys(TYPE_LABELS)) {
    try {
      const snap = await getDocs(query(collection(db, type), orderBy("createdAt", "desc")));
      snap.forEach(d => rows.push({ type, id: d.id, ...d.data() }));
    } catch (err) { console.error(`Could not load ${type}`, err); }
  }
  if (!rows.length) { list.innerHTML = "<p class=\"muted\">Nothing published yet.</p>"; return; }
  list.innerHTML = "";
  rows.forEach(row => {
    const item = document.createElement("div");
    item.className = "manage-item";
    const thumb = row.imageUrl ? `<img src="${row.imageUrl}" alt="" class="manage-thumb">` : "";
    item.innerHTML = `${thumb}<div class="manage-info"><span class="manage-type">${TYPE_LABELS[row.type]}</span><strong>${escapeHtml(row.title || "(untitled)")}</strong></div><button class="btn ghost manage-delete" type="button">Delete</button>`;
    item.querySelector(".manage-delete").addEventListener("click", () => deleteItem(row));
    list.appendChild(item);
  });
}

async function deleteItem(row) {
  if (!confirm(`Delete "${row.title}"? This cannot be undone.`)) return;
  try {
    if (row.storagePath) {
      try { await deleteObject(ref(storage, row.storagePath)); } catch (err) { console.error("Storage delete failed", err); }
    }
    await deleteDoc(doc(db, row.type, row.id));
    loadManageList();
  } catch (err) {
    alert("Delete failed. Check Firestore rules and admin permissions.");
    console.error(err);
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
