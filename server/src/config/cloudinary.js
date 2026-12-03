import { createHash } from "node:crypto";
import { mediaUploadLimits } from "./env.js";

const IMAGE_FORMATS = ["jpg", "jpeg", "png", "webp"];
const VIDEO_FORMATS = ["mp4", "webm"];
const AUDIO_FORMATS = ["mp3", "wav", "m4a", "aac", "ogg"];
const MEDIA_FOLDER = "mindful/media";

export function getCloudinaryConfig(env = process.env) {
  const cloudName = String(env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey = String(env.CLOUDINARY_API_KEY || "").trim();
  const apiSecret = String(env.CLOUDINARY_API_SECRET || "").trim();
  if (!cloudName || !apiKey || !apiSecret) {
    const error = new Error("Media storage is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET on the server.");
    error.statusCode = 503;
    throw error;
  }
  if (!/^[a-z0-9-]+$/i.test(cloudName) || !/^[0-9]+$/.test(apiKey)) {
    const error = new Error("Cloudinary configuration is invalid");
    error.statusCode = 503;
    throw error;
  }
  return { cloudName, apiKey, apiSecret };
}

export function signCloudinaryParams(params, apiSecret) {
  const canonical = Object.keys(params).filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== "")
    .sort().map((key) => key + "=" + (Array.isArray(params[key]) ? params[key].join(",") : String(params[key]))).join("&");
  return createHash("sha1").update(canonical + apiSecret, "utf8").digest("hex");
}

export function createUploadSignature(resourceType, { env = process.env, now = () => Math.floor(Date.now() / 1000) } = {}) {
  if (!["image", "video", "audio"].includes(resourceType)) {
    const error = new Error("Select a supported image, video or audio resource type");
    error.statusCode = 400;
    throw error;
  }
  const config = getCloudinaryConfig(env);
  const limits = mediaUploadLimits(env);
  const formats = resourceType === "image" ? IMAGE_FORMATS : resourceType === "audio" ? AUDIO_FORMATS : VIDEO_FORMATS;
  const cloudinaryResourceType = resourceType === "image" ? "image" : "video";
  const params = { timestamp: now(), folder: MEDIA_FOLDER, allowed_formats: formats.join(",") };
  return {
    cloudName: config.cloudName,
    apiKey: config.apiKey,
    resourceType,
    cloudinaryResourceType,
    folder: MEDIA_FOLDER,
    timestamp: params.timestamp,
    signedParams: params,
    signature: signCloudinaryParams(params, config.apiSecret),
    allowedFormats: formats,
    maxBytes: resourceType === "image" ? limits.imageMaxBytes : resourceType === "audio" ? limits.audioMaxBytes : limits.videoMaxBytes,
    maxBatchCount: resourceType === "image" ? limits.imageBatchLimit : resourceType === "audio" ? limits.audioBatchLimit : limits.videoBatchLimit
  };
}

async function cloudinaryRequest(path, { method = "GET", body, env = process.env } = {}) {
  const config = getCloudinaryConfig(env);
  const url = "https://api.cloudinary.com/v1_1/" + config.cloudName + "/" + path;
  const headers = { Authorization: "Basic " + Buffer.from(config.apiKey + ":" + config.apiSecret).toString("base64") };
  let requestBody;
  if (body) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    requestBody = new URLSearchParams(body);
  }
  const response = await fetch(url, { method, headers, body: requestBody, signal: AbortSignal.timeout(15000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data.error?.message || data.message || `Cloudinary returned HTTP ${response.status}`;
    const error = new Error(detail);
    error.statusCode = response.status === 404 ? 404 : response.status === 429 ? 503 : 502;
    throw error;
  }
  return data;
}

export async function fetchCloudinaryAsset(publicId, resourceType, options = {}) {
  const query = new URLSearchParams();
  query.append("public_ids[]", publicId);
  query.set("max_results", "1");
  const data = await cloudinaryRequest("resources/" + resourceType + "/upload?" + query.toString(), options);
  return data.resources?.find((resource) => resource.public_id === publicId) || null;
}

export async function destroyCloudinaryAsset(publicId, resourceType, options = {}) {
  const data = await cloudinaryRequest("resources/" + resourceType + "/upload", {
    ...options,
    method: "DELETE",
    body: { "public_ids[]": publicId }
  });
  const result = data.deleted?.[publicId];
  if (result !== "deleted" && result !== "not_found" && result !== "not found") {
    const error = new Error("Cloudinary did not confirm media deletion");
    error.statusCode = 502;
    throw error;
  }
  return result;
}

export const mediaStoragePolicy = Object.freeze({ folder: MEDIA_FOLDER, imageFormats: IMAGE_FORMATS, videoFormats: VIDEO_FORMATS, audioFormats: AUDIO_FORMATS });
