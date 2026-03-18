const { Op, fn, col, literal } = require('sequelize');
const { Budget, Category, Transaction } = require('../models');

// GET /api/budgets?month=&year=
exports.getByMonth = async (req, res) => {
  try {
    const { month, year } = req.query;
    const budgets = await Budget.findAll({
      where: { userId: req.user.id, month: parseInt(month), year: parseInt(year) },
      include: [{ model: Category, attributes: ['name', 'icon', 'color'] }]
    });

    const result = await Promise.all(budgets.map(async (b) => {
      const spent = await getSpentForCategory(req.user.id, b.categoryId, parseInt(month), parseInt(year));
      const pct   = parseFloat(b.amount) > 0 ? (spent / parseFloat(b.amount)) * 100 : 0;
      return {
        id:            b.id,
        categoryName:  b.Category?.name  || '',
        categoryIcon:  b.Category?.icon  || '',
        categoryColor: b.Category?.color || '',
        budgetAmount:  parseFloat(b.amount),
        spentAmount:   spent,
        remaining:     parseFloat(b.amount) - spent,
        percentUsed:   Math.min(pct, 100),
        month:         b.month,
        year:          b.year
      };
    }));

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch budgets' });
  }
};

// POST /api/budgets
exports.createOrUpdate = async (req, res) => {
  try {
    const { categoryId, amount, month, year } = req.body;
    if (!categoryId || !amount || !month || !year)
      return res.status(400).json({ error: 'categoryId, amount, month, year are required' });

    const [budget] = await Budget.upsert({
      userId: req.user.id,
      categoryId: parseInt(categoryId),
      amount: parseFloat(amount),
      month:  parseInt(month),
      year:   parseInt(year)
    });

    const full = await Budget.findByPk(budget?.id || budget, {
      include: [{ model: Category, attributes: ['name', 'icon', 'color'] }]
    });

    const spent = await getSpentForCategory(req.user.id, parseInt(categoryId), parseInt(month), parseInt(year));
    const pct   = parseFloat(amount) > 0 ? (spent / parseFloat(amount)) * 100 : 0;

    res.json({
      id:            full.id,
      categoryName:  full.Category?.name  || '',
      categoryIcon:  full.Category?.icon  || '',
      categoryColor: full.Category?.color || '',
      budgetAmount:  parseFloat(full.amount),
      spentAmount:   spent,
      remaining:     parseFloat(full.amount) - spent,
      percentUsed:   Math.min(pct, 100),
      month:         full.month,
      year:          full.year
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save budget' });
  }
};

// DELETE /api/budgets/:id
exports.remove = async (req, res) => {
  try {
    const budget = await Budget.findOne({ where: { id: req.params.id, userId: req.user.id } });
    if (!budget) return res.status(404).json({ error: 'Budget not found' });
    await budget.destroy();
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete budget' });
  }
};

// ── Helper ───────────────────────────────────────────────────
async function getSpentForCategory(userId, categoryId, month, year) {
  const result = await Transaction.findOne({
    attributes: [[fn('SUM', col('amount')), 'total']],
    where: {
      userId, categoryId, type: 'EXPENSE',
      [Op.and]: [
        literal(`YEAR(transaction_date) = ${year}`),
        literal(`MONTH(transaction_date) = ${month}`)
      ]
    },
    raw: true
  });
  return parseFloat(result?.total || 0);
}
