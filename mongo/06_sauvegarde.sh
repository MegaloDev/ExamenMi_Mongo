#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mkdir -p "$ROOT/sauvegarde"
mongodump --db uaz_tickets --out "$ROOT/sauvegarde/dump_$(date +%Y%m%d_%H%M%S)"
LATEST="$(find "$ROOT/sauvegarde" -maxdepth 1 -type d -name 'dump_*' | sort | tail -n 1)"
mongorestore --drop --nsFrom 'uaz_tickets.*' --nsTo 'uaz_tickets_verif.*' "$LATEST/uaz_tickets"
echo "Sauvegarde restaurée dans uaz_tickets_verif."
mongosh uaz_tickets --quiet --eval 'db.getCollectionNames().forEach(n => print(n + ": " + db.getCollection(n).countDocuments()))'
mongosh uaz_tickets_verif --quiet --eval 'db.getCollectionNames().forEach(n => print(n + ": " + db.getCollection(n).countDocuments()))'
