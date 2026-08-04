const { DataTypes } = require("sequelize");
const db = require("../config/db"); // your sequelize instance
const Farmer = require("./Farmer"); // make sure Farmer model exists

const Vegetable = db.define("Vegetable", {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  category: {
    type: DataTypes.STRING,
  },
  price: {
    type: DataTypes.NUMERIC,
  },
  quantity: {
    type: DataTypes.NUMERIC,
  },
  harvest_date: {
    type: DataTypes.DATE,
  },
  district: {
    type: DataTypes.STRING,
  },
  farmer_id: {
    type: DataTypes.INTEGER,
    references: {
      model: Farmer,
      key: "id",
    },
  },
});

Vegetable.belongsTo(Farmer, { foreignKey: "farmer_id" });

module.exports = Vegetable;