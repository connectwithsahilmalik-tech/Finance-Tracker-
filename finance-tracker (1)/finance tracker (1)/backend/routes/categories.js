const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/categoryController');
const authMw  = require('../middleware/auth');

router.use(authMw);
router.get('/', ctrl.getAll);

module.exports = router;
