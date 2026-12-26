#!/bin/bash
# Run on Unraid with a private, trusted backup directory. Never use downloaded archives.
set -euo pipefail
umask 077
die(){ echo "$*" >&2; exit 1; }
[[ $# == 3 ]] || die 'Use backup|verify|restore CONTAINER /absolute/private/snapshot'
op=$1; name=$2; snapshot=$3
[[ "$name" =~ ^[a-zA-Z0-9][a-zA-Z0-9_.-]*$ && $snapshot == /* && $snapshot != / ]] || die 'Invalid name or path'
[[ "$op" == backup || "$op" == verify || "$op" == restore ]] || die 'Unknown operation'
mount_path(){
 docker inspect -f "{{range .Mounts}}{{if eq .Destination \"$1\"}}{{.Source}}{{end}}{{end}}" "$name"
}
data=$(mount_path /data)
dashboard=$(mount_path /dashboard)
[[ -d $data && $data == /*/* && ! -L $data && -d $data/thread && -d $data/matter && -f $dashboard/routers.json ]] || die 'Check ThreadDock data mounts'
[[ "$dashboard" -ef "$data/dashboard" && ! -L $data/dashboard && ! -L $data/thread && ! -L $data/matter ]] || die 'Dashboard must be the dashboard subdirectory'
data=$(realpath "$data")
snapshot=$(realpath -m "$snapshot")
[[ $snapshot != "$data" && $snapshot != "$data/"* ]] || die 'Store snapshots outside appdata for this container'
image=$(docker inspect -f '{{.Image}}' "$name")
[[ "$image" =~ ^sha256:[a-f0-9]{64}$ ]] || die 'Unknown image'
running=$(docker inspect -f '{{.State.Running}}' "$name")
paused=no
resume(){
 if [[ $paused == yes ]]; then docker start "$name" >/dev/null; fi
}
trap resume EXIT
pause(){
 if [[ $running == true ]]; then docker stop "$name" >/dev/null; paused=yes; fi
}
verify(){
 (cd "$snapshot" && sha256sum --status -c SHA256SUMS && gzip -t appdata.tar.gz && tar -tzf appdata.tar.gz >/dev/null) || die 'Invalid or incomplete backup'
 [[ $(cat "$snapshot/data-path") == "$data" ]] || die 'Restore requires the original data path'
 echo 'Verified backup files'
}
if [[ $op == backup ]]; then
 mkdir -m 700 -- "$snapshot"
 printf '%s\n' "$image" > "$snapshot/image"
 printf '%s\n' "$data" > "$snapshot/data-path"
 docker inspect "$name" > "$snapshot/container.json"
 pause
 tar -C "$data" -czf "$snapshot/appdata.tar.gz" .
 (cd "$snapshot" && sha256sum image data-path container.json appdata.tar.gz > SHA256SUMS)
 verify
 echo "Keep the matching image $image available."
 exit
fi
verify
if [[ $op == verify ]]; then exit; fi
[[ "$(cat "$snapshot/image")" == "$image" ]] || die 'Select the original image before restoring'
read -r -p "Type RESTORE $name to replace its data with this trusted backup: " confirmation
[[ $confirmation == "RESTORE $name" ]] || die 'Cancelled'
stage=$(mktemp -d "$data.stage.XXXXXXXX")
tar --numeric-owner -xzf "$snapshot/appdata.tar.gz" -C "$stage"
[[ -d $stage/matter && -d $stage/thread && -f $stage/dashboard/routers.json ]] || die 'Snapshot missing service data'
for sub in dashboard thread matter;do [[ ! -L "$stage/$sub" ]] || die 'Unexpected symlink';done
if [[ -L $data/.radio ]];then
 [[ -L $stage/.radio && $(readlink "$stage/.radio") == "$(readlink "$data/.radio")" ]] || die 'Radio mismatch'
fi
previous=$stage.previous
[[ ! -e $previous && ! -L $previous ]] || die 'Choose a new staging location'
pause
mv -T -- "$data" "$previous"
if ! mv -T -- "$stage" "$data"; then mv -T -- "$previous" "$data"; die 'Restore failed'; fi
echo "Kept previous data at $previous. Verify health, device control and names."
