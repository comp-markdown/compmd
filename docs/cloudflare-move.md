# Moving the websites to Cloudflare

**Status: analysis (2026-12-20, CMD-810), not decided.** Serving compmd.dev and index.compmd.dev from Cloudflare instead
of GitHub Pages. This is the analysis so far, with the maintainer's answers, and what is still open. The task is in the
backlog until the work is planned.

## Decisions so far

1. **Both sites move:** the website, compmd.dev, and the pack index, index.compmd.dev, each from its own repository,
   so both are on one host with the same benefits (the maintainer, 2026-12-20).
2. **Cloudflare's own builds, from the repositories:** Workers Builds, connected through Cloudflare's GitHub App,
   builds each push and gives each branch and pull request a preview address. The build isn't kept on GitHub only
   because that is how the Pages deploy works today (the maintainer, 2026-12-20). Whether the website's build fits is
   open (below).
3. **The product is Workers with static assets**, the site's files with no Worker code: where Cloudflare points new
   sites, and what its own migration guides move Pages projects to. Proposed, not yet confirmed.
4. **compmd.dev's DNS moves from Route 53 to Cloudflare** (*Why the DNS moves*), into the maintainer's existing
   Cloudflare account, every record copied and checked before the nameservers change (*The DNS move*). Proposed, not
   yet confirmed.

## Why move

- **Headers.** GitHub Pages can't set response headers. The sandbox's frame documents should be served with
  `Content-Security-Policy: sandbox allow-scripts` ([running components in the sandbox](running-components-in-the-sandbox.md),
  S18; [the codebase audit](codebase-audit.md), S18): on Pages only the frame runtime's own check holds. A
  `Permissions-Policy`, and long caching for files whose names carry their hash, need headers too.
- **Previews.** A preview address for each branch and pull request, which Pages doesn't give.
- **One host** for both sites.

## What the sites need from their host

- **`Access-Control-Allow-Origin: *` on every file**, which GitHub Pages sends and Cloudflare doesn't unless told:
  the playground's frame loads the site's scripts from its opaque origin
  ([the website's design](../website/docs/design.md), decision 2), and pages and editors anywhere read the index
  ([the pack index](pack-index.md)). Set in a `_headers` file the build writes.
- **The frames' policy:** `Content-Security-Policy: sandbox allow-scripts` on `strict.html` and `permissive.html`,
  wherever a build of the frames is (the site's, the playground's, the blog's).
- **Addresses kept:** a folder's address without its slash redirects to it, as on Pages (Workers' default,
  `auto-trailing-slash`), so the spec's frozen `/spec/<version>/` addresses and every link still resolve.
- **The 404 page**, `dist/404.html`: Workers serves it only when told (`not_found_handling = "404-page"`).
- **The daily build** just after midnight UTC, for the blog's scheduled posts ([the website's design](../website/docs/design.md),
  decision 2): a scheduled GitHub workflow can call a Workers Builds deploy hook.
- **The check before a deploy:** `cargo make site` builds the site and checks it in Chrome before every deploy today.

Sizes, measured on a local build: the website is about 1,300 files and 102 MB, its largest file 6.4 MB (a guide's
PDF). Workers' limits are 20,000 files (free plan) and 25 MiB a file.

## Why the DNS moves

The apex of a domain, `compmd.dev` itself, can't have a CNAME record: a name with a CNAME can have no other record, and
the apex always has its SOA and NS records (and here MX and TXT). The apex can only point at addresses, A and AAAA
records.

- GitHub Pages publishes four fixed addresses, which is why compmd.dev's A records work today.
- Cloudflare gives no fixed addresses to point an A record at, except on Enterprise plans.
- Route 53's ALIAS record, its way around the rule, points only at AWS resources.
- Cloudflare's way to keep DNS elsewhere, the partial (CNAME) setup, needs a Business plan or higher, and even then
  the apex works only if the DNS host flattens CNAMEs, which Route 53 doesn't for a target outside AWS.
- A Worker's custom domain needs the zone on Cloudflare.

So on the free plan, serving compmd.dev from Cloudflare means Cloudflare's nameservers for the domain.

## The DNS move

The zone has many records, Google Workspace's among them, so the move copies every record and checks each before the
nameservers change.

1. **Export** every record from Route 53 (its console, or `aws route53 list-resource-record-sets`), by the maintainer,
   with their AWS login.
