#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
FABRIC_DIR="${ROOT_DIR}/.local/fabric-samples"
NETWORK_DIR="${FABRIC_DIR}/test-network"
CHAINCODE_DIR="${ROOT_DIR}/fabric/chaincode/anchor-contract"
CHANNEL="${FABRIC_CHANNEL:-mychannel}"
CHAINCODE="${FABRIC_CHAINCODE:-edutrust-anchor}"
MODE="status"
EXPECTED_VERSION="${FABRIC_CHAINCODE_VERSION:-1.0}"
EXPECTED_SEQUENCE="${FABRIC_CHAINCODE_SEQUENCE:-}"
EXPECTED_PACKAGE_ID="${FABRIC_CHAINCODE_PACKAGE_ID:-}"

usage() {
  cat <<'EOF'
Usage: setup-test-network.sh [--status|--network|--deploy|--seed-test-anchor|--write-env|--down]

Default and --status are read-only. Deployment and seed modes require an authorized Fabric CLI identity.
EOF
}

for arg in "$@"; do
  case "$arg" in
    --status) MODE=status ;;
    --network) MODE=network ;;
    --deploy) MODE=deploy ;;
    --seed-test-anchor) MODE=seed ;;
    --write-env) MODE=write-env ;;
    --down) MODE=down ;;
    --help|-h) usage; exit 0 ;;
    *) echo "Unknown option: $arg" >&2; usage >&2; exit 2 ;;
  esac
done

require_network_dir() { [[ -d "${NETWORK_DIR}" ]] || { echo "Fabric test-network is not present: ${NETWORK_DIR}" >&2; exit 1; }; }
require_docker() { command -v docker >/dev/null 2>&1 || { echo "Docker is required." >&2; exit 1; }; docker info >/dev/null 2>&1 || { echo "Docker daemon is unavailable." >&2; exit 1; }; }
network_running() { docker ps --format '{{.Names}}' | grep -qx 'peer0.org1.example.com' && docker ps --format '{{.Names}}' | grep -qx 'orderer.example.com'; }
channel_joined() { docker exec peer0.org1.example.com peer channel list 2>/dev/null | grep -Fxq "${CHANNEL}" && docker exec peer0.org2.example.com peer channel list 2>/dev/null | grep -Fxq "${CHANNEL}"; }

setup_admin_cli() {
  if [[ ! -f "${NETWORK_DIR}/scripts/envVar.sh" ]]; then echo "ERROR: envVar.sh not found; Fabric test-network setup incomplete" >&2; return 1; fi
  if [[ -d "${FABRIC_DIR}/bin" ]]; then export PATH="${FABRIC_DIR}/bin:${PATH}"; fi
  if [[ ! -d "${FABRIC_DIR}/bin" ]] || ! command -v peer >/dev/null 2>&1; then echo "ERROR: Fabric peer CLI not found in ${FABRIC_DIR}/bin" >&2; return 1; fi
  if [[ -d "${FABRIC_DIR}/config" ]]; then export FABRIC_CFG_PATH="${FABRIC_DIR}/config"; fi
  export TEST_NETWORK_HOME="${NETWORK_DIR}" OVERRIDE_ORG="" VERBOSE=false
  # shellcheck disable=SC1091
  source "${NETWORK_DIR}/scripts/envVar.sh"
  setGlobals "${FABRIC_ORG:-1}"
  [[ -d "${CORE_PEER_MSPCONFIGPATH}" ]] || { echo "ERROR: admin MSP does not exist: ${CORE_PEER_MSPCONFIGPATH}" >&2; return 1; }
  [[ "${CORE_PEER_MSPCONFIGPATH}" == *"/users/Admin@"* ]] || { echo "ERROR: administrative CLI must use an organization Admin MSP" >&2; return 1; }
  export CORE_PEER_TLS_ENABLED=true
}

admin_query() {
  local org="$1" channel="$2" chaincode="$3"
  FABRIC_ORG="$org" setup_admin_cli || return 1
  peer lifecycle chaincode querycommitted -C "$channel" -n "$chaincode"
}

classify_lifecycle_error() {
  local output="$1" status="$2"
  if (( status == 0 )); then echo "COMMITTED"; return 0; fi
  if [[ "$output" == *"Failed to authorize"* || "$output" == *"failed ACL check"* || "$output" == *"Failed evaluating policy"* ]]; then echo "AUTHORIZATION_FAILED"; return 0; fi
  if [[ "$output" == *"transport"* || "$output" == *"connection refused"* || "$output" == *"deadline"* || "$output" == *"TLS"* || "$output" == *"certificate"* ]]; then echo "CONNECTION_OR_TLS_FAILED"; return 0; fi
  if [[ "$output" == *"namespace"*"not defined"* || "$output" == *"has not been approved"* || "$output" == *"is not installed"* ]]; then echo "NOT_COMMITTED"; return 0; fi
  echo "UNKNOWN"
}

