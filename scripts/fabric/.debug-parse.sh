#!/usr/bin/env bash
# Temporary debug harness for parse_definition_field (delete after verification)
parse_definition_field() {
  local definition="$1" field="$2"
  case "$field" in
    version) printf '%s' "$definition" | sed -nE "s/.*[Vv]ersion:? '?([^',]+)'?.*/\1/p" | head -1 ;;
    sequence) printf '%s' "$definition" | sed -nE 's/.*[Ss]equence:? ([0-9]+).*/\1/p' | head -1 ;;
    package_id) printf '%s' "$definition" | sed -nE "s/.*[Pp]ackage [Ii][Dd]:? '?([[:alnum:]_.:-]+)'.*/\1/p" | head -1 ;;
    *) echo "" ;;
  esac
}

t1="Committed chaincode definition for chaincode 'edutrust-anchor' on channel 'mychannel', version '1.0', sequence 1, endorsement plugin '', validation plugin '', package id 'abc-123'"
t2="Name: edutrust-anchor, Version: 2.0, Sequence: 4, Package ID: pkg_9f8e"
t3="Committed chaincode definition for edutrust-anchor: version: '1.0', sequence: 1"

for d in "$t1" "$t2" "$t3"; do
  echo "--- input: $d"
  echo "version=[$(parse_definition_field "$d" version)] sequence=[$(parse_definition_field "$d" sequence)] package_id=[$(parse_definition_field "$d" package_id)]"
done
