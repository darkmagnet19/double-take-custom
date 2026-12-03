#!/bin/sh
set -eu
mkdir -p "${STORAGE_PATH:-/data}" "${CONFIG_PATH:-/data/config}"
node -e 'require("./api/src/constants")()'
exec node ./api/server.js
