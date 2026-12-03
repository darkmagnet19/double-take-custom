const express = require('express');
const { jwt } = require('../middlewares');
const controller = require('../controllers/subjects.controller');
const router = express.Router();
router.get('/', jwt, controller.get);
module.exports = router;
