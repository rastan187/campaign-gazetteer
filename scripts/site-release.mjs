import { spawn } from "node:child_process";
import { readFile, writeFile, mkdir, readdir, lstat, copyFile, rm, mkdtemp } from "node:fs/promises";
import path from "node:path";

export async function run(program, args, cwd, { input, inherit = false, env = process.env, allowFailure = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { cwd, env, windowsHide: true, stdio: [input === undefined ? "ignore" : "pipe", inherit ? "inherit" : "pipe", inherit ? "inherit" : "pipe"] });
    const chunks = [], errors = [];
    child.stdout?.on("data", (chunk) => chunks.push(chunk));
    child.stderr?.on("data", (chunk) => errors.push(chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      const output = Buffer.concat(chunks).toString("utf8");
      const error = Buffer.concat(errors).toString("utf8");
      if (code !== 0 && !allowFailure) reject(new Error(`${path.basename(program)} ${args[0]} failed (${code}): ${error || output}`));
      else resolve({ code, output, error });
    });
    if (input !== undefined) child.stdin.end(input);
  });
}

export function publicPath(name) {
  const normalized = name.replaceAll("\\", "/");
  const parts = normalized.split("/");
  if (!normalized || path.isAbsolute(normalized) || /^[a-z]:/i.test(normalized) || parts.some((part) => !part || part === "." || part === "..")) throw new Error(`Choose a repository-relative public path: ${name}`);
  const roots = new Set(["app", "content", "public", "scripts", "tests", "docs", "wiki", ".github"]);
  const rootFiles = new Set(["AGENTS.md", "PROJECT.md", "README.md", "Campaign Tools.cmd", "Publish Map.cmd", "Publish Site.cmd", "Preview Wiki.cmd", "package.json", "package-lock.json", "next.config.ts", "tsconfig.json", "tsconfig.pages.json", ".gitignore", "postcss.config.mjs", "eslint.config.mjs"]);
  if ((!roots.has(parts[0]) && !rootFiles.has(normalized)) || parts.some((part) => /^(?:\.git|\.obsidian|private|node_modules|wiki-engine)$/i.test(part)) || /(?:^|\/)(?:\.env[^/]*|\.wiki\.local\.json)|\.(?:map|pem|key)$|\.player-overrides\.json$/i.test(normalized)) throw new Error(`This is not a public site source path: ${name}`);
  return normalized;
}

async function exists(file) { try { return await lstat(file); } catch (error) { if (error.code === "ENOENT") return null; throw error; } }
const lines = (text) => text.split("\0").filter(Boolean);

async function git(root, args, options) { return run("git", args, root, options); }
async function blob(root, commit, file) {
  const result = await git(root, ["rev-parse", "--verify", `${commit}:${file}`], { allowFailure: true });
  return result.code === 0 ? result.output.trim() : null;
}
async function localHash(root, file, source) {
  if (!await exists(source)) return null;
  return (await git(root, ["hash-object", `--path=${file}`, "--stdin"], { input: await readFile(source) })).output.trim();
}
async function walk(root, relative) {
  const stat = await exists(path.join(root, relative));
  if (!stat) return [];
  if (stat.isSymbolicLink()) throw new Error(`Do not publish symlinks: ${relative}`);
  if (stat.isFile()) return [publicPath(relative)];
  const found = [];
  for (const item of await readdir(path.join(root, relative))) found.push(...await walk(root, `${relative}/${item}`));
  return found;
}

