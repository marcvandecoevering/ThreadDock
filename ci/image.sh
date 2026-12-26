#!/usr/bin/env bash
set -euo pipefail
image=ghcr.io/marcvandecoevering/threaddock
scanner=aquasec/trivy:0.76.1@sha256:790fd66d1697395d8693d1acaa1ea702406a20f109b6fc7bac8db623eca6c06c
dir=$(mktemp -d)
echo "$GH_TOKEN" | docker login ghcr.io -u "$GITHUB_ACTOR" --password-stdin
scan(){
 docker save -o "$dir/image.tar" "$1"
 docker run --rm --user "$(id -u):$(id -g)" --cap-drop=ALL --security-opt=no-new-privileges \
  -v "$dir:/reports" "$scanner" image --cache-dir /reports/cache --scanners vuln --list-all-pkgs \
  --input /reports/image.tar --format json --output "/reports/$2.json" "${@:3}"
}
mode=release
if [[ "$GITHUB_EVENT_NAME" != push ]]; then mode=maintenance; fi
baseline=()
if docker pull "$image:latest" 2>"$dir/pull.err"; then
 scan "$image:latest" before
 baseline=("$dir/before.json")
 fixes=$(node ci/policy.mjs count "${baseline[0]}")
 if [[ $mode == maintenance && $fixes == 0 ]]; then
  echo 'No fixable vulnerabilities. No rebuild needed.' >> "$GITHUB_STEP_SUMMARY"
  exit 0
 fi
elif [[ $mode == maintenance ]] || ! grep -Eqi 'manifest unknown|not found|name unknown' "$dir/pull.err"; then
 cat "$dir/pull.err"
 exit 1
fi
candidate="$image:build-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
docker build --pull --build-arg SECURITY_UPDATES=1 --label "org.opencontainers.image.revision=$GITHUB_SHA" \
 --label "org.opencontainers.image.source=$GITHUB_SERVER_URL/$GITHUB_REPOSITORY" -t "$candidate" .
docker run --rm --network none --cap-drop ALL --entrypoint /bin/bash "$candidate" -ec '
 bash -n /start
 test -x /init && test -x /start
 command -v ot-ctl && command -v iptables
 test ! -f /firmware/router-base.bin && test ! -e /usr/bin/tempio
 node --check /dock/preflight.mjs
 cd /app && node --input-type=module -e "import \"@matter/main\""
'
bash ci/start-test.sh "$candidate"
if (( ${#baseline[@]} )); then scan "$candidate" after --skip-db-update; else scan "$candidate" after; fi
node ci/policy.mjs "$mode" "$dir/after.json" "${baseline[@]}"
if [[ "$GITHUB_REF" == refs/heads/development/1.0 ]]; then
 test "$(gh api "repos/$GITHUB_REPOSITORY/git/ref/heads/development/1.0" --jq .object.sha)" = "$GITHUB_SHA"
 test "$(docker image inspect -f '{{index .Config.Labels "org.opencontainers.image.version"}}' "$candidate")" = 0.9.0
 docker push "$candidate"
 docker tag "$candidate" "$image:beta-0.9.0"
 docker push "$image:beta-0.9.0"
 echo 'Beta image published separately. The latest tag is unchanged.' >> "$GITHUB_STEP_SUMMARY"
 exit 0
fi
test "$GITHUB_REF" = refs/heads/main
test "$(gh api "repos/$GITHUB_REPOSITORY/commits/main" --jq .sha)" = "$GITHUB_SHA"
docker push "$candidate"
docker tag "$candidate" "$image:latest"
docker push "$image:latest"
echo "Published tested $candidate as latest" >> "$GITHUB_STEP_SUMMARY"
