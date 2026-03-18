const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/budgetController');
const authMw  = require('../middleware/auth');

router.use(authMw);

router.get('/',    ctrl.getByMonth);
router.post('/',   ctrl.createOrUpdate);
router.delete('/:id', ctrl.remove);

module.exports = router;
