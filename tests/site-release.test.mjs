import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { mkdir, mkdtemp, readFile, writeFile, rm, symlink } from "node:fs/promises";
import { run, makeCandidate, publishCandidate, publicPath } from "../scripts/site-release.mjs";

const testRoot = path.resolve(import.meta.dirname, "../outputs/site-release-tests");
const git = async (root, ...args) => (await run("git", args, root)).output.trim();
async function put(root, file, content) { await mkdir(path.dirname(path.join(root, file)), { recursive: true }); await writeFile(path.join(root, file), content); }

async function fixture(t) {
  await mkdir(testRoot, { recursive: true });
  const directory = await mkdtemp(path.join(testRoot, "release-test-"));
  t.after(async () => {
    assert.equal(path.dirname(directory), testRoot);
    assert.ok(path.basename(directory).startsWith("release-test-"));
    await rm(directory, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 });
  });
  const remote = path.join(directory, "remote.git");
  const root = path.join(directory, "writing");
  await git(directory, "init", "--bare", remote);
  await git(directory, "init", "-b", "main", root);
  await git(root, "config", "user.name", "Publishing test");
  await git(root, "config", "user.email", "publishing-test@example.invalid");
  await put(root, "content/example.md", "Original page\n");
  await put(root, "app/example.ts", "original code\n");
  await put(root, "wiki/content/index.md", "Original public notes\n");
  await git(root, "add", ".");
  await git(root, "commit", "-m", "Initial fixture");
  await git(root, "remote", "add", "origin", remote);
  await git(root, "push", "origin", "main");
  const first = await git(root, "rev-parse", "HEAD");
  const releaseRoot = path.join(directory, "releases");
  const prepare = (options = {}) => makeCandidate({ root, releaseRoot, paths: ["content/example.md"], ...options });
  async function advance(file, content) {
    const other = await mkdtemp(path.join(directory, "other-"));
    await git(directory, "clone", "--branch", "main", remote, other);
    await git(other, "config", "user.name", "Another editor");
    await git(other, "config", "user.email", "other@example.invalid");
    await put(other, file, content);
    await git(other, "add", ".");
    await git(other, "commit", "-m", "Concurrent edit");
    await git(other, "push", "origin", "main");
  }
  return { root, remote, directory, releaseRoot, first, prepare, advance };
}

test("publishes only selected changes and preserves the writer's branch, staged files, and private notes", async (t) => {
  const f = await fixture(t);
  await git(f.root, "checkout", "-b", "codex/ongoing-work");
  await put(f.root, "content/example.md", "Public update\n");
  await put(f.root, "app/unrelated.ts", "work in progress\n");
  await put(f.root, "private-gm-note.md", "SECRET\n");
  await git(f.root, "add", "app/unrelated.ts");
  const before = await git(f.root, "status", "--porcelain");
  const candidate = await f.prepare();
  assert.deepEqual(candidate.changed, ["content/example.md"]);
  let verified = false;
  const result = await publishCandidate(candidate, { validate: async (checkout) => {
    assert.equal(await readFile(path.join(checkout, "content/example.md"), "utf8"), "Public update\n");
    verified = true;
  }, message: "Publish selected page" });
  assert.ok(verified && result.pushed);
  assert.equal(await git(f.root, "branch", "--show-current"), "codex/ongoing-work");
  assert.equal(await git(f.root, "status", "--porcelain"), before);
  assert.equal(await git(f.root, "rev-parse", "HEAD"), f.first);
  assert.equal(await git(f.directory, "--git-dir", f.remote, "show", "main:content/example.md"), "Public update");
  assert.doesNotMatch(await git(f.directory, "--git-dir", f.remote, "ls-tree", "-r", "main"), /private-gm-note|unrelated/);
});

test("check mode validates a candidate without pushing or changing the source repository", async (t) => {
  const f = await fixture(t);
  await put(f.root, "content/example.md", "Check this update\n");
  const candidate = await f.prepare();
  let checked = false;
  const result = await publishCandidate(candidate, { check: true, validate: async () => { checked = true; } });
  assert.ok(checked);
  assert.equal(result.pushed, false);
  assert.equal(await git(f.directory, "--git-dir", f.remote, "rev-parse", "main"), f.first);
});

