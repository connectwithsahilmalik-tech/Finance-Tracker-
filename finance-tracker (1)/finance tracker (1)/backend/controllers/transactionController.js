const { Op, fn, col, literal } = require('sequelize');
const { Transaction, Category } = require('../models');
const { Parser } = require('json2csv');

// GET /api/transactions
exports.getAll = async (req, res) => {
  try {
    const { year, month, search } = req.query;
    const where = { userId: req.user.id };

    if (search) {
      const cats = await Category.findAll({
        where: { name: { [Op.like]: `%${search}%` } },
        attributes: ['id']
      });
      const catIds = cats.map(c => c.id);
      where[Op.or] = [
        { description: { [Op.like]: `%${search}%` } },
        { categoryId:  { [Op.in]: catIds } }
      ];
    }

    if (year && month) {
      where[Op.and] = [
        fn('YEAR',  col('transaction_date')),
        literal(`YEAR(transaction_date) = ${parseInt(year)}`),
        literal(`MONTH(transaction_date) = ${parseInt(month)}`)
      ];
      // cleaner approach:
      delete where[Op.and];
      where[Op.and] = [
        literal(`YEAR(transaction_date) = ${parseInt(year)}`),
        literal(`MONTH(transaction_date) = ${parseInt(month)}`)
      ];
    }

    const transactions = await Transaction.findAll({
      where,
      include: [{ model: Category, attributes: ['name', 'icon', 'color'] }],
      order: [['transaction_date', 'DESC'], ['created_at', 'DESC']]
    });

    res.json(transactions.map(formatTx));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch transactions' });
  }
};

// POST /api/transactions
exports.create = async (req, res) => {
  try {
    const { amount, type, categoryId, description, transactionDate } = req.body;
    if (!amount || !type || !categoryId || !transactionDate)
      return res.status(400).json({ error: 'amount, type, categoryId, transactionDate are required' });
    if (!['INCOME','EXPENSE'].includes(type))
      return res.status(400).json({ error: 'type must be INCOME or EXPENSE' });
    if (parseFloat(amount) <= 0)
      return res.status(400).json({ error: 'amount must be positive' });

    const tx = await Transaction.create({
      userId: req.user.id, amount, type, categoryId, description, transactionDate
    });
    const full = await Transaction.findByPk(tx.id, {
      include: [{ model: Category, attributes: ['name', 'icon', 'color'] }]
    });
    res.status(201).json(formatTx(full));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create transaction' });
  }
};

// PUT /api/transactions/:id
exports.update = async (req, res) => {
  try {
    const tx = await Transaction.findOne({ where: { id: req.params.id, userId: req.user.id } });
    if (!tx) return res.status(404).json({ error: 'Transaction not found' });

    const { amount, type, categoryId, description, transactionDate } = req.body;
    await tx.update({ amount, type, categoryId, description, transactionDate });
    const full = await Transaction.findByPk(tx.id, {
      include: [{ model: Category, attributes: ['name', 'icon', 'color'] }]
    });
    res.json(formatTx(full));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update transaction' });
  }
};

// DELETE /api/transactions/:id
exports.remove = async (req, res) => {
  try {
    const tx = await Transaction.findOne({ where: { id: req.params.id, userId: req.user.id } });
    if (!tx) return res.status(404).json({ error: 'Transaction not found' });
    await tx.destroy();
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete transaction' });
  }
};

// GET /api/transactions/summary
exports.getSummary = async (req, res) => {
  try {
    const userId = req.user.id;
    const now    = new Date();
    const year   = now.getFullYear();
    const month  = now.getMonth() + 1;

    const [totalIncome, totalExpense, monthIncome, monthExpense] = await Promise.all([
      sumByType(userId, 'INCOME'),
      sumByType(userId, 'EXPENSE'),
      sumByTypeAndMonth(userId, 'INCOME',  year, month),
      sumByTypeAndMonth(userId, 'EXPENSE', year, month)
    ]);

    res.json({
      totalIncome,
      totalExpense,
      totalBalance:    totalIncome  - totalExpense,
      monthlyIncome:   monthIncome,
      monthlyExpense:  monthExpense,
      monthlyBalance:  monthIncome  - monthExpense
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch summary' });
  }
};

// GET /api/transactions/breakdown?year=&month=&type=
exports.getBreakdown = async (req, res) => {
  try {
    const { year, month, type = 'EXPENSE' } = req.query;
    const rows = await Transaction.findAll({
      attributes: [
        [col('Category.name'), 'categoryName'],
        [fn('SUM', col('Transaction.amount')), 'total']
      ],
      include: [{ model: Category, attributes: [] }],
      where: {
        userId: req.user.id,
        type,
        [Op.and]: [
          literal(`YEAR(Transaction.transaction_date) = ${parseInt(year)}`),
          literal(`MONTH(Transaction.transaction_date) = ${parseInt(month)}`)
        ]
      },
      group: ['Category.name'],
      raw: true
    });
    res.json(rows.map(r => [r.categoryName, r.total]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch breakdown' });
  }
};

// GET /api/transactions/trends?year=&type=
exports.getTrends = async (req, res) => {
  try {
    const { year, type = 'EXPENSE' } = req.query;
    const rows = await Transaction.findAll({
      attributes: [
        [fn('MONTH', col('transaction_date')), 'month'],
        [fn('SUM',   col('amount')),           'total']
      ],
      where: {
        userId: req.user.id,
        type,
        [Op.and]: [literal(`YEAR(transaction_date) = ${parseInt(year)}`)]
      },
      group: [fn('MONTH', col('transaction_date'))],
      order: [[fn('MONTH', col('transaction_date')), 'ASC']],
      raw: true
    });
    res.json(rows.map(r => [r.month, r.total]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch trends' });
  }
};

// GET /api/transactions/export
exports.exportCsv = async (req, res) => {
  try {
    const txs = await Transaction.findAll({
      where: { userId: req.user.id },
      include: [{ model: Category, attributes: ['name'] }],
      order: [['transaction_date', 'DESC']]
    });

    const data = txs.map(t => ({
      Date:        t.transactionDate,
      Type:        t.type,
      Category:    t.Category?.name || '',
      Amount:      parseFloat(t.amount),
      Description: t.description || ''
    }));

    const parser = new Parser({ fields: ['Date','Type','Category','Amount','Description'] });
    const csv    = parser.parse(data);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="transactions.csv"');
    res.send(csv);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Export failed' });
  }
};

// ── Helpers ──────────────────────────────────────────────────
function formatTx(t) {
  return {
    id:              t.id,
    amount:          parseFloat(t.amount),
    type:            t.type,
    categoryName:    t.Category?.name  || '',
    categoryIcon:    t.Category?.icon  || '',
    categoryColor:   t.Category?.color || '',
    description:     t.description,
    transactionDate: t.transactionDate
  };
}

async function sumByType(userId, type) {
  const result = await Transaction.findOne({
    attributes: [[fn('SUM', col('amount')), 'total']],
    where: { userId, type },
    raw: true
  });
  return parseFloat(result?.total || 0);
}

async function sumByTypeAndMonth(userId, type, year, month) {
  const result = await Transaction.findOne({
    attributes: [[fn('SUM', col('amount')), 'total']],
    where: {
      userId, type,
      [Op.and]: [
        literal(`YEAR(transaction_date) = ${year}`),
        literal(`MONTH(transaction_date) = ${month}`)
      ]
    },
    raw: true
  });
  return parseFloat(result?.total || 0);
}
