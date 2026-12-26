
import { firebaseConfig, firebaseReady } from "./firebase-config.js";

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  getFirestore,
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
// AUTH STATE & ADMIN PERMISSION
// =====================================

if (auth) {
  onAuthStateChanged(auth, async user => {
    if (!user) {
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

      loadManageList();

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

$("#logoutBtn").addEventListener("click", () => {
  if (auth) signOut(auth);
});

// =====================================
// CONTENT FORM FIELD SETTINGS
// =====================================

const typeField = $("#contentType");
const descField = $("#descriptionField");
const urlField = $("#urlField");
const photoField = $("#photoField");

const photoInput = photoField.querySelector("input");

const syncFields = () => {
  const type = typeField.value;

  photoField.hidden = type !== "certificates";

  // Use an image URL instead of file upload.
  photoInput.type = "url";
  photoInput.placeholder = "Paste direct image URL (https://...)";
  photoInput.accept = "";

  photoInput.required = type === "certificates";

  urlField.hidden =
    type === "updates" ||
    type === "certificates";

  descField.hidden = false;
};

typeField.addEventListener("change", syncFields);
syncFields();

// =====================================
// PUBLISH / UPDATE CONTENT
// =====================================

let editingItem = null;

const submitButton = $("#contentForm").querySelector('button[type="submit"]');
const cancelEditButton = $("#cancelEditBtn");

function resetContentEditor() {
  editingItem = null;
  typeField.disabled = false;
  $("#contentForm").reset();
  syncFields();
  submitButton.textContent = "Publish";
  cancelEditButton.hidden = true;
  $("#contentStatus").textContent = "";
  $("#uploadProgress").textContent = "";
}

cancelEditButton.addEventListener("click", resetContentEditor);

$("#contentForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!auth || !auth.currentUser) return;

  const form = e.currentTarget;
  const f = new FormData(form);

  const type = editingItem ? editingItem.type : f.get("type");

  const title = String(f.get("title") || "").trim();
  const description = String(f.get("description") || "").trim();
  const url = String(f.get("url") || "").trim();
  const imageUrl = String(f.get("photo") || "").trim();

  const status = $("#contentStatus");
  const progress = $("#uploadProgress");

  const button = form.querySelector('button[type="submit"]');

  status.textContent = "";
  progress.textContent = "";

  if (!title) {
    status.textContent = "A title is required.";
    return;
  }

  if (type === "certificates") {
    if (!imageUrl) {
      status.textContent = "Paste an image URL.";
      return;
    }

    if (!/^https:\/\//i.test(imageUrl)) {
      status.textContent = "Image URL must start with https://";
      return;
    }
  }

  if (type === "videos" && !url) {
    status.textContent = "Paste a video link.";
    return;
  }

  button.disabled = true;

  try {
    const payload = {
      title,
      updatedAt: serverTimestamp(),
      published: true
    };

    if (!editingItem) payload.createdAt = serverTimestamp();

    if (type === "updates") {
      payload.description = description;

    } else if (type === "videos") {
      payload.description = description;
      payload.url = url;

    } else if (type === "certificates") {
      payload.imageUrl = imageUrl;
      payload.description = description;

    } else {
      payload.description = description;
      payload.url = url;
    }

    const successMessage = editingItem ? "Updated successfully." : "Published successfully.";
    progress.textContent = editingItem ? "Saving changes..." : "Publishing...";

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
    status.textContent =
      "Publish failed. Check Firestore rules and admin permissions.";

    console.error("Publish Error:", err);

  } finally {
    button.disabled = false;
    progress.textContent = "";
  }
});

// =====================================
// MANAGE EXISTING CONTENT
// =====================================

const TYPE_LABELS = {
  certificates: "Certificate",
  videos: "Work video",
  updates: "Daily update",
  projects: "Project",
  posts: "Blog article"
};

async function loadManageList() {
  const list = $("#manageList");

  if (!db) {
    list.innerHTML = "";
    return;
  }

  list.innerHTML = '<p class="muted">Loading…</p>';

  const rows = [];

  for (const type of Object.keys(TYPE_LABELS)) {
    try {
      const snap = await getDocs(
        query(
          collection(db, type),
          orderBy("createdAt", "desc")
        )
      );

      snap.forEach(d => {
        rows.push({
          type,
          id: d.id,
          ...d.data()
        });
      });

    } catch (err) {
      console.error(`Could not load ${type}`, err);
    }
  }

  if (!rows.length) {
    list.innerHTML = '<p class="muted">Nothing published yet.</p>';
    return;
  }

  list.innerHTML = "";

  rows.forEach(row => {
    const item = document.createElement("div");
    item.className = "manage-item";

    const thumb = row.imageUrl
      ? `<img src="${escapeHtml(row.imageUrl)}" alt="" class="manage-thumb">`
      : "";

    item.innerHTML = `
      ${thumb}
      <div class="manage-info">
        <span class="manage-type">
          ${TYPE_LABELS[row.type]}
        </span>
        <strong>
          ${escapeHtml(row.title || "(untitled)")}
        </strong>
      </div>
      <div class="manage-actions">
        <button class="btn ghost manage-edit" type="button">Edit</button>
        <button class="btn ghost manage-delete" type="button">Delete</button>
      </div>
    `;

    item.querySelector(".manage-edit")
      .addEventListener("click", () => startEdit(row));

    item.querySelector(".manage-delete")
      .addEventListener("click", () => deleteItem(row));

    list.appendChild(item);
  });
}

// =====================================
// EDIT CONTENT
// =====================================

function startEdit(row) {
  editingItem = { type: row.type, id: row.id };
  typeField.value = row.type;
  typeField.disabled = true;
  syncFields();

  const form = $("#contentForm");
  form.elements.title.value = row.title || "";
  form.elements.description.value = row.description || "";
  form.elements.url.value = row.url || "";
  form.elements.photo.value = row.imageUrl || "";

  submitButton.textContent = "Save Changes";
  cancelEditButton.hidden = false;
  $("#contentStatus").textContent = `Editing ${TYPE_LABELS[row.type]}.`;
  $("#contentForm").scrollIntoView({ behavior: "smooth", block: "start" });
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
