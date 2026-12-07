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

uuid_of() {
  echo "$1" | grep -Eo '[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}' | head -1
}

newest_ios_runtime() {
  xcrun simctl list runtimes | awk '/iOS/ && $0 !~ /unavailable/ { id=$NF } END { print id }'
}

pick_device() {
  local preferred="$1"
  local line udid type runtime
  line="$(xcrun simctl list devices available | awk -v name="$preferred" 'index($0, name) && $0 !~ /unavailable/ { print; exit }')"
  udid="$(uuid_of "$line")"
  if [[ -n "$udid" ]]; then
    echo "$udid"
    return
  fi
  line="$(xcrun simctl list devicetypes | awk -v name="$preferred" 'index($0, name) { print; exit }')"
  type="$(echo "$line" | sed -n 's/.*(\(com.apple.CoreSimulator.SimDeviceType[^)]*\)).*/\1/p')"
  runtime="$(newest_ios_runtime)"
  if [[ -z "$type" || -z "$runtime" ]]; then
    echo "No simulator or device type named: $preferred" >&2
    return 1
  fi
  echo "Creating $preferred on $runtime" >&2
  udid="$(xcrun simctl create "$preferred Screenshots" "$type" "$runtime")"
  echo "$udid"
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
    # Launch directly. simctl openurl stops on an "Open in Stargaze?" dialog.
    SIMCTL_CHILD_STARGAZE_SHOT="$shot" xcrun simctl launch "$udid" "$BUNDLE"
    # Cold start plus the night-sky calculation.
    sleep 14
    local file="$dir/${num}-${shot}.png"
    xcrun simctl io "$udid" screenshot "$file"
    local w h
    w="$(sips -g pixelWidth "$file" | awk '/pixelWidth/ {print $2}')"
    h="$(sips -g pixelHeight "$file" | awk '/pixelHeight/ {print $2}')"
    echo "$label $num-$shot ${w}x${h}"
    i=$((i + 1))
  done
  local distinct
  distinct="$(find "$dir" -name '*.png' -exec md5 -q {} \; | sort -u | wc -l | tr -d ' ')"
  echo "$label distinct pngs: $distinct"
  if [[ "$distinct" -lt 6 ]]; then
    echo "$label screenshots did not change between shots" >&2
    xcrun simctl spawn "$udid" log show --last 3m --style compact --predicate 'eventMessage CONTAINS "STARGAZE_SHOT"' | tail -n 40 >&2 || true
    exit 1
  fi
  xcrun simctl shutdown "$udid" || true
}

echo "Host timezone: $(date +%Z)"
LARGE="$(pick_device "iPhone 17 Pro Max" || pick_device "iPhone 16 Pro Max")"
set +e
SMALL="$(pick_device "iPhone 11 Pro Max" || pick_device "iPhone 14 Plus" || pick_device "iPhone XS Max" || pick_device "iPhone 15 Plus")"
set -e
echo "6.9-class: $LARGE"
echo "6.5-class: ${SMALL:-missing}"
if [[ -z "$LARGE" || -z "$SMALL" ]]; then
  echo "iPhone device types on this runner:" >&2
  xcrun simctl list devicetypes | grep iPhone >&2 || true
  exit 1
fi

boot_and_prepare "$LARGE"
capture_set "6.9" "$LARGE"
boot_and_prepare "$SMALL"
capture_set "6.5" "$SMALL"

echo "Wrote $OUT"
find "$OUT" -name '*.png' -print
