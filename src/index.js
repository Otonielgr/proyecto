require('dotenv').config()

const express = require('express')
const cors = require('cors')

const app = express()

const authRoutes = require('./routes/auth')
const usersRoutes = require('./routes/users')
const categoriesRoutes = require('./routes/categories')
const productsRoutes = require('./routes/products')
const entriesRoutes = require('./routes/entries')
const salesRoutes = require('./routes/sales')
const reportsRoutes = require('./routes/reports')

app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.get('/', (_req, res) => {
  res.json({ ok: true, message: 'API Viveros funcionando' })
})

app.use('/api/auth', authRoutes)
app.use('/api/users', usersRoutes)
app.use('/api/categories', categoriesRoutes)
app.use('/api/products', productsRoutes)
app.use('/api/entries', entriesRoutes)
app.use('/api/sales', salesRoutes)
app.use('/api/reports', reportsRoutes)

app.use((err, _req, res, _next) => {
  console.error('❌ Error no controlado:', err)
  res.status(err.status || 500).json({ ok: false, message: err.message || 'Error interno del servidor' })
})

const PORT = process.env.PORT || 4000

app.listen(PORT, () => {
  console.log(`✅ Servidor corriendo en puerto ${PORT}`)
})