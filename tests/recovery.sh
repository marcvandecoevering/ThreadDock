#!/bin/bash
set -euo pipefail
root=$(mktemp -d)
export ROOT=$root
mkdir -p "$root/data"/{matter,thread,dashboard} "$root/bin"
echo '{"devices":{}}' > "$root/data/dashboard/routers.json"
echo A > "$root/data/matter/test"
cat > "$root/bin/docker" <<'STUB'
#!/bin/bash
case "$1" in
 stop|start) echo "$1" >> "$ROOT/calls";;
 inspect) case "$3" in
 *dashboard*) echo "$ROOT/data/dashboard";;
 */data*) echo "$ROOT/data";;
 *Running*) echo true;;
 *Image*) printf 'sha256:%064d\n' 0;;
 *) echo '[]';;
 esac;;
 *) exit 99;;
esac
STUB
chmod +x "$root/bin/docker"
export PATH="$root/bin:$PATH"
cmd=(bash tools/recovery.sh)
"${cmd[@]}" backup MyNAS "$root/snap"
"${cmd[@]}" verify MyNAS "$root/snap"
echo B > "$root/data/matter/test"
if "${cmd[@]}" restore MyNAS "$root/snap" <<< CANCEL; then exit 1; fi
[[ $(cat "$root/data/matter/test") == B ]]
"${cmd[@]}" restore MyNAS "$root/snap" <<< 'RESTORE MyNAS'
[[ $(cat "$root/data/matter/test") == A && $(cat "$root"/data.stage.*.previous/matter/test) == B ]]
echo damaged >> "$root/snap/appdata.tar.gz"
if "${cmd[@]}" restore MyNAS "$root/snap" <<< 'RESTORE MyNAS'; then exit 1; fi
[[ $(wc -l < "$root/calls") == 4 ]]
echo 'Passed backup, confirmation, restore, previous data and corrupt archive rejection'
