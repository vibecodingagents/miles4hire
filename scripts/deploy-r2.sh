#!/usr/bin/env bash
# Deploy without Workers static-asset upload: copy public/ into the R2 bucket under site/,
# then deploy the worker with wrangler.r2.jsonc (it serves the site from R2).
# Usage: scripts/deploy-r2.sh            (needs CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID or wrangler login)
#        scripts/deploy-r2.sh --local    (fills the local dev bucket only)
set -euo pipefail
cd "$(dirname "$0")/.."
WHERE="--remote"; [ "${1:-}" = "--local" ] && WHERE="--local"
type_of() {
  case "${1##*.}" in
    html) echo "text/html; charset=utf-8" ;; css) echo "text/css; charset=utf-8" ;; js) echo "text/javascript; charset=utf-8" ;;
    png) echo image/png ;; jpg|jpeg) echo image/jpeg ;; webp) echo image/webp ;; svg) echo image/svg+xml ;;
    ico) echo image/x-icon ;; json) echo application/json ;; txt) echo "text/plain; charset=utf-8" ;; *) echo application/octet-stream ;;
  esac
}
count=0
while IFS= read -r -d '' f; do
  rel="${f#public/}"
  npx wrangler r2 object put "miles4hire-images/site/$rel" --file "$f" --content-type "$(type_of "$f")" $WHERE >/dev/null
  count=$((count + 1))
done < <(find public -type f -print0)
echo "Uploaded $count site files to R2 ($WHERE)."
[ "$WHERE" = "--remote" ] && npx wrangler d1 migrations apply miles4hire-db --remote --config wrangler.r2.jsonc && npx wrangler deploy --config wrangler.r2.jsonc