query_committed_definition() {
  local channel="$1" chaincode="$2" org="${3:-1}"
  set +e
  local definition status category
  definition=$(admin_query "$org" "$channel" "$chaincode" 2>&1)
  status=$?
  set -e
  category=$(classify_lifecycle_error "$definition" "$status")
  if [[ "$category" == "COMMITTED" ]]; then printf '%s' "$definition"; return 0; fi
  printf '%s' "$category"; return 1
}

status() {
  require_docker
  require_network_dir
  if ! network_running; then echo "STATUS: network is not running"; return 1; fi
  if ! channel_joined; then echo "STATUS: required peers have not both joined ${CHANNEL}"; return 1; fi
  echo "STATUS: network is running and both peers joined ${CHANNEL}"
  local result query_status
  result=$(query_committed_definition "${CHANNEL}" "${CHAINCODE}") || query_status=$?
  if (( ${query_status:-0} == 0 )); then
    printf '%s\n' "$result" | sed -E 's/(package ID: )[[:alnum:]_.:-]+/\1[REDACTED]/g'
    echo "CHAINCODE: committed definition query succeeded"
    return 0
  fi
  case "$result" in
    CLI_UNAVAILABLE) echo "CHAINCODE: authorized CLI environment unavailable; no deployment action taken" >&2; return 2 ;;
    AUTHORIZATION_FAILED) echo "CHAINCODE: lifecycle query authorization failed; verify admin identity" >&2; return 2 ;;
    CONNECTION_OR_TLS_FAILED) echo "CHAINCODE: peer connection or TLS failed" >&2; return 2 ;;
    NOT_COMMITTED) echo "CHAINCODE: no committed definition found" >&2; return 2 ;;
    *) echo "CHAINCODE: lifecycle query failed with unexpected error" >&2; return 2 ;;
  esac
}

create_network() {
  require_docker
  if [[ ! -d "${NETWORK_DIR}" ]]; then mkdir -p "${ROOT_DIR}/.local"; git clone --depth 1 --branch main https://github.com/hyperledger/fabric-samples.git "${FABRIC_DIR}"; fi
  cd "${NETWORK_DIR}"
  if network_running; then echo "NETWORK: already running; no setup action taken"; return 0; fi
  bash network.sh up createChannel -ca -c "${CHANNEL}"
  echo "NETWORK: created and channel requested"
}

parse_definition_field() {
  local definition="$1" field="$2"
  # Fabric CLI emits "version '1.0'" (plain) or "Version: '1.0'" (--output json long form).
  case "$field" in
    version) printf '%s' "$definition" | sed -nE "s/.*[Vv]ersion:? '?([^',]+)'?.*/\1/p" | head -1 ;;
    sequence) printf '%s' "$definition" | sed -nE 's/.*[Ss]equence:? ([0-9]+).*/\1/p' | head -1 ;;
    package_id) printf '%s' "$definition" | sed -nE "s/.*[Pp]ackage [Ii][Dd]:? '?([[:alnum:]_.:-]+)'.*/\1/p" | head -1 ;;
    *) echo "" ;;
  esac
}

