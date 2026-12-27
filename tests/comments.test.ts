/**
 * Comments for Me: the pose maths shared by the page and the scene, and the comment list.
 * Run: npx tsc tests/comments.test.ts --outDir build/tests --target es2020 --module commonjs --skipLibCheck && node --test build/tests/tests/comments.test.js
 */
import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  ABOVE,
  facesReader,
  landingIndex,
  layoutHelix,
  messageSize,
  noteTransform,
  poseAt,
  resist,
} from "../src/components/portfolio/commentHelix";
import {
  MAX_MESSAGE_LEN,
  formatCommentDate,
  initials,
  newestFirst,
  postedAt,
  searchComments,
  type PortfolioComment,
} from "../src/components/portfolio/commentsData";

const SAMPLE_COMMENTS: PortfolioComment[] = [
  {
    id: "cmt-1",
    author: "Jules Mendoza",
    role: "SparkFest Teammate",
    projectMention: "AccessPulse",
    message: "Clean sprint execution under pressure.",
    dateLabel: "Jul 2026",
    accentHex: "#D97706",
    cheers: 18,
    featured: true,
  },
  {
    id: "cmt-2",
    author: "Aira Santos",
    role: "Design Peer",
    projectMention: "GDG PUP Nexus",
    message: "Crisp frontend implementation and fast PRs.",
    dateLabel: "May 2026",
    accentHex: "#7C3AED",
    cheers: 24,
    featured: true,
  },
  {
    id: "cmt-3",
    author: "Kian Reyes",
    role: "Indie Dev",
    projectMention: "The Great Escape",
    message: "Stayed 25 minutes parrying prison wardens.",
    dateLabel: "Dec 2026",
    accentHex: "#0284C7",
    cheers: 29,
    featured: false,
  },
];

const phone = layoutHelix(375, 592, { left: 16, top: 130, width: 343, height: 310 });
const desk = layoutHelix(1440, 825, { left: 40, top: 160, width: 1360, height: 480 });
const landscape = layoutHelix(844, 315, { left: 340, top: 14, width: 360, height: 285 });

test("the front note rests on whole pixels, centred in its frame", () => {
  for (const view of [phone, desk, landscape]) {
    const at = noteTransform(poseAt(0, view, 1), view).match(/^translate\((-?\d+)px, (-?\d+)px\)$/);
    assert.ok(at);
    assert.ok(Math.abs(Number(at[1]) + view.noteW / 2 - view.cx) <= 1);
    assert.ok(Math.abs(Number(at[2]) + view.noteH / 2 - view.cy) <= 1);
  }
});

test("every pose far up the stream stays finite and in front of the camera", () => {
  for (const view of [phone, desk, landscape]) {
    for (let rel = -5; rel <= ABOVE; rel += 0.25) {
      const pose = poseAt(rel, view);
      assert.ok(Object.values(pose).every(Number.isFinite));
      assert.doesNotMatch(noteTransform(pose, view), /NaN|Infinity/);
    }
    assert.ok(facesReader(poseAt(0, view)));
    assert.ok(facesReader(poseAt(1, view)));
  }
});

test("on a landscape phone the last read note leaves the title and buttons clear", () => {
  const drop = (poseAt(0, landscape).y - poseAt(-1, landscape).y) * landscape.ppu;
  assert.ok(drop > landscape.noteH);
});

test("letting go lands on a real note", () => {
  assert.equal(landingIndex(3.3, 0, 3, 10), 4, "a short nudge is one step");
  assert.equal(landingIndex(3.1, 0, 3, 10), 3);
  assert.equal(landingIndex(9.4, 14, 9, 10), 9);
  assert.equal(landingIndex(-0.4, -14, 0, 10), 0);
  assert.equal(landingIndex(0, 0, 0, 0), 0);
  assert.ok(resist(-4, 10) >= -0.5 && resist(13, 10) <= 9.5);
  assert.equal(resist(4.2, 10), 4.2);
});

test("message size never grows with length and stays readable", () => {
  let last = Infinity;
  for (let n = 1; n <= MAX_MESSAGE_LEN; n++) {
    const size = messageSize(n, 280, 310);
    assert.ok(size >= 13 && size <= last);
    last = size;
  }
});

test("newest first, with exact times and month labels in one order", () => {
  const [sample] = SAMPLE_COMMENTS;
  const now = { ...sample, id: "now", postedAt: Date.UTC(2030, 0, 2) };
  const sorted = newestFirst([...SAMPLE_COMMENTS, now]);
  assert.equal(sorted[0].id, "now");
  for (let i = 1; i < sorted.length; i++) assert.ok(postedAt(sorted[i - 1]) >= postedAt(sorted[i]));
  assert.ok(SAMPLE_COMMENTS.every((c) => postedAt(c) > 0));
});

test("search matches every word, ignoring case and accents", () => {
  const list = [{ ...SAMPLE_COMMENTS[0], author: "José Peña", message: "Great work" }];
  assert.equal(searchComments(list, "  jose GREAT ").length, 1);
  assert.equal(searchComments(list, "jose terrible").length, 0);
  assert.equal(searchComments(list, " ").length, 1);
});

test("initials and date formatting", () => {
  assert.equal(initials("Gab Dela Cruz"), "GC");
  assert.equal(initials(" rey "), "R");
  assert.match(formatCommentDate("2026-12-27T08:00:00Z"), /Dec 2026/);
  assert.equal(formatCommentDate("not-a-date"), "");
});
