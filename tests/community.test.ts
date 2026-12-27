/**
 * Community client pure logic: comment/tip adaptation, ordering, featured split,
 * goal filtering, bounty totals, and plain error wording.
 * Run: npx tsc tests/community.test.ts --outDir build/tests --target es2020 --module commonjs --skipLibCheck && node --test build/tests/tests/community.test.js
 */
import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  adaptPublicComments,
  adaptPublicGoalTips,
  berriesToM,
  communityErrorMessage,
  featuredGoalTip,
  filterGoals,
  goalFilters,
  parseCommunityError,
  splitCommentsForStream,
  totalGoalBountyM,
} from "../src/lib/content/community";

test("adaptPublicComments orders newest first, validates accent, and keeps removed_count", () => {
  const result = adaptPublicComments([
    {
      removed_count: 3,
      comments: [
        {
          id: "old",
          author: "Aira",
          role: "Designer",
          message: "Older note",
          project_mention: "SnappyStrip",
          accent: "#D91B7A",
          created_at: "2026-05-10T10:00:00Z",
          featured: true,
          cheers: 4,
        },
        {
          id: "new",
          author: "Jules",
          role: "",
          message: "Newer note",
          project_mention: null,
          accent: "javascript:alert(1)",
          created_at: "2026-12-20T10:00:00Z",
          featured: false,
          cheers: 1,
        },
        {
          id: "blank",
          author: "   ",
          role: "",
          message: "Should be skipped",
          accent: "#7C3AED",
          created_at: "2026-12-21T10:00:00Z",
          featured: true,
          cheers: 0,
        },
      ],
    },
  ]);

  assert.equal(result.removedCount, 3);
  assert.deepEqual(
    result.comments.map((c) => c.id),
    ["new", "old"]
  );
  assert.equal(result.comments[0].accentHex, "#7C3AED", "invalid accent falls back safely");
  assert.equal(result.comments[0].featured, false);
  assert.equal(result.comments[1].featured, true);
  assert.equal(result.comments[1].projectMention, "SnappyStrip");
  assert.equal(result.comments[0].projectMention, undefined);
});

test("splitCommentsForStream keeps only featured notes plus the visitor's own local note", () => {
  const { comments } = adaptPublicComments([
    {
      removed_count: 0,
      comments: [
        {
          id: "feat-old",
          author: "A",
          role: "",
          message: "Featured older",
          accent: "#7C3AED",
          created_at: "2026-06-01T00:00:00Z",
          featured: true,
          cheers: 2,
        },
        {
          id: "unfeat-new",
          author: "B",
          role: "",
          message: "Unfeatured newer",
          accent: "#0284C7",
          created_at: "2026-12-01T00:00:00Z",
          featured: false,
          cheers: 0,
        },
        {
          id: "mine",
          author: "Me",
          role: "",
          message: "Just posted by me",
          accent: "#D97706",
          created_at: "2026-12-27T00:00:00Z",
          featured: false,
          cheers: 0,
        },
      ],
    },
  ]);

  const withoutLocal = splitCommentsForStream(comments);
  assert.equal(withoutLocal.hasAny, true);
  assert.equal(withoutLocal.hasFeatured, true);
  assert.deepEqual(
    withoutLocal.stream.map((c) => c.id),
    ["feat-old"]
  );
  assert.deepEqual(
    withoutLocal.all.map((c) => c.id),
    ["mine", "unfeat-new", "feat-old"]
  );

  const withLocal = splitCommentsForStream(comments, new Set(["mine"]));
  assert.deepEqual(
    withLocal.stream.map((c) => c.id),
    ["mine", "feat-old"]
  );
});

test("splitCommentsForStream distinguishes empty vs waiting (unfeatured only)", () => {
  const empty = splitCommentsForStream([]);
  assert.equal(empty.hasAny, false);
  assert.equal(empty.hasFeatured, false);
  assert.equal(empty.stream.length, 0);

  const { comments } = adaptPublicComments([
    {
      removed_count: 1,
      comments: [
        {
          id: "waiting-1",
          author: "Sam",
          role: "",
          message: "Waiting for approval",
          accent: "#059669",
          created_at: "2026-12-27T01:00:00Z",
          featured: false,
          cheers: 0,
        },
      ],
    },
  ]);
  const waiting = splitCommentsForStream(comments);
  assert.equal(waiting.hasAny, true);
  assert.equal(waiting.hasFeatured, false);
  assert.equal(waiting.stream.length, 0);
  assert.equal(waiting.all.length, 1);
});

