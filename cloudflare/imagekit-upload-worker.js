/**
 * XNANA ImageKit upload proxy
 *
 * Cloudflare Worker settings:
 *   Secret: IMAGEKIT_PRIVATE_KEY = ImageKit private key
 *   Variable: FIREBASE_PROJECT_ID = xnana-cyber-security
 *   Variable: ALLOWED_ORIGIN = https://xnanaofficial-afk.github.io
 *
 * Do not put the ImageKit private key in source control or browser code.
 */
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function corsHeaders(origin, allowedOrigin) {
  return {
    "Access-Control-Allow-Origin": origin === allowedOrigin ? allowedOrigin : "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors }
  });
}

async function verifyAdminToken(token, projectId) {
  const response = await fetch(
    "https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(token),
    { headers: { "Accept": "application/json" } }
  );
  if (!response.ok) return false;

  const claims = await response.json();
  const now = Math.floor(Date.now() / 1000);

  return claims.aud === projectId &&
    claims.iss === "https://securetoken.google.com/" + projectId &&
    Number(claims.exp) > now &&
    Number(claims.iat) <= now + 60 &&
    typeof claims.sub === "string" &&
    claims.sub.length > 0 &&
    (claims.admin === true || claims.admin === "true");
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = env.ALLOWED_ORIGIN || "https://xnanaofficial-afk.github.io";
    const cors = corsHeaders(origin, allowedOrigin);

    if (request.method === "OPTIONS") {
      if (origin !== allowedOrigin) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: cors });
    }

    if (origin !== allowedOrigin) return json({ error: "Origin not allowed." }, 403, cors);
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, cors);

    if (!env.IMAGEKIT_PRIVATE_KEY || !env.FIREBASE_PROJECT_ID) {
      return json({ error: "Upload service is not configured." }, 503, cors);
    }

    const authorization = request.headers.get("Authorization") || "";
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (!match) return json({ error: "Admin sign-in is required." }, 401, cors);

    try {
      const isAdmin = await verifyAdminToken(match[1], env.FIREBASE_PROJECT_ID);
      if (!isAdmin) return json({ error: "Admin permission could not be verified." }, 403, cors);

      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return json({ error: "Choose an image file." }, 400, cors);
      if (!ALLOWED_TYPES.has(file.type)) return json({ error: "Only JPG, PNG, and WebP images are allowed." }, 415, cors);
      if (file.size < 1 || file.size > MAX_FILE_BYTES) return json({ error: "Image must be 5 MB or smaller." }, 413, cors);

      const rawName = String(form.get("fileName") || file.name || "certificate-image");
      const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 100) || "certificate-image";
      const uploadForm = new FormData();
      uploadForm.append("file", file, safeName);
      uploadForm.append("fileName", safeName);
      uploadForm.append("useUniqueFileName", "true");
      uploadForm.append("folder", "/xnana/certificates");

      const imageKitResponse = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
        method: "POST",
        headers: {
          "Authorization": "Basic " + btoa(env.IMAGEKIT_PRIVATE_KEY + ":")
        },
        body: uploadForm
      });

      const result = await imageKitResponse.json().catch(() => ({}));
      if (!imageKitResponse.ok) {
        return json({ error: "ImageKit upload failed.", details: result.message || "Please try again." }, 502, cors);
      }

      return json({ url: result.url, fileId: result.fileId, name: result.name }, 200, cors);
    } catch (error) {
      return json({ error: "Upload failed.", details: "Please check your connection and try again." }, 500, cors);
    }
  }
};
