const express = require('express');
const cors = require('cors');
const { pool, initializeDatabase } = require('./db');
const { parseAllFiles } = require('./parser');

const app = express();
const PORT = 3000;

app.use(cors()); 
app.use(express.json());

app.get('/', (req, res) => {
  res.send('Servidor OLT Backend está no ar!');
});


// rota 1: ler arquivos, fazer o parse e salvar no banco
app.post('/sync', async (req, res) => {
  console.log("Iniciando sincronização dos arquivos estáticos...");
  try {
    const onts = parseAllFiles();
    if (!onts || onts.length === 0) {
      return res.status(500).json({ error: 'Nenhum dado encontrado nos arquivos.' });
    }

    const client = await pool.connect();
    
    await client.query('BEGIN');
    
    let upsertCount = 0;
    for (const ont of onts) {
      if (!ont.sn) continue; 

      const query = `
        INSERT INTO onts (vendor, slot, port, ont_id, sn, state, last_seen)
        VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
        ON CONFLICT (vendor, sn) 
        DO UPDATE SET
          slot = EXCLUDED.slot,
          port = EXCLUDED.port,
          ont_id = EXCLUDED.ont_id,
          state = EXCLUDED.state,
          last_seen = CURRENT_TIMESTAMP;
      `;
      const values = [ont.vendor, ont.slot, ont.port, ont.ont_id, ont.sn, ont.state];
      await client.query(query, values);
      upsertCount++;
    }

    await client.query('COMMIT');
    client.release();

    console.log(`Sincronização concluída. ${upsertCount} registros processados.`);
    res.status(200).json({ 
        message: 'Sincronização concluída com sucesso!', 
        count: upsertCount 
    });

  } catch (error) {
    await client.query('ROLLBACK');
    client.release();
    console.error('Erro na rota /sync:', error);
    res.status(500).json({ error: 'Falha ao sincronizar dados.' });
  }
});

// rota 2: get no banco
app.get('/onts', async (req, res) => {
  try {
    const client = await pool.connect();
    const result = await client.query('SELECT * FROM onts ORDER BY vendor, slot, port, ont_id');
    client.release();
    res.status(200).json(result.rows);
  } catch (error) {
    console.error('Erro na rota /onts:', error);
    res.status(500).json({ error: 'Falha ao buscar dados do banco.' });
  }
});


app.listen(PORT, () => {
  console.log(`Servidor backend rodando na porta ${PORT}`);
  initializeDatabase();
});