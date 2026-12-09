#!/usr/bin/env bash
# Build the workflow's image from Apptainer.def, whose base image is pinned by digest in
# image-lock.json, and record the image's SHA-256 beside it.
#   container/acquire.sh [output.sif]        (default: container/baseline.sif)
# Running it again replaces the image, then its checksum file.
set -Eeuo pipefail
umask 077
HERE=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
L2C_LOCK_FILE=${L2C_LOCK_FILE:-$HERE/image-lock.json}
L2C_APPTAINER_CMD=${L2C_APPTAINER_CMD:-apptainer}
OUTPUT=${1:-$HERE/baseline.sif}
case "$OUTPUT" in /*) ;; *) OUTPUT=$PWD/$OUTPUT ;; esac   # the build runs in container/, so use an absolute path

for name in $(compgen -v BSSW_); do
  printf 'L2C-PREQ-VALUE: %s is no longer read: settings now start with L2C_\n' "$name" >&2; exit 67
done
command -v "$L2C_APPTAINER_CMD" >/dev/null 2>&1 || {
  printf 'L2C-PREQ-APPTAINER: Apptainer is required\n' >&2; exit 65;
}
command -v python3 >/dev/null 2>&1 || {
  printf 'L2C-PREQ-COMMAND: python3 is required to read the image lock file\n' >&2; exit 66;
}
command -v sha256sum >/dev/null 2>&1 || {
  printf 'L2C-PREQ-COMMAND: sha256sum is required to record the image checksum\n' >&2; exit 66;
}

# The lock file and the definition must name the same pinned base image.
IFS=$'\t' read -r SOURCE SOURCE_DIGEST < <(python3 - "$L2C_LOCK_FILE" "$HERE/Apptainer.def" <<'PY'
import json, pathlib, re, sys
record = json.load(open(sys.argv[1], encoding="utf-8"))
source = record.get("ociSource", "")
digest = record.get("sourceDigest", "")
definition = pathlib.Path(sys.argv[2]).read_text(encoding="utf-8")
if record.get("schemaVersion") != 1 or not re.fullmatch(r"sha256:[0-9a-f]{64}", digest):
    raise SystemExit("L2C-PREQ-IMAGE: invalid acquisition metadata")
if not source.endswith("@" + digest) or digest not in definition:
    raise SystemExit("L2C-INTEGRITY-IMAGE: definition and OCI metadata are not digest-bound")
print(source, digest, sep="\t")
PY
)
[[ -n "$SOURCE" && -n "$SOURCE_DIGEST" ]] || exit 68

# Build into a temporary file, then move the image and its checksum file into place.
mkdir -p -- "$(dirname -- "$OUTPUT")"
TEMP=${OUTPUT}.partial.$$
SUM_TEMP=${OUTPUT}.sha256.partial.$$
trap 'rm -f -- "$TEMP" "$SUM_TEMP"' EXIT
(
  cd "$HERE"
  "$L2C_APPTAINER_CMD" build "$TEMP" Apptainer.def
)
DIGEST_OUTPUT=$(sha256sum -- "$TEMP")
SIF_DIGEST=${DIGEST_OUTPUT%%[[:space:]]*}
[[ "$SIF_DIGEST" =~ ^[0-9a-f]{64}$ ]] || {
  printf 'L2C-INTEGRITY-IMAGE: invalid SIF digest output\n' >&2; exit 71;
}
chmod 0444 "$TEMP"
printf '%s  %s\n' "$SIF_DIGEST" "$(basename -- "$OUTPUT")" > "$SUM_TEMP"
mv -f -- "$TEMP" "$OUTPUT"
mv -f -- "$SUM_TEMP" "${OUTPUT}.sha256"
printf 'Built the image from its pinned base and recorded its SHA-256.\n'
