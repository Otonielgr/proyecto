const pool = require('../config/db')

exports.list = async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT e.id AS id_entrada, e.fecha, e.observaciones,
             de.cantidad, de.precio_unitario AS precio_costo,
             p.nombre AS producto
      FROM entradas e
      JOIN detalle_entrada de ON de.id_entrada = e.id
      JOIN productos p ON p.id = de.id_producto
      ORDER BY e.fecha DESC
      LIMIT 100
    `)
    return res.json({ ok: true, entries: rows })
  } catch (error) {
    console.error('list entries error:', error)
    return res.status(500).json({ ok: false, message: 'Error al obtener entradas' })
  }
}

exports.getById = async (req, res) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, message: 'ID de entrada inválido' })

    const { rows } = await pool.query('SELECT * FROM entradas WHERE id = $1', [id])
    if (!rows.length) return res.status(404).json({ ok: false, message: 'Entrada no encontrada' })

    const { rows: details } = await pool.query('SELECT de.*, p.nombre FROM detalle_entrada de JOIN productos p ON p.id = de.id_producto WHERE de.id_entrada = $1 ORDER BY de.id', [id])
    return res.json({ ok: true, entry: rows[0], details })
  } catch (error) {
    console.error('getById entries error:', error)
    return res.status(500).json({ ok: false, message: 'Error al obtener entrada' })
  }
}

exports.createEntry = async (req, res) => {
  try {
    const id_proveedor = req.body.id_proveedor ?? req.body.proveedor_id ?? null
    const items = Array.isArray(req.body.items) ? req.body.items : []

    if (!items.length) return res.status(400).json({ ok: false, message: 'Debe enviar al menos un item' })

    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      const { rows: entryRows } = await client.query('INSERT INTO entradas (id_proveedor, observaciones) VALUES ($1, $2) RETURNING id', [id_proveedor, req.body.observaciones || null])
      const entryId = entryRows[0].id

      for (const item of items) {
        const id_producto = Number(item.id_producto)
        const cantidad = Number(item.cantidad)
        const precio_unitario = Number(item.precio_unitario ?? 0)

        if (!Number.isInteger(id_producto) || id_producto <= 0) throw new Error('ID de producto inválido')
        if (!Number.isInteger(cantidad) || cantidad <= 0) throw new Error('Cantidad inválida')

        const productCheck = await client.query('SELECT id, stock FROM productos WHERE id = $1', [id_producto])
        if (!productCheck.rows.length) throw new Error('Producto no encontrado')

        await client.query('INSERT INTO detalle_entrada (id_entrada, id_producto, cantidad, precio_unitario) VALUES ($1, $2, $3, $4)', [entryId, id_producto, cantidad, precio_unitario])
        await client.query('UPDATE productos SET stock = COALESCE(stock, 0) + $1 WHERE id = $2', [cantidad, id_producto])
      }

      await client.query('COMMIT')
      return res.status(201).json({ ok: true, message: 'Entrada registrada correctamente', entryId })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  } catch (error) {
    console.error('createEntry error:', error)
    return res.status(500).json({ ok: false, message: error.message || 'Error al registrar entrada' })
  }
}

exports.updateEntry = async (req, res) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, message: 'ID de entrada inválido' })

    const observaciones = req.body.observaciones !== undefined ? String(req.body.observaciones).trim() : undefined
    if (observaciones !== undefined && !observaciones) return res.status(400).json({ ok: false, message: 'Observaciones inválidas' })

    const { rows } = await pool.query('UPDATE entradas SET observaciones = COALESCE($1, observaciones) WHERE id = $2 RETURNING *', [observaciones ?? null, id])
    if (!rows.length) return res.status(404).json({ ok: false, message: 'Entrada no encontrada' })

    return res.json({ ok: true, message: 'Entrada actualizada correctamente', entry: rows[0] })
  } catch (error) {
    console.error('updateEntry error:', error)
    return res.status(500).json({ ok: false, message: 'Error al actualizar entrada' })
  }
}

exports.deleteEntry = async (req, res) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, message: 'ID de entrada inválido' })

    const { rowCount } = await pool.query('DELETE FROM entradas WHERE id = $1', [id])
    if (!rowCount) return res.status(404).json({ ok: false, message: 'Entrada no encontrada' })

    return res.json({ ok: true, message: 'Entrada eliminada correctamente' })
  } catch (error) {
    console.error('deleteEntry error:', error)
    return res.status(500).json({ ok: false, message: 'Error al eliminar entrada' })
  }
}
