# Build validation status

Checks completed while preparing this archive:

- All 75 API JavaScript files pass `node --check`.
- Root/API/frontend package manifests and lockfiles parse as JSON.
- `docker-compose.yml` parses as YAML and maps host port 7000 to container port 3000.
- Source archive includes frontend, API, `.build/Dockerfile`, and `.build/entrypoint.sh`.

Checks not completed:

- Docker image build and container startup (Docker Engine is not available in the packaging environment).
- Frontend production compilation (npm registry/network access is not available here).
- Runtime tests against your MQTT broker, Frigate, and CompreFace services.

Important reproducibility note: `api/package-lock.json` has dependency versions from before the current `api/package.json` updates (notably `better-sqlite3` and `canvas`). The Dockerfile therefore uses `npm install` for API dependencies so npm can reconcile the manifest and lockfile during the build. Regenerate and commit the API lockfile using `npm install` in a network-enabled Node 20 environment, then switch the Dockerfile API install step to `npm ci` for a fully locked build.

Do not treat a successful container health check alone as proof of end-to-end operation. Verify MQTT event ingestion, CompreFace subject retrieval, review persistence, and explicitly opted-in snapshot training before production use.
