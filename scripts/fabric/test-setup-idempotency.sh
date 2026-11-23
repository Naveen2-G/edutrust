#!/usr/bin/env bash
set -euo pipefail

SOURCE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TEMP_ROOT="$(mktemp -d)"
trap 'rm -rf "$TEMP_ROOT"' EXIT
PROJECT="$TEMP_ROOT/project"; BIN="$TEMP_ROOT/bin"; NETWORK="$PROJECT/.local/fabric-samples/test-network"; FBIN="$PROJECT/.local/fabric-samples/bin"
mkdir -p "$PROJECT/scripts/fabric" "$PROJECT/fabric/chaincode/anchor-contract" "$PROJECT/server" "$NETWORK/scripts" "$BIN" "$FBIN"
cp "$SOURCE_ROOT/scripts/fabric/setup-test-network.sh" "$PROJECT/scripts/fabric/setup-test-network.sh"
cat > "$FBIN/peer" <<WRAP
#!/usr/bin/env bash
exec "$BIN/peer" "\$@"
WRAP
chmod +x "$FBIN/peer"
STATE="$TEMP_ROOT/state"; CALL_LOG="$TEMP_ROOT/calls.log"; export STATE CALL_LOG
: > "$CALL_LOG"
cat > "$NETWORK/network.sh" <<'MOCK'
#!/usr/bin/env bash
printf 'network.sh %s\n' "$*" >> "$CALL_LOG"
MOCK
cat > "$NETWORK/scripts/envVar.sh" <<'MOCK'
#!/usr/bin/env bash
setGlobals() {
  export CORE_PEER_LOCALMSPID=Org1MSP
  export CORE_PEER_MSPCONFIGPATH=/mock/admin/msp
  export CORE_PEER_ADDRESS=localhost:7051
  export CORE_PEER_TLS_ROOTCERT_FILE=/mock/org1-tlsca.pem
  export ORDERER_CA=/mock/orderer-ca.pem
  export PEER0_ORG1_CA=/mock/org1-ca.pem
  export PEER0_ORG2_CA=/mock/org2-ca.pem
}
MOCK
cat > "$BIN/docker" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
printf 'docker %s\n' "$*" >> "$CALL_LOG"
if [[ "$1" == info ]]; then exit 0; fi
if [[ "$1" == ps ]]; then printf '%s\n' peer0.org1.example.com orderer.example.com; exit 0; fi
if [[ "$1" == exec ]]; then printf 'mychannel\n'; exit 0; fi
MOCK
cat > "$BIN/peer" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
printf 'peer %s\n' "$*" >> "$CALL_LOG"
if [[ " $* " == *' channel list '* ]]; then printf 'mychannel\n'; exit 0; fi
if [[ " $* " == *'querycommitted'* ]]; then
  case "${MOCK_DEFINITION:-matching}" in
    matching) printf "Committed chaincode definition for chaincode 'edutrust-anchor', version '1.0', sequence 1, endorsement plugin 'escc', validation plugin 'vscc'\nApprovals: [Org1MSP: true, Org2MSP: true]\n"; exit 0;;
    mismatch) printf "Committed chaincode definition for chaincode 'edutrust-anchor', version '2.0', sequence 4, endorsement plugin 'escc', validation plugin 'vscc'\n"; exit 0;;
    authorization) echo 'Error: query failed with status: 500 - Failed to authorize invocation due to failed ACL check' >&2; exit 1;;
    connection) echo 'Error: failed to create deliver client: orderer client failed to connect: connection refused' >&2; exit 1;;
    tls) echo 'Error: failed to create deliver client: x509: certificate signed by unknown authority' >&2; exit 1;;
    not_committed) echo 'Error: chaincode definition for edutrust-anchor not found in channel mychannel' >&2; exit 1;;
    missing|failure) echo 'query failed' >&2; exit 1;;
  esac
fi
if [[ " $* " == *' chaincode query '* ]]; then [[ -f "$STATE" ]]; exit $?; fi
if [[ " $* " == *' chaincode invoke '* ]]; then
  case "${MOCK_INVOKE:-success}" in
    failure) echo 'invoke failed' >&2; exit 7 ;;
    interrupt) echo 'invoke interrupted' >&2; exit 130 ;;
  esac
  touch "$STATE"
  exit 0
