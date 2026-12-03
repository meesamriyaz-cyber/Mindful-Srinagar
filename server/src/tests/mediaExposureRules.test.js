import test from "node:test";
import assert from "node:assert/strict";
import { canExposeMediaAsset } from "../security/mediaRules.js";

test("public media exposure excludes archived and withdrawn assets", () => {
  assert.equal(canExposeMediaAsset({ status: "ready", identifiablePeople: false, consentStatus: "not-required" }), true);
  assert.equal(canExposeMediaAsset({ status: "archived", identifiablePeople: false, consentStatus: "not-required" }), false);
  assert.equal(canExposeMediaAsset({ status: "ready", identifiablePeople: false, consentStatus: "withdrawn" }), false);
});

test("ready audio assets follow the same public exposure and consent rules", () => {
  assert.equal(canExposeMediaAsset({ resourceType: "audio", status: "ready", identifiablePeople: false, consentStatus: "not-required" }), true);
  assert.equal(canExposeMediaAsset({ resourceType: "audio", status: "ready", identifiablePeople: true, consentStatus: "pending", consentScope: "website" }), false);
  assert.equal(canExposeMediaAsset({ resourceType: "audio", status: "ready", identifiablePeople: true, consentStatus: "verified", consentScope: "website" }), true);
});

test("public media exposure requires verified website consent for identifiable people", () => {
  assert.equal(canExposeMediaAsset({ status: "ready", identifiablePeople: true, consentStatus: "pending", consentScope: "website" }), false);
  assert.equal(canExposeMediaAsset({ status: "ready", identifiablePeople: true, consentStatus: "verified", consentScope: "internal-only" }), false);
  assert.equal(canExposeMediaAsset({ status: "ready", identifiablePeople: true, consentStatus: "verified", consentScope: "website" }), true);
});

test("image, video and audio assets share identical public exposure safeguards", () => {
  for (const resourceType of ["image", "video", "audio"]) {
    const base = { resourceType, status: "ready", identifiablePeople: false, consentStatus: "not-required" };
    assert.equal(canExposeMediaAsset(base), true, resourceType + " should be public when ready and not consent-restricted");
    assert.equal(canExposeMediaAsset({ ...base, status: "archived" }), false, resourceType + " archived asset must remain private");
    assert.equal(canExposeMediaAsset({ ...base, consentStatus: "withdrawn" }), false, resourceType + " withdrawn asset must remain private");
    assert.equal(canExposeMediaAsset({ ...base, identifiablePeople: true, consentStatus: "pending", consentScope: "website" }), false, resourceType + " pending consent must remain private");
    assert.equal(canExposeMediaAsset({ ...base, identifiablePeople: true, consentStatus: "verified", consentScope: "internal-only" }), false, resourceType + " internal-only consent must remain private");
    assert.equal(canExposeMediaAsset({ ...base, identifiablePeople: true, consentStatus: "verified", consentScope: "website" }), true, resourceType + " verified website consent should permit exposure");
  }
});

