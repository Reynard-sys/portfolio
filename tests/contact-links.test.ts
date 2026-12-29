import assert from "node:assert/strict";
import test from "node:test";
import { CONTACT_APPS, contactLink, deviceOf } from "../src/lib/contactLinks";

const TO = "rey@example.com";
const letter = {
  purpose: " Freelance project ",
  name: "Ana & Co",
  email: "ana+work@example.com",
  message: "Hi Rey,\n50% off? #1 = you\nñ 🏴‍☠️",
};
const body = "Hi Rey,\n50% off? #1 = you\nñ 🏴‍☠️\n\nAna & Co\nana+work@example.com";
const subject = "Freelance project, from Ana & Co";

test("webmail links carry the whole letter through awkward characters", () => {
  const key: Record<string, string> = { gmail: "su", yahoo: "subject", outlook: "subject", "outlook-work": "subject" };
  for (const [app, name] of Object.entries(key)) {
    const q = new URL(contactLink(app as "gmail", TO, letter, "desktop")).searchParams;
    assert.equal(q.get("to"), TO, app);
    assert.equal(q.get(name), subject, app);
    assert.equal(q.get("body"), body, app);
  }
});

test("Teams opens a chat with the letter in it", () => {
  const url = new URL(contactLink("teams", TO, letter, "ios"));
  assert.equal(url.hostname, "teams.microsoft.com");
  assert.equal(url.searchParams.get("users"), TO);
  assert.equal(url.searchParams.get("message"), `${subject}\n\n${body}`);
});

test("mail links use spaces and line breaks mail apps understand", () => {
  const url = contactLink("mail", TO, letter, "desktop");
  assert.ok(url.startsWith(`mailto:${TO}?subject=Freelance%20project`));
  assert.ok(url.includes("%0D%0A"));
  assert.ok(!url.includes("+"));
});

test("phones open apps, not webmail", () => {
  for (const { id } of CONTACT_APPS) {
    if (id === "teams") continue;
    assert.ok(contactLink(id, TO, letter, "android").startsWith("mailto:"), id);
    assert.ok(!contactLink(id, TO, letter, "ios").startsWith("https:"), id);
  }
});

test("knows an iPad from a Mac", () => {
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15";
  assert.equal(deviceOf(mac, 0), "desktop");
  assert.equal(deviceOf(mac, 5), "ios");
  assert.equal(deviceOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5), "ios");
  assert.equal(deviceOf("Mozilla/5.0 (Linux; Android 15; Pixel 9)", 5), "android");
});
