# Releasing

`.github/workflows/publish-mcp.yml` publishes to npm and then to the [MCP Registry](https://registry.modelcontextprotocol.io/). The registry stores only a listing; the package itself lives on npm.

No tokens are stored. npm plans to end direct publishing with CI tokens on 28 February 2027, so the workflow uses npm trusted publishing instead. That needs a package that already exists, which is why the first release is manual.

## First release

You need a GitHub account, and an npm account with two-factor authentication.

1. Create a **public** GitHub repository. The contents of this folder must be at its root, so that `.github/workflows/` is found.
2. Set your details, spelled exactly as on GitHub (capital letters matter), then commit and push:

   ```bash
   npm install
   npm run registry:setup -- OWNER/REPO
   git add -A && git commit -m "Set registry name" && git push
   ```

3. Rehearse: GitHub → Actions → **Publish to MCP Registry** → **Run workflow**. This runs every check and publishes nothing.
4. Publish to npm yourself, once. **A published version cannot be replaced.**

   ```bash
   npm run build
   npm login
   npm publish --access public
   ```

5. Tag the same version. The workflow sees that it is already on npm and only adds the registry listing:

   ```bash
   git tag v0.1.0 && git push origin v0.1.0
   ```

## Before the second release

On npmjs.com, open the package → Settings → **Trusted Publisher** → GitHub Actions:

| Field | Value |
|---|---|
| Organization or user, Repository | As on GitHub |
| Workflow filename | `publish-mcp.yml` |
| Environment name | Leave empty |
| Allowed actions | Also tick **`npm publish`** (not on by default) |

Do this when a release is ready: the entry expires unless a publish succeeds within 2 days. Once one has, set Publishing access to "Require two-factor authentication and disallow tokens".

## Every later release

```bash
npm version patch            # or minor / major; updates both files, commits and tags
git push --follow-tags
```

## If it fails

| Message | Fix |
|---|---|
| GitHub details are not set | Step 2 above |
| Git tag is "…", expected "…" | Use `npm version` instead of tagging by hand |
| npm 404 or ENEEDAUTH on publish | The trusted publisher is missing, expired, misspelled or lacks `npm publish` |
| npm worked, registry failed | Re-run the failed job; npm is skipped the second time |

Check the listing: `https://registry.modelcontextprotocol.io/v0/servers?search=iso42001-mcp`
