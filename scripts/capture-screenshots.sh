#!/usr/bin/env bash
# Installs the simulator build and captures the App Store set on two phone sizes.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${ROOT}/screenshots-out"
APP="${1:-}"
if [[ -z "$APP" || ! -d "$APP" ]]; then
  echo "Usage: $0 /path/to/Stargaze.app" >&2
  exit 1
fi

BUNDLE="com.samay.stargaze"
SHOTS=(sky planet tonight alignments week find onboarding paywall)
mkdir -p "$OUT"

pick_device() {
  local preferred="$1"
  local udid
  udid="$(xcrun simctl list devices available | awk -v name="$preferred" '
    $0 ~ name && $0 !~ /unavailable/ {
      if (match($0, /[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}/)) {
        print substr($0, RSTART, RLENGTH); exit
      }
    }')"
  if [[ -n "$udid" ]]; then
    echo "$udid"
    return
  fi
  echo "No available simulator named: $preferred" >&2
  xcrun simctl list devices available >&2
  return 1
}

boot_and_prepare() {
  local udid="$1"
  xcrun simctl boot "$udid" 2>/dev/null || true
  xcrun simctl bootstatus "$udid" -b
  xcrun simctl status_bar "$udid" override \
    --time "9:41" \
    --batteryState charged \
    --batteryLevel 100 \
    --cellularMode active \
    --cellularBars 4 \
    --wifiMode active \
    --wifiBars 3 \
    --dataNetwork wifi
}

capture_set() {
  local label="$1"
  local udid="$2"
  local dir="$OUT/$label"
  mkdir -p "$dir"
  echo "Installing on $label ($udid)"
  xcrun simctl install "$udid" "$APP"
  local i=1
  for shot in "${SHOTS[@]}"; do
    local num
    num="$(printf '%02d' "$i")"
    xcrun simctl terminate "$udid" "$BUNDLE" 2>/dev/null || true
    sleep 1
    xcrun simctl openurl "$udid" "stargaze://shot?shot=${shot}"
    # Cold start plus the night-sky calculation.
    sleep 12
    local file="$dir/${num}-${shot}.png"
    xcrun simctl io "$udid" screenshot "$file"
    local w h
    w="$(sips -g pixelWidth "$file" | awk '/pixelWidth/ {print $2}')"
    h="$(sips -g pixelHeight "$file" | awk '/pixelHeight/ {print $2}')"
    echo "$label $num-$shot ${w}x${h}"
    i=$((i + 1))
  done
  xcrun simctl shutdown "$udid" || true
}

echo "Host timezone: $(date +%Z)"
LARGE="$(pick_device "iPhone 16 Pro Max" || pick_device "iPhone 17 Pro Max")"
SMALL="$(pick_device "iPhone 11 Pro Max" || pick_device "iPhone 14 Plus" || pick_device "iPhone XS Max")"
echo "6.9-class: $LARGE"
echo "6.5-class: $SMALL"

boot_and_prepare "$LARGE"
capture_set "6.9" "$LARGE"
boot_and_prepare "$SMALL"
capture_set "6.5" "$SMALL"

echo "Wrote $OUT"
find "$OUT" -name '*.png' -print
