# Deploying Scrabble Analyzer

This is the short, beginner-friendly explanation of how the project works in production.

## The three services

You do not need to run three servers yourself:

* **GitHub** stores the source code and its history.
* **Vercel** hosts the website and runs the small API function.
* **Supabase** stores data that must survive redeployments, such as fixtures and gameplay references.

The live app is [scrabble-analyzer.vercel.app](https://scrabble-analyzer.vercel.app).

## PWA support

The frontend is also an installable Progressive Web App (PWA). Vercel publishes the
PWA assets from `dist/spa` alongside the regular SPA bundle:

* `public/manifest.webmanifest` defines the app name, start URL, theme, and install icons.
* `public/sw.js` registers the service worker that caches the app shell and static assets.
* `public/pwa-192.png` and `public/pwa-512.png` provide the install icons.

After a production deployment, users can install the app from the live HTTPS URL:

* iPhone: open the site in Safari, choose **Share**, then **Add to Home Screen**.
* Android: open the site in Chrome, choose **Install app** or **Add to Home screen**.

PWA updates are delivered when the installed app is opened or refreshed after a new
deployment. The service worker caches the frontend shell; API-backed features still
require a network connection.

## How a request works

1. A visitor opens the Vercel website.
2. The React app calls an `/api/...` endpoint on Vercel.
3. The Vercel API function reads or writes reference data in Supabase.
4. The browser receives the result.

Vercel is the website and API host. Supabase is the durable database. The production API must never rely on writing files inside the Vercel function.

## One-time setup

The Vercel project needs these server-only environment variables in **Production** and **Preview**:

```text
SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY
```

The browser also needs the public Supabase variables in **Production** and
**Preview**. These are safe to expose through the Vite bundle:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
VITE_AUTH_REDIRECT_URL=https://scrabble-analyzer.vercel.app
```

For the owner-only game features, also configure these server-only variables:

```text
OWNER_GOOGLE_EMAIL
OWNER_GOOGLE_USER_ID   # optional after the first approved login
```

After the Vercel rename, update Supabase Auth → URL Configuration so the Site
URL is `https://scrabble-analyzer.vercel.app` and the Redirect URLs list
contains that exact URL. Keep `http://localhost:8080` as an additional redirect
only if local development needs it. Google Cloud's **Authorized redirect URIs**
should contain the Supabase callback
(`https://<project-ref>.supabase.co/auth/v1/callback`). A Vercel hostname change
requires updating Supabase's app return URL. Google's callback stays the same
as long as the Supabase Auth host stays the same.

When testing a local Vite server from an iPhone or another device, do not use
`http://localhost:8080`: on that device, `localhost` points back to the device
itself. Use the production URL, or open the dev server through the computer's
LAN address and add that exact address to Supabase's redirect allow list.

Do not prefix the server-only variables with `VITE_`. The service-role key
must never be placed in browser code or committed to GitHub.

Create the reference table by running [the migration](../supabase/migrations/20261129_reference_documents.sql) in the Supabase SQL Editor. Then seed the data from a trusted local shell:

```bash
SUPABASE_URL="https://your-project.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="your-server-only-key" \
pnpm db:seed-references
```

The seed command reads fixture and gameplay JSON from the repository and upserts it into Supabase. It is safe to run again when the files change.

Screenshot review can also save a confirmed position to Single-Turn References.
This requires the owner to be signed in and creates an unreviewed record in
`reference_documents` when Supabase is configured. The screenshot image is not
stored. Site-created records do not create Git files. To include one in Git,
download its JSON from Single-Turn References and place it in
`server/gameplay-references/single-turn/`. See the
[screenshot review audit](1-plans/screenshot-review-audit.md) for the transfer
and retry behavior.

Private annotated-game persistence uses [the game migration](../supabase/migrations/20261202_annotated_games.sql). Apply it after the profile migration before enabling user-game creation. If the project already has the original prototype `games`, `players`, `game_players`, or `turns` tables, apply [the compatibility migration](../supabase/migrations/20261202_annotated_games_compatibility.sql) next; it adds the missing columns and owner policies without deleting captured rows. Apply [the atomic action RPC migration](../supabase/migrations/20261202_annotated_games_action_rpc.sql) afterward; action submission depends on that function to update the game, player rack, and turn history as one guarded transaction. Game APIs are server-protected and scope records to the authenticated owner.
For projects where the compatibility migration was already applied before
20261203, also apply [the legacy FK follow-up migration](../supabase/migrations/20261203_annotated_games_legacy_fk_compatibility.sql) before enabling user-game creation; it neutralizes only the obsolete `games.current_player` default and foreign keys.
If legacy `game_players` rows have nullable scores, apply [the score compatibility
migration](../supabase/migrations/20261213_annotated_game_scores_compatibility.sql)
after the game tables exist; it restores totals from saved turns and makes future
scores default to zero.

## Normal development flow

```bash
pnpm dev
pnpm typecheck
pnpm test
pnpm build
```

When those checks pass:

1. Commit the change on a feature branch.
2. Push the branch to GitHub.
3. Review the Vercel Preview deployment.
4. Merge the verified branch into `main`.
5. Vercel deploys the new `main` revision to production.

## Final smoke test

After a production deployment, check:

* `/analyzer/manual` opens.
* `/analyzer/references/single-turn` and `/analyzer/references/multi-turn` open.
* `/api/fixtures` returns fixture names.
* `/api/gameplay-references` returns gameplay records.
* A fixture or gameplay edit remains present after a refresh.
* After a hostname or auth change, [verify Google sign-in](#google-sign-in-returns-to-localhost-after-a-domain-change) on production.

## If something fails

* **The page loads but fixtures are empty:** check `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, the migration, and the seed command.
* **The API returns a function error:** inspect the Vercel deployment logs and confirm the API function was bundled from `api/index.ts`.
* **Analyzer warm-up appears slow:** inspect the `Server-Timing` header on `/api/analyzer/warm` and `/api/analyze`. The warm-up reads the complete server-side dictionaries; its cache is per warm function instance and is not guaranteed to survive a cold start or scale-out.
* **A change is missing from production:** confirm it was merged into `main`; a feature-branch push creates a Preview deployment only.
* **A fixture is not visible in Manual mode:** it must have `"reviewed": true`. Draft fixtures remain available in Fixture Lab.
* **The install option is not visible:** confirm the live site is served over HTTPS, open it in Safari on iPhone or Chrome on Android, and check that `/manifest.webmanifest` and `/sw.js` return successfully. Browsers do not always show an automatic install prompt.

### Google sign-in returns to localhost after a domain change

After the Vercel hostname changed, Google sign-in completed, but Supabase sent
the browser to `http://localhost:8080/`. A live OAuth cancellation test
reproduced the same return URL with the new production URL supplied explicitly,
with and without a trailing slash, and with the return URL omitted. The initial
redirect to Google's sign-in page succeeded in all three cases. That initial
redirect alone could not verify the final destination.

Supabase uses the Site URL as its fallback when the requested redirect and
referrer fail validation. Set **Site URL** to the production URL and add the
exact `redirectTo` value used by the app under **Redirect URLs** in Supabase
Auth → URL Configuration. The dashboard change takes effect without a Vercel
redeploy when the app already requests the correct URL.

After saving, start a fresh sign-in from production on the affected device.
Check that the browser returns to the production hostname, the owner account
appears in the sidebar, and the session survives a refresh. The project owner
reported saving the dashboard change. A successful post-change login was not
independently verified for this incident.

For future domain changes, add the new exact URL to Supabase before switching
the production hostname, update the Site URL at cutover, and run the full login
smoke test. Record only the origin and path of a failed callback.
The query string or fragment can contain sign-in credentials.

See [Supabase redirect configuration](https://supabase.com/docs/guides/auth/redirect-urls)
and [Google provider setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).

## Definition of done

The project is finished for a release when the documentation is current, checks pass, the verified commit is pushed and merged into `main`, Vercel reports a Ready production deployment, and the live API returns data from Supabase.