2. **Import** into Cloudflare as a BIND zone file, every record DNS-only (not proxied). Cloudflare's scan when a
   domain is added only guesses common names, since DNS can't list a zone: it would miss names such as DKIM's
   `google._domainkey`. Long TXT records (a 2048-bit DKIM key) are accepted.
3. **Compare** every Route 53 record with the answers of Cloudflare's assigned nameservers, one by one, before
   switching: a record left behind shows there, not as lost mail.
4. **Switch** the nameservers at the registrar. While the change spreads (up to 48 hours) both providers answer the
   same, so there is no gap.
5. **After:** GitHub Pages' custom domains removed from both repositories' settings; the `comp-markdown`
   organization's verification of compmd.dev kept, so no one else's Pages can claim it.

Found from outside, 2026-12-20: Google Workspace's MX (`smtp.google.com`), an SPF record and two site verifications
at the apex; its DKIM and any DMARC record are at names a lookup doesn't find without knowing them. DNSSEC is off for
compmd.dev (no DS record), so nothing to undo first. index.compmd.dev is a CNAME to `comp-markdown.github.io`.

## Cost

- Cloudflare's DNS: free.
- Workers static assets: requests free and unlimited.
- Workers Builds: 3,000 build minutes a month on the free plan; the paid plan ($5 a month) has 6,000, 4 vCPUs instead
  of 2, and 6 builds at once instead of 1.
- Route 53's zone, about $0.50 a month, is no longer needed. The domain's registration doesn't change.

## Open

1. **Whether the website builds on Workers Builds.** Its build compiles the processor (Rust) to WebAssembly, prints
   the guides' PDFs in Chrome, and checks the site in Chrome. Workers Builds has 20 minutes a build, 2 vCPUs (4 on the
   paid plan) and 8 GB, and no Rust in its build image, which would be installed on each build; Chrome there is
   untested. GitHub's runners take about 9 minutes for the same, on 4 vCPUs. A trial on a branch settles it. If it
   doesn't fit, the build stays on GitHub and uploads to Cloudflare (`wrangler versions upload` with a preview alias for
   each pull request), which still gives preview addresses, with a Cloudflare API token kept on GitHub (below).
2. **Pull requests from forks:** whether Workers Builds builds them, which would run outside code on Cloudflare's
   build; a preview would be served from a workers.dev address, not from compmd.dev. To check before connecting the
   repositories.
3. **A token, if the build stays on GitHub.** Cloudflare has no keyless login for GitHub Actions, so it would be a
   long-lived API token. Whoever gets it can replace what compmd.dev serves: the playground, the frames, the guides.
   Kept only in a GitHub environment that only `main` deploys to, limited to editing Workers on the one account,
   given an expiry and rotated, used by a deploy job that runs no code of the repository's (as the release's `stage`
   job, audit S25). Not needed with Workers Builds.
4. **The preview addresses' headers:** whether a preview gets the same `_headers` as production, so the site check
   can run against it.
5. **Retiring the Pages deploys:** the `pages.yml` deploy job and the index's, once both sites serve from Cloudflare.

## The order proposed

1. The maintainer exports the Route 53 records, adds compmd.dev to their Cloudflare account and imports them; every
   record checked against Cloudflare's nameservers.
2. Both repositories connected to Workers Builds; the configuration (`wrangler` settings, `_headers`, the 404 page)
   and a trial of the website's build on a branch.
3. Both sites checked on their workers.dev and preview addresses, the headers included.
4. The nameservers switched.
5. The designs ([the website's](../website/docs/design.md), [CI](ci.md), [the pack index](pack-index.md)) and
   RELEASING.md updated where they name GitHub Pages; the Pages deploys retired.

## Sources

- Cloudflare: [migrate from Pages to Workers](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/),
  [Pages and Workers converging](https://blog.cloudflare.com/pages-and-workers-are-converging-into-one-experience/),
  [HTML handling](https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/),
  [Workers limits](https://developers.cloudflare.com/workers/platform/limits/),
  [Workers custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/),
  [partial (CNAME) setup](https://developers.cloudflare.com/dns/zone-setups/partial-setup/),
  [Workers Builds limits and pricing](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/),
  [Workers Builds build image](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/),
  [importing DNS records](https://developers.cloudflare.com/dns/manage-dns-records/how-to/import-and-export/),
  [Google Workspace's records](https://developers.cloudflare.com/dns/manage-dns-records/how-to/set-up-google-workspace/),
  [GitHub Actions for Workers](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/).
