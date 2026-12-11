#!/usr/bin/env bash
# Download the full-resolution PNG sheets the art was generated as (art/ keeps JPEG copies only).
set -e
cd "$(dirname "$0")/../../.."
mkdir -p art/source-png
base=https://d8j0ntlcm91z4.cloudfront.net/user_3BjvcrADoxYuH58IuugwsdUfAHK/hf_20261211_
# art/prompts/sources.txt: "name stem" for every final sheet
grep -v "^#" art/prompts/sources.txt | while read -r name stem; do
  case "$name" in *_model|*_parts) curl -sf -o "art/source-png/$name.png" "$base$stem.png" && echo "$name";; esac
done
