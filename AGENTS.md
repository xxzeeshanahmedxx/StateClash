# Agent notes — StateClash

## Deploying (no Cloudflare access needed)

The repo is connected to Cloudflare Workers Builds. **Pushing to `main` automatically builds and deploys the live site** at https://stateclash.catdevelopers.com.

- Edit files, commit, and `git push origin main`.
- Do **not** run `wrangler deploy` and do not ask for Cloudflare credentials.
- The build runs `npm ci` (lockfile is committed) and `npx wrangler deploy` with the repo's `wrangler.toml`.
- Deploys take about 1–2 minutes. Status: Cloudflare dashboard → Workers & Pages → `stateclash` → Deployments (or Builds history).
- Pushing to other branches does not deploy (preview builds are disabled).
- If you add a D1 migration in `migrations/`, it will **not** be applied automatically — note it for the repo owner.

## Local checks

```powershell
node --check src/index.js
# syntax-check all JS files
Get-ChildItem public -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName }
```

Local dev (optional, no Cloudflare login needed):

```powershell
npx wrangler d1 migrations apply stateclash --local
npx wrangler dev
```
