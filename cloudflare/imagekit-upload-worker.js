const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const VIDEO_TYPES = new Set(["video/mp4"]);
const FIREBASE_KEYS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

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
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...cors
    }
  });
}

async function hasValidImageSignature(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (file.type === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (file.type === "image/png") {
    return bytes.length >= 8 &&
      bytes[0] === 0x89 && bytes[1] === 0x50 &&
      bytes[2] === 0x4e && bytes[3] === 0x47 &&
      bytes[4] === 0x0d && bytes[5] === 0x0a &&
      bytes[6] === 0x1a && bytes[7] === 0x0a;
  }
  if (file.type === "image/webp") {
    return bytes.length >= 12 &&
      bytes[0] === 0x52 && bytes[1] === 0x49 &&
      bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 &&
      bytes[10] === 0x42 && bytes[11] === 0x50;
  }
  return false;
}

function decodeBase64Url(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - base64.length % 4) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function verifyAdminToken(token, projectId) {
  const parts = token.split(".");
  if (parts.length !== 3) return false;

  let header;
  let claims;
  try {
    header = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0])));
    claims = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1])));
  } catch {
    return false;
  }

  if (header.alg !== "RS256" || !header.kid) return false;

  const now = Math.floor(Date.now() / 1000);
  if (
    claims.aud !== projectId ||
    claims.iss !== "https://securetoken.google.com/" + projectId ||
    typeof claims.sub !== "string" ||
    claims.sub.length === 0 ||
    !Number.isFinite(Number(claims.exp)) ||
    Number(claims.exp) <= now ||
    !Number.isFinite(Number(claims.iat)) ||
    Number(claims.iat) > now + 60 ||
    (claims.admin !== true && claims.admin !== "true")
  ) return false;

  const keysResponse = await fetch(FIREBASE_KEYS_URL);
  if (!keysResponse.ok) return false;
  const keySet = await keysResponse.json();
  const jwk = (keySet.keys || []).find(key => key.kid === header.kid);
  if (!jwk) return false;

  const publicKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );

  return crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    publicKey,
    decodeBase64Url(parts[2]),
    new TextEncoder().encode(parts[0] + "." + parts[1])
  );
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

    // Reject obviously oversized multipart uploads before parsing the body.
    const declaredLength = Number(request.headers.get("Content-Length"));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_VIDEO_BYTES + 65536) {
      return json({ error: "Video must be 50 MB or smaller." }, 413, cors);
    }

    const authorization = request.headers.get("Authorization") || "";
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (!match) return json({ error: "Admin sign-in is required." }, 401, cors);

    try {
      const isAdmin = await verifyAdminToken(match[1], env.FIREBASE_PROJECT_ID);
      if (!isAdmin) return json({ error: "Admin permission could not be verified." }, 403, cors);

      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return json({ error: "Choose an image or MP4 video file." }, 400, cors);
      const isImage = IMAGE_TYPES.has(file.type);
      const isVideo = VIDEO_TYPES.has(file.type);
      if (!isImage && !isVideo) return json({ error: "Supported formats: JPG, PNG, WebP, and MP4." }, 415, cors);
      const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
      if (file.size < 1 || file.size > maxBytes) return json({ error: isVideo ? "Video must be 50 MB or smaller." : "Image must be 5 MB or smaller." }, 413, cors);
      if (isImage && !(await hasValidImageSignature(file))) {
        return json({ error: "The file content does not match a supported image format." }, 415, cors);
      }
      if (isVideo) {
        const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
        const isMp4 = signature.length >= 12 &&
          signature[4] === 0x66 && signature[5] === 0x74 &&
          signature[6] === 0x79 && signature[7] === 0x70;
        if (!isMp4) return json({ error: "The file content is not a valid MP4 video." }, 415, cors);
      }

      const rawName = String(form.get("fileName") || file.name || (isVideo ? "xnana-order-guide" : "certificate-image")).slice(0, 256);
      const extensionByType = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
        "video/mp4": ".mp4"
      };
      const baseName = rawName.split(/[\\/]/).pop().replace(/\.[^.]*$/, "");
      const safeBaseName = baseName.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 80) || (isVideo ? "xnana-order-guide" : "certificate-image");
      const safeName = safeBaseName + extensionByType[file.type];
      const uploadForm = new FormData();
      uploadForm.append("file", file, safeName);
      uploadForm.append("fileName", safeName);
      uploadForm.append("useUniqueFileName", "true");
      uploadForm.append("folder", isVideo ? "/xnana/videos" : "/xnana/certificates");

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
      if (typeof result.url !== "string" || !/^https:\/\//i.test(result.url)) {
        return json({ error: "ImageKit returned an invalid image URL." }, 502, cors);
      }

      return json({ url: result.url, fileId: result.fileId, name: result.name }, 200, cors);
    } catch {
      return json({ error: "Upload failed.", details: "Please check your connection and try again." }, 500, cors);
    }
  }
};