deploy() {
  require_docker; require_network_dir
  network_running || { echo "DEPLOY: required network is not running" >&2; exit 1; }
  channel_joined || { echo "DEPLOY: both peers must join ${CHANNEL}" >&2; exit 1; }
  local result query_status
  result=$(query_committed_definition "${CHANNEL}" "${CHAINCODE}") || query_status=$?
  if (( ${query_status:-0} != 0 )); then
    case "$result" in
      CLI_UNAVAILABLE) echo "DEPLOY: authorized CLI environment unavailable; no lifecycle action taken" >&2; exit 2 ;;
      AUTHORIZATION_FAILED) echo "DEPLOY: lifecycle query authorization failed; verify admin identity" >&2; exit 2 ;;
      CONNECTION_OR_TLS_FAILED) echo "DEPLOY: peer connection or TLS failed; no lifecycle action taken" >&2; exit 2 ;;
      NOT_COMMITTED) echo "DEPLOY: no committed definition found; deployment required but not performed" >&2; exit 2 ;;
      *) echo "DEPLOY: lifecycle query failed; deployment blocked" >&2; exit 2 ;;
    esac
  fi
  local committed_version committed_sequence committed_package_id
  committed_version=$(parse_definition_field "$result" version)
  committed_sequence=$(parse_definition_field "$result" sequence)
  committed_package_id=$(parse_definition_field "$result" package_id)
  local version_match=false sequence_match=true package_id_match=true
  [[ "$committed_version" == "$EXPECTED_VERSION" ]] && version_match=true
  if [[ -n "$EXPECTED_SEQUENCE" ]] && [[ "$committed_sequence" != "$EXPECTED_SEQUENCE" ]]; then sequence_match=false; fi
  if [[ -n "$EXPECTED_PACKAGE_ID" ]] && [[ "$committed_package_id" != "$EXPECTED_PACKAGE_ID" ]]; then package_id_match=false; fi
  if [[ "$version_match" == true ]] && [[ "$sequence_match" == true ]] && [[ "$package_id_match" == true ]]; then
    echo "DEPLOY: committed definition matches requested settings (version=${committed_version}, sequence=${committed_sequence}); skipped deployment"
    return 0
  fi
  echo "DEPLOY: committed definition mismatch (version=${committed_version}, sequence=${committed_sequence}); no lifecycle action taken" >&2
  exit 3
}

seed() {
  require_docker; require_network_dir
  setup_admin_cli || { echo "SEED: authorized CLI environment unavailable" >&2; exit 2; }
  key="edutrust-test-anchor-001"
  query=$(printf '{"Args":["GetAnchor","%s"]}' "$key")
  payload='{"anchorSchemaVersion":"academic-record-anchor-v1","anchorKey":"edutrust-test-anchor-001","recordType":"ASSESSMENT_RESULT","recordReference":"synthetic-record-001","revisionNumber":1,"recordHash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","canonicalizationVersion":"1","institutionReference":"synthetic-institution-001"}'
  local query_rc=0
  peer chaincode query -C "${CHANNEL}" -n "${CHAINCODE}" -c "$query" >/dev/null 2>&1 || query_rc=$?
  if (( query_rc == 0 )); then echo "SEED: deterministic test anchor already exists; no transaction submitted"; return 0; fi
  if [[ "${CONFIRM_LEDGER_WRITE:-}" != "yes" ]]; then echo "SEED: anchor missing; set CONFIRM_LEDGER_WRITE=yes for an explicit authorized operation" >&2; exit 3; fi
  invoke=$(node -e "console.log(JSON.stringify({function:'AnchorRecord',Args:[process.argv[1]]}))" "$payload")
  peer chaincode invoke -o localhost:7050 --ordererTLSHostnameOverride orderer.example.com --tls --cafile "${ORDERER_CA}" -C "${CHANNEL}" -n "${CHAINCODE}" --peerAddresses localhost:7051 --tlsRootCertFiles "${PEER0_ORG1_CA}" --peerAddresses localhost:9051 --tlsRootCertFiles "${PEER0_ORG2_CA}" -c "$invoke"
  echo "SEED: deterministic test anchor submitted"
}

write_env() {
  require_network_dir
  local org1="${NETWORK_DIR}/organizations/peerOrganizations/org1.example.com"
  local key_file
  key_file=$(find "${org1}/users/User1@org1.example.com/msp/keystore" -type f -print -quit)
  [[ -f "$key_file" ]] || { echo "WRITE-ENV: private key was not found; no file written" >&2; exit 1; }
  cat > "${ROOT_DIR}/server/.env.fabric.local" <<EOF
BLOCKCHAIN_ADAPTER=fabric
FABRIC_NETWORK=edutrust-test-network
FABRIC_MSP_ID=Org1MSP
FABRIC_CERTIFICATE_PATH=${org1}/users/User1@org1.example.com/msp/signcerts/cert.pem
FABRIC_PRIVATE_KEY_PATH=${key_file}
FABRIC_TLS_CERT_PATH=${NETWORK_DIR}/organizations/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt
FABRIC_TLS_SERVER_NAME=peer0.org1.example.com
FABRIC_PEER_ENDPOINT=localhost:7051
FABRIC_CHANNEL=${CHANNEL}
FABRIC_CHAINCODE=${CHAINCODE}
EOF
  echo "WRITE-ENV: generated server/.env.fabric.local"
}

case "$MODE" in
  status) status ;;
  network) create_network ;;
  deploy) deploy ;;
  seed) seed ;;
  write-env) write_env ;;
  down) require_network_dir; bash "${NETWORK_DIR}/network.sh" down ;;
esac
