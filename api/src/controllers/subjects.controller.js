const compreface = require('../util/detectors/compreface');

module.exports.get = async (req, res) => {
  try {
    const subjects = await compreface.subjects();
    res.send({ subjects });
  } catch (error) {
    res.status(502).send({ error: 'Unable to retrieve CompreFace subjects', message: error.message, subjects: [] });
  }
};
