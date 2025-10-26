const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: parseInt(process.env.DB_PORT || '5432'), 
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

const initializeDatabase = async () => {
  const createTableQuery = `
    CREATE TABLE IF NOT EXISTS onts (
      id SERIAL PRIMARY KEY,
      vendor VARCHAR(20) NOT NULL,
      slot INT NOT NULL,
      port INT NOT NULL,
      ont_id INT NOT NULL,
      sn VARCHAR(50) NOT NULL,
      state VARCHAR(20),
      last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(vendor, sn) -- Garante que não haja SNs duplicados por vendor
    );
  `;
  try {
    const client = await pool.connect();
    await client.query(createTableQuery);
    client.release();
    console.log("Banco de dados inicializado. Tabela 'onts' pronta.");
  } catch (err) {
    console.error("Erro ao inicializar o banco de dados:", err.stack);
    // Tenta novamente após um tempo, pois o DB pode estar iniciando
    setTimeout(initializeDatabase, 5000);
  }
};

module.exports = {
  pool,
  initializeDatabase
};