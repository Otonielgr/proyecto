const pool = require('../config/db')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcryptjs')

const JWT_SECRET = process.env.JWT_SECRET || 'viveros_secret'

const sanitizeText = (value) => (typeof value === 'string' ? value.trim() : '')

exports.login = async (req, res) => {
  try {
    const usuario = sanitizeText(req.body.usuario)
    const contrasena = sanitizeText(req.body.contrasena)

    if (!usuario || !contrasena) {
      return res.status(400).json({ ok: false, message: 'Usuario y contraseña son requeridos' })
    }

    const { rows } = await pool.query('SELECT * FROM usuarios WHERE usuario = $1 LIMIT 1', [usuario])
    if (!rows.length) {
      return res.status(401).json({ ok: false, message: 'Credenciales inválidas' })
    }

    const user = rows[0]
    const isHashed = user.contrasena.startsWith('$2')
    const passwordMatch = isHashed
      ? await bcrypt.compare(contrasena, user.contrasena)
      : contrasena === user.contrasena
    if (!passwordMatch) {
      return res.status(401).json({ ok: false, message: 'Credenciales inválidas' })
    }
    
    

    const payload = { id_usuario: user.id_usuario, nombre: user.nombre, usuario: user.usuario, rol: user.rol }
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' })

    return res.json({ ok: true, token, user: payload })
  } catch (error) {
    console.error('login error:', error)
    return res.status(500).json({ ok: false, message: 'Error al iniciar sesión' })
  }
}

exports.register = async (req, res) => {
  try {
    const nombre = sanitizeText(req.body.nombre)
    const usuario = sanitizeText(req.body.usuario)
    const contrasena = sanitizeText(req.body.contrasena)
    const rol = sanitizeText(req.body.rol) || 'empleado'

    if (!nombre || !usuario || !contrasena) {
      return res.status(400).json({ ok: false, message: 'Nombre, usuario y contraseña son requeridos' })
    }

    const existing = await pool.query('SELECT id_usuario FROM usuarios WHERE usuario = $1', [usuario])
    if (existing.rows.length) {
      return res.status(409).json({ ok: false, message: 'El usuario ya existe' })
    }

    const hashedPassword = contrasena
    const { rows } = await pool.query(
      'INSERT INTO usuarios (nombre, usuario, contrasena, rol, estado) VALUES ($1, $2, $3, $4, $5) RETURNING id_usuario, nombre, usuario, rol, estado',
      [nombre, usuario, hashedPassword, rol, 1]
    )

    return res.status(201).json({ ok: true, message: 'Usuario creado correctamente', user: rows[0] })
  } catch (error) {
    console.error('register error:', error)
    return res.status(500).json({ ok: false, message: 'Error al registrar usuario' })
  }
}

exports.profile = async (req, res) => {
  try {
    const userId = req.user?.id_usuario
    if (!userId) {
      return res.status(401).json({ ok: false, message: 'No autorizado' })
    }

    const { rows } = await pool.query('SELECT id_usuario, nombre, usuario, rol, estado, fecha_creacion FROM usuarios WHERE id_usuario = $1', [userId])
    if (!rows.length) {
      return res.status(404).json({ ok: false, message: 'Usuario no encontrado' })
    }

    return res.json({ ok: true, user: rows[0] })
  } catch (error) {
    console.error('profile error:', error)
    return res.status(500).json({ ok: false, message: 'Error al obtener perfil' })
  }
}

