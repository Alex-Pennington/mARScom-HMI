#!/usr/bin/env bash
# ./install.sh            install the mARScom launcher for this user, and print the system commands to run
# ./install.sh --remove   remove the launcher, and print the commands that remove the system files
set -euo pipefail

repo=$(cd "$(dirname "$0")" && pwd)
apps=${XDG_DATA_HOME:-$HOME/.local/share}/applications
launcher=$apps/marscom-hmi.desktop
policy=/etc/chromium-browser/policies/managed/marscom-hmi.json
rules=/etc/udev/rules.d/69-marscom-hmi.rules

die() { printf 'install.sh: %s\n' "$1" >&2; exit 1; }

case ${1-} in
  --remove)
    rm -f "$launcher"
    printf 'Launcher removed. To remove the system files too:\n\n  sudo rm -f %s %s\n\n' "$policy" "$rules"
    printf 'The browser profile stays in %s\n' "$HOME/snap/chromium/common/marscom-hmi"
    exit ;;
  '') ;;
  *) die "unknown option $1" ;;
esac

snap list chromium >/dev/null 2>&1 || die 'needs the Chromium snap: sudo snap install chromium'
case $repo in
  "$HOME"/.*) die "the Chromium snap cannot read hidden folders: move $repo" ;;
  "$HOME"/*) ;;
  *) die "the Chromium snap can only read folders in your home: move $repo" ;;
esac
case $repo in *[!A-Za-z0-9/._-]*) die "the folder name may only have letters, digits, '.', '_' and '-': $repo" ;; esac

mkdir -p "$apps"
sed -e "s|@HOME@|$HOME|" -e "s|@REPO@|$repo|" "$repo/launcher/marscom-hmi.desktop" >"$launcher"
printf 'Launcher installed: mARScom\n'

if ! cmp -s "$repo/policy/marscom-hmi.json" "$policy" || ! cmp -s "$repo/udev/69-marscom-hmi.rules" "$rules"; then
  printf '\nThe add-on may not use the keyboard yet. Run this once, then plug the receiver or cable in again:\n\n'
  printf '  sudo install -D -m 644 %s %s\n' "$repo/policy/marscom-hmi.json" "$policy" "$repo/udev/69-marscom-hmi.rules" "$rules"
  printf '  sudo udevadm control --reload\n'
fi
