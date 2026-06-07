const pool = require('../config/db')

exports.listSales = async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT v.id, v.cliente, v.fecha, v.total, v.id_usuario,
             COALESCE(json_agg(json_build_object('id_producto', dv.id_producto, 'cantidad', dv.cantidad, 'precio_unitario', dv.precio_unitario, 'nombre', p.nombre)) FILTER (WHERE dv.id IS NOT NULL), '[]') AS items
      FROM ventas v
      LEFT JOIN detalle_venta dv ON dv.id_venta = v.id
      LEFT JOIN productos p ON p.id = dv.id_producto
      GROUP BY v.id
      ORDER BY v.fecha DESC
      LIMIT 100
    `)
    return res.json({ ok: true, sales: rows })
  } catch (error) {
    console.error('listSales error:', error)
    return res.status(500).json({ ok: false, message: 'Error al obtener ventas' })
  }
}

exports.createSale = async (req, res) => {
  try {
    const cliente = String(req.body.cliente || 'Cliente general').trim()
    const items = Array.isArray(req.body.items) ? req.body.items : (req.body.id_producto ? [{ id_producto: req.body.id_producto, cantidad: req.body.cantidad || 1, precio_unitario: req.body.precio_unitario || 0 }] : [])

    if (!items.length) return res.status(400).json({ ok: false, message: 'Debe enviar al menos un producto' })

    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      let total = 0
      for (const item of items) {
        const id_producto = Number(item.id_producto)
        const cantidad = Number(item.cantidad)
        const precio_unitario = Number(item.precio_unitario ?? 0)

        if (!Number.isInteger(id_producto) || id_producto <= 0) throw new Error('ID de producto inválido')
        if (!Number.isInteger(cantidad) || cantidad <= 0) throw new Error('Cantidad inválida')

        const productResult = await client.query('SELECT id, stock, precio FROM productos WHERE id = $1', [id_producto])
        if (!productResult.rows.length) throw new Error('Producto no encontrado')

        const product = productResult.rows[0]
        const availableStock = Number(product.stock || 0)
        if (availableStock < cantidad) throw new Error('Stock insuficiente para el producto ' + product.id)

        total += cantidad * (precio_unitario || Number(product.precio || 0))
        await client.query('UPDATE productos SET stock = stock - $1 WHERE id = $2', [cantidad, id_producto])
      }

      const { rows: saleRows } = await client.query('INSERT INTO ventas (cliente, total, id_usuario) VALUES ($1, $2, $3) RETURNING id', [cliente, total.toFixed(2), req.user?.id_usuario || null])
      const saleId = saleRows[0].id

      for (const item of items) {
        const id_producto = Number(item.id_producto)
        const cantidad = Number(item.cantidad)
        const precio_unitario = Number(item.precio_unitario ?? 0)
        await client.query('INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario) VALUES ($1, $2, $3, $4)', [saleId, id_producto, cantidad, precio_unitario])
      }

      await client.query('COMMIT')
      return res.status(201).json({ ok: true, message: 'Venta registrada correctamente', saleId, total: Number(total.toFixed(2)) })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  } catch (error) {
    console.error('createSale error:', error)
    return res.status(500).json({ ok: false, message: error.message || 'Error al registrar venta' })
  }
}

exports.deleteSale = async (req, res) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, message: 'ID de venta inválido' })

    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const { rows } = await client.query('SELECT id_producto, cantidad FROM detalle_venta WHERE id_venta = $1', [id])
      for (const item of rows) {
        await client.query('UPDATE productos SET stock = stock + $1 WHERE id = $2', [item.cantidad, item.id_producto])
      }
      await client.query('DELETE FROM detalle_venta WHERE id_venta = $1', [id])
      await client.query('DELETE FROM ventas WHERE id = $1', [id])
      await client.query('COMMIT')
      return res.json({ ok: true, message: 'Venta eliminada correctamente' })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  } catch (error) {
    console.error('deleteSale error:', error)
    return res.status(500).json({ ok: false, message: 'Error al eliminar venta' })
  }
}