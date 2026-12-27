import test from "node:test";
import assert from "node:assert/strict";
import { socialLinks } from "../src/components/portfolio/socialLinks";

const named = (values: string[]) => socialLinks(values).map(({ name, href }) => [name, href]);

test("names the site behind each pasted address", () => {
  assert.deepEqual(named(["https://www.instagram.com/snappy/", "facebook.com/snappy", " https://m.facebook.com/x ", "https://snappy.example.com/a"]), [
    ["Instagram", "https://www.instagram.com/snappy/"],
    ["Facebook", "https://facebook.com/snappy"],
    ["Facebook", "https://m.facebook.com/x"],
    ["snappy.example.com", "https://snappy.example.com/a"],
  ]);
});

test("skips blanks, unfinished text, scripts and lookalike hosts", () => {
  assert.deepEqual(named(["", "  ", "insta", "@snappy", "javascript:alert(1)", "two words.com", "mailto:a@b.co"]), []);
  assert.equal(named(["https://notinstagram.com/x"])[0][0], "notinstagram.com");
  assert.deepEqual(socialLinks(undefined), []);
});
