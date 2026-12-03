# Double Take Custom Review Features

This fork adds human review to the Match cards and a CompreFace subjects endpoint.

## Human review

Each match card includes a Human verification panel. Select an identity (or `Unknown`) and save using **Yes / Confirm** or **No / Correct**. Review data is stored in a separate `match_review` table; the detector response is not rewritten. The original AI identity is recorded separately from the human-confirmed identity.

## CompreFace subjects

`GET /api/subjects` reads the subject list from the configured CompreFace instance. The Match panel fetches subjects when it opens and has a refresh button to retrieve newly created subjects.

## Snapshot training

The `Train this snapshot` checkbox is unchecked by default. Training is only requested when it is explicitly checked and the review is saved as a known, confirmed identity. Unknown identities and unsafe folder names are rejected for training. The snapshot is copied into the existing training media structure and queued through Double Take's existing training utility.

## Testing status

Backend JavaScript syntax was checked with Node's `--check`. Frontend dependency installation/build could not be completed in this environment because npm registry DNS/network access failed (`EAI_AGAIN registry.npmjs.org`). Therefore, this source package is not represented as a fully build-verified release yet; perform the frontend build and integration test in the user's WSL Docker environment before deploying.
