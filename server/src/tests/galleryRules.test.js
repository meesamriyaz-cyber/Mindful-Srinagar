import test from "node:test";
import assert from "node:assert/strict";
import { createGallerySlug, isGalleryAssetPublic, publicGallery, validateGalleryPayload } from "../controllers/galleryController.js";

test("gallery slugs are normalized and URL-safe", () => {
  assert.equal(createGallerySlug("Mindful Centre — Community Workshop!"), "mindful-centre-community-workshop");
  assert.equal(createGallerySlug("   "), "gallery");
});

test("gallery drafts enforce bounded title, description, date and media count", () => {
  assert.deepEqual(validateGalleryPayload({ title: "Centre Activities" }, true), []);
  assert.match(validateGalleryPayload({ title: "x" }, true)[0], /title/);
  assert.match(validateGalleryPayload({ title: "Valid title", description: "x".repeat(1201) })[0], /description/);
  assert.match(validateGalleryPayload({ eventDate: "not-a-date" })[0], /date/);
  assert.match(validateGalleryPayload({ mediaItems: Array.from({ length: 101 }, (_, index) => String(index)) })[0], /100 media assets/);
});

test("public gallery assets exclude archived, withdrawn and unapproved identifiable media", () => {
  assert.equal(isGalleryAssetPublic({ status: "ready", identifiablePeople: false, consentStatus: "not-required" }), true);
  assert.equal(isGalleryAssetPublic({ status: "archived", identifiablePeople: false, consentStatus: "not-required" }), false);
  assert.equal(isGalleryAssetPublic({ status: "ready", identifiablePeople: true, consentStatus: "pending" }), false);
  assert.equal(isGalleryAssetPublic({ status: "ready", identifiablePeople: true, consentStatus: "verified", consentScope: "internal-only" }), false);
  assert.equal(isGalleryAssetPublic({ status: "ready", identifiablePeople: true, consentStatus: "verified", consentScope: "website" }), true);
  assert.equal(isGalleryAssetPublic({ status: "ready", identifiablePeople: false, consentStatus: "withdrawn" }), false);
});

test("public gallery serialization includes approved populated image URLs and uses a media fallback cover", () => {
  const image = {
    _id: "asset-image-1",
    title: "Community activity",
    caption: "A centre activity",
    altText: "People taking part in a centre activity",
    secureUrl: "https://res.cloudinary.com/mindful-demo/image/upload/activity.jpg",
    resourceType: "image",
    format: "jpg",
    status: "ready",
    identifiablePeople: false,
    consentStatus: "not-required"
  };
  const result = publicGallery({
    _id: "gallery-1",
    title: "Centre activities",
    slug: "centre-activities",
    category: "centre-activities",
    mediaItems: [image],
    coverMedia: null
  });
  assert.equal(result.coverMedia.secureUrl, image.secureUrl);
  assert.equal(result.mediaItems.length, 1);
  assert.equal(result.mediaItems[0].secureUrl, image.secureUrl);
  assert.equal(result.mediaItems[0].altText, image.altText);
});

test("public gallery serialization preserves mixed image, video and audio media while excluding non-public assets", () => {
  const image = {
    _id: "asset-image-1",
    title: "Community photo",
    caption: "A centre activity",
    altText: "A community activity",
    secureUrl: "https://res.cloudinary.com/mindful-demo/image/upload/activity.jpg",
    resourceType: "image",
    format: "jpg",
    status: "ready",
    identifiablePeople: false,
    consentStatus: "not-required"
  };
  const video = {
    _id: "asset-video-1",
    title: "Workshop video",
    caption: "Workshop highlights",
    altText: "Workshop participants",
    secureUrl: "https://res.cloudinary.com/mindful-demo/video/upload/workshop.mp4",
    resourceType: "video",
    format: "mp4",
    status: "ready",
    identifiablePeople: false,
    consentStatus: "not-required"
  };
  const audio = {
    _id: "asset-audio-1",
    title: "Audio interview",
    caption: "A recorded interview",
    altText: "Audio interview recording",
    secureUrl: "https://res.cloudinary.com/mindful-demo/video/upload/interview.mp3",
    resourceType: "audio",
    format: "mp3",
    status: "ready",
    identifiablePeople: false,
    consentStatus: "not-required"
  };
  const archived = { ...video, _id: "asset-archived", status: "archived" };
  const withdrawn = { ...audio, _id: "asset-withdrawn", consentStatus: "withdrawn" };

  const result = publicGallery({
    _id: "gallery-mixed",
    title: "Mixed media gallery",
    slug: "mixed-media-gallery",
    category: "centre-activities",
    mediaItems: [image, video, audio, archived, withdrawn],
    coverMedia: image
  });

  assert.deepEqual(result.mediaItems.map((item) => item.resourceType), ["image", "video", "audio"]);
  assert.deepEqual(result.mediaItems.map((item) => item.secureUrl), [
    image.secureUrl,
    video.secureUrl,
    audio.secureUrl
  ]);
  assert.equal(result.mediaItems.some((item) => item._id === archived._id), false);
  assert.equal(result.mediaItems.some((item) => item._id === withdrawn._id), false);
  assert.equal(result.coverMedia.resourceType, "image");
});

