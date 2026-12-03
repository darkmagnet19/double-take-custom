const express = require('express');
const { jwt, validate, Joi } = require('../middlewares');
const controller = require('../controllers/match.controller');

const router = express.Router();

router
  .get(
    '/',
    jwt,
    validate({ query: { page: Joi.number().integer().default(1).min(1) } }),
    controller.get
  )
  .delete(
    '/',
    jwt,
    validate({ body: { ids: Joi.array().items(Joi.number().integer()).required() } }),
    controller.delete
  );
router.patch('/reprocess/:matchId', jwt, controller.reprocess);
router.patch('/:matchId/review', jwt, validate({ body: { confirmedName: Joi.string().allow('', null), verdict: Joi.string().valid('correct', 'incorrect', 'unknown').required(), trainSnapshot: Joi.boolean().default(false) } }), controller.review);
router.get('/filters', jwt, controller.filters);

module.exports = router;
