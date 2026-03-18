const { Category } = require('../models');

// GET /api/categories?type=
exports.getAll = async (req, res) => {
  try {
    const where = {};
    if (req.query.type) where.type = req.query.type;
    const categories = await Category.findAll({ where, order: [['type', 'ASC'], ['name', 'ASC']] });
    res.json(categories);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
};
