# Double Take Custom — Docker deployment

This fork keeps the upstream Double Take API and UI in one container. The persistent `/data` volume contains the configuration, database, snapshots, training images and other application data.

## Requirements

- Docker Engine and Docker Compose v2
- A reachable MQTT broker that receives Frigate events
- Frigate with MQTT event publishing enabled
- CompreFace (optional until a CompreFace detector is configured)

## Install

```bash
git clone https://github.com/darkmagnet19/double-take-custom.git
cd double-take-custom
cp .env.example .env
docker compose up -d --build
```

Open `http://HOST:7000`. The first start creates `/data/config/config.yml` and `secrets.yml` in the named Docker volume. Edit the configuration through the Double Take Config UI or by editing the volume's files, then restart the container if required.

## Configure integrations

At minimum, configure the same MQTT broker used by Frigate. The broker address must be reachable **from inside the Double Take container**; do not use `localhost` unless the broker is in the same container.

Example `config.yml` fragment (replace addresses and keys with your own):

```yaml
mqtt:
  host: 192.168.1.10
  port: 1883
  username: your_mqtt_username
  password: your_mqtt_password

frigate:
  url: http://192.168.1.20:5000

detectors:
  compreface:
    url: http://192.168.1.30:8000
    key: YOUR_COMPREFACE_RECOGNITION_API_KEY
```

Use the CompreFace recognition service URL and its recognition API key. Do not expose API keys in screenshots or commit them to Git. If your CompreFace installation uses a different port or path, use the URL that works from the Double Take container.

## Verify

```bash
docker compose ps
docker compose logs -f double-take-custom
```

The container health check verifies that the API is responding. MQTT and Frigate connectivity are application-level integration checks and should also be verified in the Config/Status UI and logs. A healthy container alone does not prove that Frigate events are arriving.

## Updating

Back up the `double-take-data` volume before updating:

```bash
docker compose down
docker compose build --pull
docker compose up -d
```

Do not remove the volume when updating. `docker compose down -v` deletes persistent application data.

## Production isolation

The default host port is `7000`, deliberately separate from the standard Double Take port `3000`. Host port `7000` is mapped to container port `3000`; the application continues listening on port `3000` inside Docker. The container and volume are named `double-take-custom` and `double-take-data`. This Compose project does not stop or modify another Double Take installation.

## Current validation status

This source package includes a corrected Vue prop mutation, a Node 20 build definition, a single-container deployment and persistent storage configuration. It has **not** been represented as fully integration-tested in this packaging environment. Build it on the target Docker host and validate MQTT event delivery, CompreFace subject retrieval, match review persistence and opt-in training before relying on it.
