const sequelize  = require('../config/database');
const User        = require('./User');
const Category    = require('./Category');
const Transaction = require('./Transaction');
const Budget      = require('./Budget');

// ── Associations ────────────────────────────────────────────
User.hasMany(Transaction, { foreignKey: 'user_id', onDelete: 'CASCADE' });
Transaction.belongsTo(User, { foreignKey: 'user_id' });

Category.hasMany(Transaction, { foreignKey: 'category_id' });
Transaction.belongsTo(Category, { foreignKey: 'category_id' });

User.hasMany(Budget, { foreignKey: 'user_id', onDelete: 'CASCADE' });
Budget.belongsTo(User, { foreignKey: 'user_id' });

Category.hasMany(Budget, { foreignKey: 'category_id' });
Budget.belongsTo(Category, { foreignKey: 'category_id' });

// ── Seed default categories ──────────────────────────────────
async function seedCategories() {
  const count = await Category.count();
  if (count > 0) return;

  await Category.bulkCreate([
    { name: 'Salary',        type: 'INCOME',  icon: '💼', color: '#4CAF50' },
    { name: 'Freelance',     type: 'INCOME',  icon: '💻', color: '#8BC34A' },
    { name: 'Investment',    type: 'INCOME',  icon: '📈', color: '#00BCD4' },
    { name: 'Other Income',  type: 'INCOME',  icon: '💰', color: '#9C27B0' },
    { name: 'Food',          type: 'EXPENSE', icon: '🍔', color: '#FF5722' },
    { name: 'Transport',     type: 'EXPENSE', icon: '🚗', color: '#FF9800' },
    { name: 'Shopping',      type: 'EXPENSE', icon: '🛍️', color: '#E91E63' },
    { name: 'Utilities',     type: 'EXPENSE', icon: '💡', color: '#607D8B' },
    { name: 'Healthcare',    type: 'EXPENSE', icon: '🏥', color: '#F44336' },
    { name: 'Entertainment', type: 'EXPENSE', icon: '🎬', color: '#673AB7' },
    { name: 'Education',     type: 'EXPENSE', icon: '📚', color: '#3F51B5' },
    { name: 'Rent',          type: 'EXPENSE', icon: '🏠', color: '#795548' },
    { name: 'Other Expense', type: 'EXPENSE', icon: '📦', color: '#9E9E9E' }
  ]);
  console.log('✅ Default categories seeded');
}

module.exports = { sequelize, User, Category, Transaction, Budget, seedCategories };
