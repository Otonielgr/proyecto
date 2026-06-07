const { Pool } = require('pg')
require('dotenv').config()

const defaultConnectionString = 'postgresql://postgres:postgres@localhost:5432/viveros'
const rawConnectionString = process.env.DATABASE_URL || defaultConnectionString
const isPlaceholder = /USUARIO|PASSWORD|HOST|PUERTO|DATABASE/i.test(rawConnectionString)
const connectionString = isPlaceholder ? defaultConnectionString : rawConnectionString

const pool = new Pool({
  connectionString,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
})

pool.query('SELECT NOW()')
  .then(() => {
    console.log('✅ PostgreSQL conectado')
  })
  .catch((err) => {
    console.warn('⚠️ PostgreSQL no disponible:', err.message)
  })

module.exports = pool