test("adaptPublicGoalTips converts berries to M, orders newest first, and quotes only featured tips", () => {
  const { tips, removedCount } = adaptPublicGoalTips([
    {
      removed_count: 2,
      tips: [
        {
          id: "t-feat-old",
          goal_id: "g-1",
          author: "Aira",
          kind: "Study Tip",
          message: "Try the official labs.",
          raised_amount: 50_000_000,
          created_at: "2026-11-01T00:00:00Z",
          featured: true,
        },
        {
          id: "t-unfeat-new",
          goal_id: "g-1",
          author: "Kian",
          kind: "Resource",
          message: "Unfeatured newest tip.",
          raised_amount: 75_000_000,
          created_at: "2026-12-27T00:00:00Z",
          featured: false,
        },
      ],
    },
  ]);

  assert.equal(removedCount, 2);
  assert.deepEqual(
    tips.map((t) => t.id),
    ["t-unfeat-new", "t-feat-old"]
  );
  assert.equal(berriesToM(50_000_000), 50);
  assert.equal(tips[0].boostM, 75);
  assert.equal(totalGoalBountyM(500, tips), 625, "bountyM + all non-removed tip raised amounts");
  assert.equal(featuredGoalTip(tips)?.id, "t-feat-old", "only featured tips are quoted on the card");
  assert.equal(
    featuredGoalTip([tips[0]]),
    undefined,
    "no card quote when only unfeatured tips exist"
  );
});

test("goalFilters and filterGoals separate open and claimed goals", () => {
  const openBuild = {
    id: "g-open-build",
    title: "Ocean Shader",
    category: "Build" as const,
    why: "Practice WebGL.",
    bountyM: 800,
    accent: "#6d28d9",
    claimed: false,
  };
  const openCert = {
    id: "g-open-cert",
    title: "AWS Pro",
    category: "Certification" as const,
    why: "Cloud mastery.",
    bountyM: 900,
    accent: "#d97706",
    claimed: false,
  };
  const claimedBuild = {
    id: "g-claimed",
    title: "ISC2 CC",
    category: "Build" as const,
    why: "Done!",
    bountyM: 500,
    accent: "#059669",
    claimed: true,
  };

  assert.equal(goalFilters([openBuild, openCert]).includes("Claimed"), false);
  assert.equal(goalFilters([openBuild, claimedBuild]).includes("Claimed"), true);

  const mixed = [openBuild, openCert, claimedBuild];
  assert.deepEqual(
    filterGoals(mixed, "All").map((g) => g.id),
    ["g-open-build", "g-open-cert"]
  );
  assert.deepEqual(
    filterGoals(mixed, "Build").map((g) => g.id),
    ["g-open-build"]
  );
  assert.deepEqual(
    filterGoals(mixed, "Claimed").map((g) => g.id),
    ["g-claimed"]
  );
});

test("parseCommunityError and communityErrorMessage map all documented 4xx codes to one plain sentence", () => {
  const codes = ["limit", "repeat", "links", "invalid", "gone"] as const;
  for (const code of codes) {
    assert.equal(parseCommunityError(400, { error: code }), code);
    const commentMsg = communityErrorMessage(code, "comment");
    const tipMsg = communityErrorMessage(code, "tip");
    for (const msg of [commentMsg, tipMsg]) {
      assert.ok(msg.length > 10 && msg.endsWith("."), `plain sentence for ${code}: ${msg}`);
      assert.equal(msg.split(".").filter(Boolean).length, 1, `single sentence for ${code}: ${msg}`);
    }
  }
  assert.equal(parseCommunityError(429, null), "limit");
  assert.equal(parseCommunityError(404, {}), "gone");
  assert.equal(parseCommunityError(500, { error: "oops" }), "unknown");
  assert.match(communityErrorMessage("links"), /link/i);
  assert.match(communityErrorMessage("limit"), /fast/i);
  assert.match(communityErrorMessage("repeat"), /already posted/i);
});
