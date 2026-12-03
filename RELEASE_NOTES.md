# Custom release packaging notes

This release package is based on the uploaded repository snapshot (upstream Double Take 1.13.2 plus the custom review implementation). It fixes the Vue prop mutation that blocked the custom frontend build, replaces node-sass with Dart Sass, updates native API dependencies for Node 20, and provides a single-container Docker Compose deployment with a dedicated persistent `/data` volume and a non-default host port.

Validation performed while packaging:
- Source tree inspected.
- Vue prop mutation replaced with component-local review state.
- JavaScript syntax checks performed on changed backend files.
- Dockerfile, Compose file and runtime behaviour have **not** been executed in a Docker daemon in this environment.
- npm dependency resolution and Vue production compilation have **not** been run here; they require package registry access.
- MQTT, Frigate, CompreFace, database persistence and snapshot training remain deployment integration tests.

Do not treat this archive as a production-certified build until those tests pass on the target host.


## Deployment packaging update

- Default host port is 7000 (container port remains 3000).
- Docker build uses a multi-stage Node 20 image and npm ci for the frontend.
- API dependencies are installed with npm install because the checked-in API lockfile predates the dependency versions declared in api/package.json; regenerate api/package-lock.json in a network-enabled environment before treating builds as fully reproducible.
- This source archive has passed API JavaScript syntax checks and manifest/Compose YAML parsing. A full Docker build and live MQTT/Frigate/CompreFace integration test remain required before production rollout.
