# Sourced by every bash the fixture starts (BASH_ENV). kill is a bash builtin, so a fake on
# PATH cannot replace it; this function does, and fails only the cleanup's SIGTERM in the
# cleanup-failure scenario.
kill() {
  if [[ ${BSSW_FIXTURE_SCENARIO:-} == cleanup-failure && ${1:-} == -TERM ]]; then
    return 1
  fi
  builtin kill "$@"
}
