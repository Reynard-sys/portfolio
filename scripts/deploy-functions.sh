#!/bin/sh
# Deploys the two server functions. Both check callers themselves, so the gateway's own token check is off.
set -e
cd "$(dirname "$0")/.."
mkdir -p supabase/functions/studio/shared
for name in luma lumaEvent; do
  sed 's#from "./types"#from "./types.ts"#' "packages/content/src/$name.ts" > "supabase/functions/studio/shared/$name.ts"
done
sed -E 's#^import type \{ SeaIsland \}.*#type SeaIsland = string;#' packages/content/src/types.ts > supabase/functions/studio/shared/types.ts
supabase functions deploy community studio --no-verify-jwt --use-api --yes --remote="${1:-ssboxlznybwhxtpkhdfl}"
