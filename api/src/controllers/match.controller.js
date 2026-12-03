const fs = require('fs');
const path = require('path');
const training = require('../util/train.util');
const sizeOf = require('probe-image-size');
const database = require('../util/db.util');
const filesystem = require('../util/fs.util');
const { tryParseJSON } = require('../util/validators.util');
const { jwt } = require('../util/auth.util');
const process = require('../util/process.util');
const { AUTH, STORAGE, UI } = require('../constants')();
const { BAD_REQUEST } = require('../constants/http-status');
const DETECTORS = require('../constants/config').detectors();

const format = async (matches) => {
  const token = AUTH && matches.length ? jwt.sign({ route: 'storage' }) : null;
  matches = await Promise.all(
    matches.map(async (obj) => {
      const { id, filename, event, response, isTrained } = obj;
      const { camera, type, zones, updatedAt } = JSON.parse(event);
      const key = `matches/${filename}`;
      const { width, height } = await sizeOf(
        fs.createReadStream(`${STORAGE.MEDIA.PATH}/${key}`)
      ).catch((/* error */) => ({ width: 0, height: 0 }));

      const [review] = database.connect().prepare('SELECT * FROM match_review WHERE matchId = ?').all(id);
      return {
        id,
        camera,
        type,
        zones,
        file: {
          key,
          filename,
          width,
          height,
        },
        isTrained: !!isTrained,
        response: JSON.parse(response),
        review: review || null,
        createdAt: obj.createdAt,
        updatedAt: updatedAt || null,
        token,
      };
    })
  );
  return matches;
};

module.exports.get = async (req, res) => {
  const limit = UI.PAGINATION.LIMIT;
  const { sinceId, page } = req.query;
  const filters = tryParseJSON(req.query.filters);

  const db = database.connect();

  if (!filters || !Object.keys(filters).length) {
    const [total] = db.prepare(`SELECT COUNT(*) count FROM match`).all();
    const matches = db
      .prepare(
        `SELECT * FROM match
          LEFT JOIN (SELECT filename as isTrained FROM train GROUP BY filename) train ON train.isTrained = match.filename
          ORDER BY createdAt DESC
          LIMIT ?,?`
      )
      .bind(limit * (page - 1), limit)
      .all();

    return res.send({ total: total.count, limit, matches: await format(matches) });
  }

  const confidenceQuery =
    filters.confidence === 0 ? `OR json_extract(value, '$.confidence') IS NULL` : '';

  const filteredIds = db
    .prepare(
      `SELECT t.id, t.event, detector, value FROM (
          SELECT match.id, event, json_extract(value, '$.detector') detector, json_extract(value, '$.results') results
          FROM match, json_each( match.response)
          ) t, json_each(t.results)
        WHERE json_extract(value, '$.name') IN (${database.params(filters.names)})
        AND json_extract(value, '$.match') IN (${database.params(filters.matches)})
        AND json_extract(t.event, '$.camera') IN (${database.params(filters.cameras)})
        AND json_extract(t.event, '$.type') IN (${database.params(filters.types)})
        AND (json_extract(value, '$.confidence') >= ? ${confidenceQuery})
        AND json_extract(value, '$.box.width') >= ?
        AND json_extract(value, '$.box.height') >= ?
        AND detector IN (${database.params(filters.detectors)})
        GROUP BY t.id`
    )
    .bind(
      filters.names,
      filters.matches.map((obj) => (obj === 'match' ? 1 : 0)),
      filters.cameras,
      filters.types,
      filters.confidence,
      filters.width,
      filters.height,
      filters.detectors
    )
    .all()
    .map((obj) => obj.id);

  const [total] = db
    .prepare(
      `SELECT COUNT(*) count FROM match
      WHERE id IN (${database.params(filteredIds)})
      AND id > ?
      ORDER BY createdAt DESC`
    )
    .bind(filteredIds, sinceId || 0)
    .all();

  const matches = db
    .prepare(
      `SELECT * FROM match
        LEFT JOIN (SELECT filename as isTrained FROM train GROUP BY filename) train ON train.isTrained = match.filename
        WHERE id IN (${database.params(filteredIds)})
        AND id > ?
        ORDER BY createdAt DESC
        LIMIT ?,?`
    )
    .bind(filteredIds, sinceId || 0, limit * (page - 1), limit)
    .all();

  res.send({ total: total.count, limit, matches: await format(matches) });
};

module.exports.delete = async (req, res) => {
  const { ids } = req.body;
  if (ids.length) {
    const db = database.connect();
    const files = db
      .prepare(`SELECT filename FROM match WHERE id IN (${database.params(ids)})`)
      .bind(ids)
      .all();

    db.prepare(`DELETE FROM match WHERE id IN (${database.params(ids)})`).run(ids);

    files.forEach(({ filename }) => {
      filesystem.delete(`${STORAGE.MEDIA.PATH}/matches/${filename}`);
    });
  }

  res.send({ success: true });
};