export async function makeCandidate({ root, releaseRoot, remote = "origin", branch = "main", paths, snapshotRoot, state = {} }) {
  root = path.resolve(root);
  await mkdir(releaseRoot, { recursive: true });
  const directory = await mkdtemp(path.join(releaseRoot, "release-"));
  const checkout = path.join(directory, "site");
  const remoteUrl = (await git(root, ["remote", "get-url", remote])).output.trim();
  await git(root, ["fetch", remote, branch]);
  const base = (await git(root, ["rev-parse", "FETCH_HEAD"])).output.trim();
  // Include explicitly selected work already committed on a Codex branch,
  // while preserving remote changes to files this branch never edited.
  const localBase = (await git(root, ["merge-base", "HEAD", base])).output.trim();
  await git(root, ["clone", "--shared", "--no-checkout", "--", root, checkout]);
  await git(checkout, ["checkout", "--detach", base]);
  await git(checkout, ["remote", "set-url", "origin", remoteUrl]);
  for (const field of ["user.name", "user.email"]) {
    const configured = await git(root, ["config", "--get", field], { allowFailure: true });
    if (configured.code === 0) await git(checkout, ["config", field, configured.output.trim()]);
  }
  const files = new Set();
  const sourceFor = (file) => snapshotRoot && (file === "wiki/content" || file.startsWith("wiki/content/") || file === "wiki/map-links.json" || file === "wiki/calendar.json") ? snapshotRoot : root;
  for (const choice of [...new Set(paths.map(publicPath))]) {
    for (const file of await walk(sourceFor(choice), choice)) files.add(file);
    const oldFiles = lines((await git(root, ["ls-tree", "-r", "--name-only", "-z", localBase, "--", choice])).output);
    for (const file of oldFiles) files.add(publicPath(file));
    // Files from our previous release may have been created after this checkout's HEAD.
    for (const file of Object.keys(state.files ?? {})) if (file === choice || file.startsWith(choice + "/")) files.add(publicPath(file));
  }
  const observations = {};
  for (const file of [...files].sort()) {
    const source = path.join(sourceFor(file), file);
    // Inspect parents too: an explicitly named file cannot escape via a junction.
    let parent = path.dirname(file);
    while (parent !== ".") {
      if ((await exists(path.join(sourceFor(file), parent)))?.isSymbolicLink() || (await exists(path.join(checkout, parent)))?.isSymbolicLink()) throw new Error(`Do not publish symlinks: ${parent}`);
      parent = path.dirname(parent);
    }
    if ((await exists(source))?.isSymbolicLink() || (await exists(path.join(checkout, file)))?.isSymbolicLink()) throw new Error(`Do not publish symlinks: ${file}`);
    const local = await localHash(root, file, source);
    const previous = state.files?.[file];
    const original = previous ? previous.local : await blob(root, localBase, file);
    const expectedRemote = previous ? previous.published : original;
    const live = await blob(checkout, base, file);
    if (local === original) continue; // Preserve newer remote files when this local copy was not edited.
    if (live !== expectedRemote && live !== local) throw new Error(`Both the live site and this copy changed ${file}. Ask Codex to reconcile it before publishing.`);
    const target = path.join(checkout, file);
    if (local === null) await rm(target, { force: true });
    else { await mkdir(path.dirname(target), { recursive: true }); await copyFile(source, target); }
    observations[file] = { local, published: local };
  }
  await git(checkout, ["add", "--all"]);
  for (const file of Object.keys(observations)) observations[file].published = await blob(checkout, "", file);
  const changed = lines((await git(checkout, ["diff", "--cached", "--name-only", "-z"])).output);
  return { directory, checkout, base, branch, remoteUrl, changed, observations };
}

export async function publishCandidate(candidate, { validate, message, check = false, beforePush } = {}) {
  if (!candidate.changed.length) return { sha: candidate.base, pushed: false, unchanged: true };
  await validate(candidate.checkout);
  const diff = (await git(candidate.checkout, ["diff", "--name-only", "-z"])).output;
  if (diff) throw new Error(`Validation changed tracked release files: ${lines(diff).join(", ")}. Rebuild the candidate before publishing.`);
  if (check) return { sha: candidate.base, pushed: false, unchanged: false };
  await git(candidate.checkout, ["commit", "-m", message || "Update campaign site"]);
  const sha = (await git(candidate.checkout, ["rev-parse", "HEAD"])).output.trim();
  await beforePush?.();
  // This compare is followed by a normal fast-forward push, so even a race
  // after the comparison cannot overwrite a concurrent publication.
  const current = (await git(candidate.checkout, ["ls-remote", "origin", `refs/heads/${candidate.branch}`])).output.split(/\s/)[0];
  if (current !== candidate.base) throw new Error("The live branch changed during validation. Nothing was pushed. Run Publish Site again to include the newer changes.");
  await git(candidate.checkout, ["push", "origin", `HEAD:refs/heads/${candidate.branch}`]);
  return { sha, pushed: true, unchanged: false };
}

export async function writeJson(file, value) { await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, JSON.stringify(value, null, 2) + "\n"); }
