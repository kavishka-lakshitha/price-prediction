const { Pool } = require('pg');
const fs = require('fs');

const pool = new Pool({
  user: "postgres",
  host: "localhost",
  database: "freshlanka",
  password: "freshlanka",
  port: 5432,
});

async function updateDatabase() {
  try {
    console.log('🔄 Updating database schema...');

    const schema = fs.readFileSync('update_schema.sql', 'utf8');

    await pool.query(schema);

    console.log('✅ Database schema updated successfully!');
    console.log('📊 Added missing columns to farmers and buyers tables');

  } catch (err) {
    console.error('❌ Error updating database:', err.message);
  } finally {
    await pool.end();
  }
}

updateDatabase();