module.exports.reprocess = async (req, res) => {
  const { matchId } = req.params;
  if (!DETECTORS.length) return res.status(BAD_REQUEST).error('no detectors configured');

  const db = database.connect();
  let [match] = db.prepare('SELECT * FROM match WHERE id = ?').bind(matchId).all();

  if (!match) return res.status(BAD_REQUEST).error('No match found');

  const results = await process.start({
    camera: tryParseJSON(match.event) ? tryParseJSON(match.event).camera : null,
    filename: match.filename,
    tmp: `${STORAGE.MEDIA.PATH}/matches/${match.filename}`,
  });
  database.update.match({
    id: match.id,
    event: JSON.parse(match.event),
    response: results,
  });
  match = db
    .prepare(
      `SELECT * FROM match
      LEFT JOIN (SELECT filename as isTrained FROM train GROUP BY filename) train ON train.isTrained = match.filename
      WHERE id = ?`
    )
    .bind(matchId)
    .all();
  [match] = await format(match);

  res.send(match);
};

module.exports.filters = async (req, res) => {
  const db = database.connect();

  const [total] = db.prepare('SELECT COUNT(*) count FROM match').all();

  const detectors = db
    .prepare(
      `SELECT json_extract(value, '$.detector') name
        FROM match, json_each(match.response)
        GROUP BY name
        ORDER BY name ASC`
    )
    .all()
    .map((obj) => obj.name);

  const names = db
    .prepare(
      `SELECT json_extract(value, '$.name') name FROM (
          SELECT json_extract(value, '$.results') results
          FROM match, json_each(match.response)
          ) t, json_each(t.results)
        GROUP BY name
        ORDER BY name ASC`
    )
    .all()
    .map((obj) => obj.name);

  const matches = db
    .prepare(
      `SELECT IIF(json_extract(value, '$.match') == 1, 'match', 'miss') name FROM (
          SELECT json_extract(value, '$.results') results
          FROM match, json_each(match.response)
          ) t, json_each(t.results)
        GROUP BY name
        ORDER BY name ASC`
    )
    .all()
    .map((obj) => obj.name);

  const cameras = db
    .prepare(
      `SELECT json_extract(event, '$.camera') name
      FROM match
      GROUP BY name
      ORDER BY name ASC`
    )
    .all()
    .map((obj) => obj.name);

  const types = db
    .prepare(
      `SELECT json_extract(event, '$.type') name
      FROM match
      GROUP BY name
      ORDER BY name ASC`
    )
    .all()
    .map((obj) => obj.name);

  res.send({ total: total.count, detectors, names, matches, cameras, types });
};

module.exports.review = async (req, res) => {
  const { matchId } = req.params;
  const { confirmedName, verdict, trainSnapshot } = req.body;
  const db = database.connect();
  const match = db.prepare('SELECT * FROM match WHERE id = ?').get(matchId);
  if (!match) return res.status(BAD_REQUEST).error('No match found');
  const response = tryParseJSON(match.response) || [];
  const originalName = response.flatMap((detector) => detector.results || []).find((result) => result.match)?.name || response.flatMap((detector) => detector.results || []).find((result) => result.name)?.name || 'unknown';
  const selectedName = confirmedName && confirmedName.trim() ? confirmedName.trim() : null;
  if (trainSnapshot) {
    if (verdict !== 'correct' || !selectedName || selectedName.toLowerCase() === 'unknown') {
      return res.status(BAD_REQUEST).error('Training requires a confirmed known identity');
    }
    if (selectedName === '.' || selectedName === '..' || !/^[\p{L}\p{N} _.-]+$/u.test(selectedName)) {
      return res.status(BAD_REQUEST).error('Identity contains unsupported characters');
    }
  }
  database.update.review({ matchId: Number(matchId), originalName, confirmedName: selectedName, verdict, trainSnapshot: !!trainSnapshot });
  let trainingResult = null;
  if (trainSnapshot) {
    const source = path.join(STORAGE.MEDIA.PATH, 'matches', match.filename);
    const destinationFolder = path.join(STORAGE.MEDIA.PATH, 'train', selectedName);
    const destination = path.join(destinationFolder, match.filename);
    fs.mkdirSync(destinationFolder, { recursive: true });
    fs.copyFileSync(source, destination);
    trainingResult = await training.add(selectedName, { files: [{ name: selectedName, filename: match.filename }] });
  }
  res.send({ success: true, trainingRequested: !!trainSnapshot, review: db.prepare('SELECT * FROM match_review WHERE matchId = ?').get(matchId), trainingResult });
};
