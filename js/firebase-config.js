// Paste your Firebase web app configuration here.
// Firebase Console > Project settings > Your apps > SDK setup and configuration.
export const firebaseConfig = {
  apiKey: "PASTE_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "PASTE_MESSAGING_SENDER_ID",
  appId: "PASTE_APP_ID"
};
export const firebaseReady = !Object.values(firebaseConfig).some(v => String(v).includes("PASTE") || String(v).includes("YOUR_PROJECT_ID"));
