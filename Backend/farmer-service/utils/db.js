// utils/db.js
const { Pool } = require('pg');

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT || 5432,
});

const connectDB = async () => {
  try {
    await pool.query('SELECT 1'); // test connection
    console.log('🟢 PostgreSQL DB connected');
  } catch (err) {
    console.error('🔥 DB connection error:', err);
    throw err;
  }
};

module.exports = connectDB;
module.exports.pool = pool; // for queries in other files