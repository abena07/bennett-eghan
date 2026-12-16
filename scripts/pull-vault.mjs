// Fills src/content/blog and public/blog/vault with the posts from the
// Obsidian vault, before `next dev` or `next build` runs.
//
// Where the vault comes from:
//   VAULT_DIR=../my-vault   a vault folder on this computer
//   VAULT_TOKEN=…           a GitHub token that can read the vault repo
//                           (VAULT_REPO, default abena07/my-vault; VAULT_REF, default main)
// With neither, a local run keeps whatever posts are already there. A build on
// Vercel stops instead, so the live site is never replaced by one without posts.
//
// A post that can't be converted is left out with a warning; the rest build.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const postsDir = path.join(root, "src/content/blog");
const imagesDir = path.join(root, "public/blog/vault");
const cacheDir = path.join(root, ".vault-cache");
const onVercel = Boolean(process.env.VERCEL);

function stop(message) {
  console.error(`posts: ${message}`);
  process.exit(1);
}

function fetchVault(token) {
  const repo = process.env.VAULT_REPO || "abena07/my-vault";
  const ref = process.env.VAULT_REF || "main";
  fs.rmSync(cacheDir, { recursive: true, force: true });
  // the token goes in a header through the environment, so it never shows in the log
  const auth = Buffer.from(`x-access-token:${token}`).toString("base64");
  const env = {
    ...process.env,
    GIT_TERMINAL_PROMPT: "0",
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: "http.https://github.com/.extraheader",
    GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${auth}`,
  };
  const git = (...args) => execFileSync("git", args, { env, stdio: ["ignore", "ignore", "pipe"] });
  try {
    git("clone", "--depth", "1", "--branch", ref, "--filter=blob:none", "--sparse", `https://github.com/${repo}.git`, cacheDir);
    git("-C", cacheDir, "sparse-checkout", "set", "blog", ".github/scripts");
  } catch (err) {
    stop(`couldn't download ${repo} (${ref}). check that VAULT_TOKEN can read it.\n${String(err.stderr || err.message).replace(token, "***")}`);
  }
  console.log(`posts: using ${repo} (${ref})`);
  return cacheDir;
}

function findVault() {
  if (process.env.VAULT_DIR) {
    const dir = path.resolve(root, process.env.VAULT_DIR);
    if (!fs.existsSync(path.join(dir, "blog"))) stop(`VAULT_DIR ${dir} has no blog folder`);
    console.log(`posts: using the vault at ${dir}`);
    return dir;
  }
  if (process.env.VAULT_TOKEN) return fetchVault(process.env.VAULT_TOKEN);
  if (onVercel) stop("VAULT_TOKEN isn't set in this Vercel project, so there are no posts to build.");
  console.warn("posts: no VAULT_DIR or VAULT_TOKEN, keeping the posts already in src/content/blog");
  return null;
}

// the site's own @mdx-js/mdx and remark-gfm, to test-compile each post
function checkModules() {
  try {
    const req = createRequire(path.join(root, "package.json"));
    req.resolve("@mdx-js/mdx");
    req.resolve("remark-gfm");
    return root;
  } catch {
    return null;
  }
}

const vault = findVault();
if (vault) {
  const script = path.join(vault, ".github/scripts/publish-blog.mjs");
  if (!fs.existsSync(script)) stop(`the vault has no .github/scripts/publish-blog.mjs`);
  for (const f of fs.existsSync(postsDir) ? fs.readdirSync(postsDir) : []) {
    if (f.endsWith(".mdx")) fs.rmSync(path.join(postsDir, f));
  }
  fs.rmSync(imagesDir, { recursive: true, force: true });

  const args = [script, "--vault", vault, "--site", root];
  const modules = checkModules();
  if (modules) args.push("--check-modules", modules);
  try {
    execFileSync(process.execPath, args, { stdio: "inherit", env: { ...process.env, GITHUB_STEP_SUMMARY: "" } });
  } catch (err) {
    // 2: some posts had problems and were left out; the others are written
    if (err.status !== 2) stop("converting the vault's posts failed");
    console.warn("posts: some posts were left out, see the errors above");
  }
}

fs.mkdirSync(postsDir, { recursive: true });
const count = fs.readdirSync(postsDir).filter((f) => f.endsWith(".mdx")).length;
if (onVercel && count === 0) stop("the vault has no published posts, so the build stopped to keep the live site as it is.");
console.log(`posts: ${count} ready`);
