const { Pool } = require('pg')
require('dotenv').config()

const defaultConnectionString = 'postgresql://postgres:postgres@localhost:5432/viveros'
const rawConnectionString = process.env.DATABASE_URL || defaultConnectionString
const isPlaceholder = /USUARIO|PASSWORD|HOST|PUERTO|DATABASE/i.test(rawConnectionString)
const connectionString = isPlaceholder ? defaultConnectionString : rawConnectionString

// Detectamos si la URL es de Render para forzar el SSL de forma inteligente
const isRender = connectionString.includes('render.com')

const pool = new Pool({
  connectionString,
  ssl: isRender || process.env.NODE_ENV === 'production' 
    ? { rejectUnauthorized: false } 
    : false
})

// Validación simple de conexión (Solo avisa si está conectado o no)
pool.query('SELECT 1')
  .then(() => {
    console.log('🚀 Base de datos conectada con éxito.');
  })
  .catch((err) => {
    console.error('❌ Error al conectar la base de datos:', err.message);
  });

// Exportamos el objeto pool para los controladores
module.exports = pool;