fi
printf 'unexpected peer command\n' >&2; exit 2
MOCK
chmod +x "$BIN"/* "$NETWORK/network.sh"
export PATH="$BIN:$PATH"

run_expect() { local expected="$1"; shift; set +e; "$@" >/dev/null 2>&1; local result=$?; set -e; [[ "$result" -eq "$expected" ]] || { echo "FAIL: expected exit $expected, got $result for $*"; exit 1; }; }

# Test: status with committed definition
run_expect 0 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --status
! grep -q 'chaincode invoke' "$CALL_LOG" || { echo 'FAIL: status invoked chaincode'; exit 1; }
# status must never trigger a deploy: no lifecycle install/approve/commit commands logged
! grep -Eq 'chaincode (install|approveformyorg|checkcommitreadiness|commit)' "$CALL_LOG" || { echo 'FAIL: status attempted deployment'; exit 1; }

# Test: deploy with matching definition (idempotency)
MOCK_DEFINITION=matching run_expect 0 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --deploy
! grep -q 'chaincode invoke' "$CALL_LOG" || { echo 'FAIL: deployment check invoked chaincode'; exit 1; }

# Test: deploy with version/sequence mismatch
MOCK_DEFINITION=mismatch run_expect 3 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --deploy

# Test: deploy with chaincode not committed
MOCK_DEFINITION=not_committed run_expect 2 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --deploy

# Test: deploy with authorization failure
MOCK_DEFINITION=authorization run_expect 2 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --deploy

# Test: deploy with connection failure
MOCK_DEFINITION=connection run_expect 2 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --deploy

# Test: deploy with TLS failure
MOCK_DEFINITION=tls run_expect 2 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --deploy

# Test: deploy with unexpected query failure
MOCK_DEFINITION=failure run_expect 2 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --deploy

# Test: status with authorization failure reports correct error
MOCK_DEFINITION=authorization run_expect 2 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --status

# Test: status with connection failure reports correct error
MOCK_DEFINITION=connection run_expect 2 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --status

# Test: status with TLS failure reports correct error
MOCK_DEFINITION=tls run_expect 2 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --status

# Test: status with not committed
MOCK_DEFINITION=not_committed run_expect 2 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --status

# Test: CLI entirely unavailable (peer binary hidden and mock bin removed from PATH) must be reported distinctly, not treated as authz/not-committed
mv "$FBIN/peer" "$TEMP_ROOT/peer.hidden"
PATH="$(printf '%s' "$PATH" | tr ':' '\n' | grep -v "^${BIN}$" | paste -sd:)" run_expect 2 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --status
PATH="$(printf '%s' "$PATH" | tr ':' '\n' | grep -v "^${BIN}$" | paste -sd:)" run_expect 2 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --deploy
mv "$TEMP_ROOT/peer.hidden" "$FBIN/peer"

# Test: seed without confirmation
run_expect 3 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --seed-test-anchor
! grep -q 'chaincode invoke' "$CALL_LOG" || { echo 'FAIL: seed invoked despite missing explicit confirmation'; exit 1; }

# Test: seed with explicit confirmation
CONFIRM_LEDGER_WRITE=yes run_expect 0 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --seed-test-anchor
[[ -f "$STATE" ]] || { echo 'FAIL: explicit seed mock did not invoke'; exit 1; }

# Test: repeated seed is idempotent (does not submit duplicate)
invoke_count=$(grep -c 'chaincode invoke' "$CALL_LOG" || true)
CONFIRM_LEDGER_WRITE=yes run_expect 0 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --seed-test-anchor
[[ "$(grep -c 'chaincode invoke' "$CALL_LOG" || true)" -eq "$invoke_count" ]] || { echo 'FAIL: repeated seed submitted a duplicate transaction'; exit 1; }

# Test: failed seed does not mutate state
rm -f "$STATE"
MOCK_INVOKE=failure CONFIRM_LEDGER_WRITE=yes run_expect 7 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --seed-test-anchor
[[ ! -f "$STATE" ]] || { echo 'FAIL: failed seed mutated mock ledger state'; exit 1; }

# Test: interrupted seed does not mutate state
MOCK_INVOKE=interrupt CONFIRM_LEDGER_WRITE=yes run_expect 130 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --seed-test-anchor
[[ ! -f "$STATE" ]] || { echo 'FAIL: interrupted seed mutated mock ledger state'; exit 1; }

# Test: final deploy with matching definition succeeds
MOCK_DEFINITION=matching run_expect 0 bash "$PROJECT/scripts/fabric/setup-test-network.sh" --deploy

printf 'PASS: status, error classification, matching, mismatch, authorization, connection, TLS, not_committed, and explicit seed behavior validated.\n'