test("Codex can publish selected changes already committed on a feature branch", async (t) => {
  const f = await fixture(t);
  await git(f.root, "checkout", "-b", "codex/finished-page");
  await put(f.root, "content/example.md", "A completed page\n");
  await put(f.root, "app/unrelated.ts", "Another committed task\n");
  await git(f.root, "add", ".");
  await git(f.root, "commit", "-m", "Completed local work");
  const writingHead = await git(f.root, "rev-parse", "HEAD");
  const candidate = await f.prepare();
  assert.deepEqual(candidate.changed, ["content/example.md"]);
  await publishCandidate(candidate, { validate: async () => {} });
  assert.equal(await git(f.directory, "--git-dir", f.remote, "show", "main:content/example.md"), "A completed page");
  assert.doesNotMatch(await git(f.directory, "--git-dir", f.remote, "ls-tree", "-r", "main"), /unrelated/);
  assert.equal(await git(f.root, "rev-parse", "HEAD"), writingHead);
});

test("failed checks and mutations during validation cannot publish", async (t) => {
  const f = await fixture(t);
  await put(f.root, "content/example.md", "Update\n");
  const candidate = await f.prepare();
  await assert.rejects(publishCandidate(candidate, { validate: async () => { throw new Error("Broken public link"); } }), /Broken public link/);
  await assert.rejects(publishCandidate(candidate, { validate: async (checkout) => put(checkout, "content/example.md", "Changed after staging\n") }), /Validation changed/);
  assert.equal(await git(f.directory, "--git-dir", f.remote, "rev-parse", "main"), f.first);
});

test("live changes are preserved when the writer has not edited that local file; competing edits stop", async (t) => {
  const f = await fixture(t);
  await f.advance("content/example.md", "Newer live content\n");
  const untouched = await f.prepare();
  assert.deepEqual(untouched.changed, []);
  assert.equal((await readFile(path.join(untouched.checkout, "content/example.md"), "utf8")).replaceAll("\r\n", "\n"), "Newer live content\n");
  await put(f.root, "content/example.md", "A competing local edit\n");
  await assert.rejects(f.prepare(), /Both the live site and this copy changed/);
});

test("a concurrent publication after validation is never overwritten", async (t) => {
  const f = await fixture(t);
  await put(f.root, "content/example.md", "Local update\n");
  const candidate = await f.prepare();
  await assert.rejects(publishCandidate(candidate, { validate: async () => {}, beforePush: () => f.advance("app/example.ts", "Concurrent code\n") }), /live branch changed/);
  assert.equal(await git(f.directory, "--git-dir", f.remote, "show", "main:content/example.md"), "Original page");
  assert.equal(await git(f.directory, "--git-dir", f.remote, "show", "main:app/example.ts"), "Concurrent code");
});

test("later publications work from the same dirty writing branch and can remove a retired public page", async (t) => {
  const f = await fixture(t);
  await put(f.root, "content/example.md", "First published edit\n");
  const first = await f.prepare();
  await publishCandidate(first, { validate: async () => {} });
  await put(f.root, "content/example.md", "Second published edit\n");
  const second = await f.prepare({ state: { files: first.observations } });
  await publishCandidate(second, { validate: async () => {} });
  assert.equal(await git(f.directory, "--git-dir", f.remote, "show", "main:content/example.md"), "Second published edit");
  await rm(path.join(f.root, "content/example.md"));
  const retired = await f.prepare({ state: { files: second.observations } });
  await publishCandidate(retired, { validate: async () => {} });
  assert.doesNotMatch(await git(f.directory, "--git-dir", f.remote, "ls-tree", "-r", "main"), /content\/example.md/);
});

test("the selected public snapshot supplies notes instead of an older generated copy in the writing folder", async (t) => {
  const f = await fixture(t);
  const snapshotRoot = path.join(f.directory, "selected-notes");
  await put(snapshotRoot, "wiki/content/index.md", "New approved Obsidian notes\n");
  const candidate = await f.prepare({ paths: ["wiki/content"], snapshotRoot });
  assert.deepEqual(candidate.changed, ["wiki/content/index.md"]);
  assert.equal(await readFile(path.join(candidate.checkout, "wiki/content/index.md"), "utf8"), "New approved Obsidian notes\n");
});

test("private paths, traversal, and symlinks cannot be selected for publication", async (t) => {
  for (const file of [".", "../private.md", "C:\\private.md", ".wiki.local.json", "app/../../private.md", "wiki/Private/secret.md", "public/region1.map", "scripts/.env", ".git/config"]) assert.throws(() => publicPath(file));
  assert.equal(publicPath("app/map/map-viewer.tsx"), "app/map/map-viewer.tsx");
  const f = await fixture(t);
  const outside = path.join(f.directory, "secrets");
  await put(outside, "secret.md", "SECRET");
  await mkdir(path.join(f.root, "docs"));
  await symlink(outside, path.join(f.root, "docs/linked"), process.platform === "win32" ? "junction" : "dir");
  await assert.rejects(f.prepare({ paths: ["docs/linked/secret.md"] }), /symlink/);
});
