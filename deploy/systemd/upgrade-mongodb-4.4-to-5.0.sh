#!/usr/bin/env bash
#
# Upgrades the mongodb of a systemd deployment on ubuntu (see
# install-ubuntu.sh) from 4.4 to 5.0, in place.
#
# MongoDB cannot skip major versions, so going from 4.4 to 6.0 means
# running upgrade-mongodb-4.4-to-5.0.sh, then upgrade-mongodb-5.0-to-6.0.sh.
#
# Before anything is changed the script makes, in /tmp/mongo-4to5/,
#   - a mongodump archive of the whole instance (while it still runs)
#   - a copy of the data directory (while mongod is stopped)
#   - a copy of /etc/mongod.conf
#
# Rollback (back to 4.4):
#   systemctl stop mongod
#   switch /etc/apt/sources.list.d/mongodb-org-5.0.list back to 4.4
#   apt-get update && apt-get install --allow-downgrades mongodb-org=4.4.* ...
#     (all mongodb-org-* packages)
#   replace the data directory with /tmp/mongo-4to5/data (owner mongodb:mongodb)
#   systemctl start mongod
#
# Prints nothing but failures (and the confirmation prompt).
#
# Run as root:
#   ./upgrade-mongodb-4.4-to-5.0.sh
#
# Settings (environment variables):
#   ASSUME_YES=1     dont ask for confirmation

set -euo pipefail

CODENAME="focal" # ubuntu 20.04; mongodb has no 4.4 or 5.0 server packages for jammy
BACKUP_DIR="/tmp/mongo-4to5"
PORT="47017"
DB_PATH="/var/lib/mongodb"

# NOTE: listed explicitly, since the metapackage does not pin all of them
MONGODB_PACKAGES="mongodb-org mongodb-org-database mongodb-org-shell mongodb-org-server mongodb-org-mongos mongodb-org-tools mongodb-org-database-tools-extra"

export DEBIAN_FRONTEND="noninteractive"
export NEEDRESTART_MODE="a" # prevent apt outdated daemons popup

fail () { echo "[mongodb upgrade] ERROR: $*" >&2; exit 1; }

# --- helpers ----------------------------------------------------------------

# runs a snippet in mongosh, or in the legacy mongo shell (4.4)
mongo_eval () {
    if command -v mongosh >/dev/null 2>&1; then
        mongosh --quiet --port "$PORT" --eval "$1"
    else
        mongo --quiet --port "$PORT" --eval "$1"
    fi
}

wait_for_mongo () {
    for _ in $(seq 1 90); do
        if mongo_eval 'db.adminCommand({ ping: 1 }).ok' 2>/dev/null \
            | grep -q 1; then
            return 0
        fi
        sleep 1
    done
    journalctl -u mongod -n 30 --no-pager >&2 || true
    fail "mongod did not come up on port $PORT"
}


# --- preconditions ---------------------------------------------------------

[ "$(id -u)" = 0 ] || fail "run this as root"
test -d "$DB_PATH" || fail "data directory $DB_PATH not found"

grep -q 'avx' /proc/cpuinfo 2>/dev/null \
    || fail "this CPU has no AVX support, which MongoDB 5.0+ requires"

curl -fsS -o /dev/null \
    "https://repo.mongodb.org/apt/ubuntu/dists/${CODENAME}/mongodb-org/5.0/Release" \
    || fail "no mongodb 5.0 packages for ubuntu $CODENAME"

if [ "${ASSUME_YES:-}" != "1" ]; then
    read -r -p "[mongodb upgrade] continue? (yes/no) " answer
    [ "$answer" = "yes" ] || fail "aborted"
fi

# --- backups ---------------------------------------------------------------

mkdir -p "$BACKUP_DIR"
[ -z "$(ls -A "$BACKUP_DIR")" ] || fail "$BACKUP_DIR is not empty"

mongodump --quiet --port "$PORT" --archive --gzip > "$BACKUP_DIR/psydb.archive.gz"
test -s "$BACKUP_DIR/psydb.archive.gz" || fail "dump is empty"

systemctl stop mongod

cp -a "$DB_PATH" "$BACKUP_DIR/data"
cp -a /etc/mongod.conf "$BACKUP_DIR/"

# --- upgrade ----------------------------------------------------------------

curl -fsSL "https://pgp.mongodb.com/server-5.0.asc" \
    | gpg --yes -o "/usr/share/keyrings/mongodb-server-5.0.gpg" --dearmor
# NOTE: only one mongodb source may be active, otherwise apt would
# just take the newest version
rm -f /etc/apt/sources.list.d/mongodb-org-*.list
echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-5.0.gpg ] https://repo.mongodb.org/apt/ubuntu ${CODENAME}/mongodb-org/5.0 multiverse" \
    > "/etc/apt/sources.list.d/mongodb-org-5.0.list"

apt-get update -qq
# NOTE: keep our modified /etc/mongod.conf (port 47017)
# shellcheck disable=SC2086
apt-get install -y -qq \
    -o Dpkg::Options::="--force-confdef" \
    -o Dpkg::Options::="--force-confold" \
    $MONGODB_PACKAGES >/dev/null

INSTALLED="$(mongod --version | sed -n -E 's/^db version v([0-9.]+).*/\1/p')"
case "$INSTALLED" in
    5.0.*) ;;
    *) fail "expected mongod 5.0 after the upgrade, found $INSTALLED" ;;
esac

systemctl start mongod
wait_for_mongo

# NOTE: going on to 7.0+ later also needs "confirm: true" there
mongo_eval "db.adminCommand({ setFeatureCompatibilityVersion: '5.0' }).ok" \
    | grep -q 1 || fail "setting featureCompatibilityVersion 5.0 failed"
FCV="$(mongo_eval \
    'db.adminCommand({ getParameter: 1, featureCompatibilityVersion: 1 }).featureCompatibilityVersion.version')"
[ "$FCV" = "5.0" ] || fail "featureCompatibilityVersion is $FCV, expected 5.0"
