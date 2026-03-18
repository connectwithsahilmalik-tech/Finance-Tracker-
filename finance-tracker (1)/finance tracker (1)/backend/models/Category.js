const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Category = sequelize.define('Category', {
  id: {
    type: DataTypes.BIGINT,
    autoIncrement: true,
    primaryKey: true
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  type: {
    type: DataTypes.ENUM('INCOME', 'EXPENSE'),
    allowNull: false
  },
  icon: {
    type: DataTypes.STRING(50)
  },
  color: {
    type: DataTypes.STRING(7)
  }
}, {
  tableName: 'categories',
  timestamps: false
});

module.exports = Category;
