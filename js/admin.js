import { firebaseConfig, firebaseReady } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = s => document.querySelector(s);
let auth, db;
if (firebaseReady) { const app = initializeApp(firebaseConfig); auth = getAuth(app); db = getFirestore(app); }
else $("#loginStatus").textContent = "Add your Firebase web configuration in js/firebase-config.js first.";

$("#loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!auth) return;
  const f = new FormData(e.currentTarget);
  $("#loginStatus").textContent = "Signing in...";
  try { await signInWithEmailAndPassword(auth, f.get("email"), f.get("password")); }
  catch (err) { $("#loginStatus").textContent = "Sign-in failed. Check credentials and Firebase Authentication setup."; console.error(err); }
});
if (auth) onAuthStateChanged(auth, async user => {
  if (!user) { $("#loginPanel").hidden = false; $("#dashboard").hidden = true; return; }
  await user.getIdToken(true);
  const token = await user.getIdTokenResult();
  if (token.claims.admin !== true) { $("#loginStatus").textContent = "This account is signed in but is not authorized as an administrator."; await signOut(auth); return; }
  $("#loginPanel").hidden = true; $("#dashboard").hidden = false;
});
$("#logoutBtn").addEventListener("click", () => auth && signOut(auth));
$("#contentForm").addEventListener("submit", async e => {
  e.preventDefault(); if (!auth || !auth.currentUser) return;
  const form = e.currentTarget;
  const f = new FormData(form); const type = f.get("type");
  try {
    await addDoc(collection(db, type), { title: String(f.get("title")).trim(), description: String(f.get("description")).trim(), url: String(f.get("url")).trim(), createdAt: serverTimestamp(), published: true });
    $("#contentStatus").textContent = "Published successfully."; form.reset();
  } catch (err) { $("#contentStatus").textContent = "Publish failed. Check Firestore rules and admin permissions."; console.error(err); }
});
