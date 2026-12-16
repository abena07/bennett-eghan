# bennett-eghan

my personal website.

**website:** https://www.bennett-eghan.com  
**framework:** next.js (app router)  
**deployment:** vercel  
**content:** posts written in an obsidian vault, turned into mdx when the site builds  
**styling:** tailwind css  

## running locally

```bash
$ git clone https://github.com/abena07/bennett-eghan.git
$ cd bennett-eghan
$ bun install
$ VAULT_DIR=../my-vault bun run dev
```

the blog posts live in the obsidian vault, not in this repo. `scripts/pull-vault.mjs` runs before `dev` and `build` and turns the vault's `blog/` notes into `src/content/blog/*.mdx` and `public/blog/vault/`. point it at a vault folder with `VAULT_DIR`, or set `VAULT_TOKEN` to a github token that can read the vault repo (vercel uses this).

### cloning / forking

please review the [license](./LICENSE) and **remove all of my personal information** (resume, blog posts, images, etc.) before using or deploying the project.
