const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/transactionController');
const authMw  = require('../middleware/auth');

router.use(authMw);

router.get('/summary',   ctrl.getSummary);
router.get('/breakdown', ctrl.getBreakdown);
router.get('/trends',    ctrl.getTrends);
router.get('/export',    ctrl.exportCsv);
router.get('/',          ctrl.getAll);
router.post('/',         ctrl.create);
router.put('/:id',       ctrl.update);
router.delete('/:id',    ctrl.remove);

module.exports = router;
