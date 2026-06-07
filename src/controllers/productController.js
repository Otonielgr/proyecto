const pool = require('../config/db')

const normalizeProduct = (row) => ({
  ...row,
  id_producto: row.id_producto ?? row.id,
  nombre: row.nombre,
  descripcion: row.descripcion || '',
  precio_venta: row.precio_venta ?? row.precio ?? 0,
  stock_actual: row.stock_actual ?? row.stock ?? 0,
  precio: row.precio ?? row.precio_venta ?? 0,
  stock: row.stock ?? row.stock_actual ?? 0,
})

exports.getProducts = async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT id, nombre, descripcion, precio, stock, id_categoria, id_proveedor, fecha_creacion FROM productos ORDER BY id DESC')
    return res.json({ ok: true, products: rows.map(normalizeProduct) })
  } catch (error) {
    console.error('getProducts error:', error)
    return res.status(500).json({ ok: false, message: 'Error al obtener productos' })
  }
}

exports.getProductById = async (req, res) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ ok: false, message: 'ID de producto inválido' })
    }

    const { rows } = await pool.query('SELECT id, nombre, descripcion, precio, stock, id_categoria, id_proveedor, fecha_creacion FROM productos WHERE id = $1', [id])
    if (!rows.length) {
      return res.status(404).json({ ok: false, message: 'Producto no encontrado' })
    }

    return res.json({ ok: true, product: normalizeProduct(rows[0]) })
  } catch (error) {
    console.error('getProductById error:', error)
    return res.status(500).json({ ok: false, message: 'Error al obtener producto' })
  }
}

exports.createProduct = async (req, res) => {
  try {
    const nombre = String(req.body.nombre || '').trim()
    const descripcion = String(req.body.descripcion || '').trim()
    const precio = Number(req.body.precio ?? req.body.precio_venta ?? 0)
    const stock = Number(req.body.stock ?? req.body.stock_actual ?? 0)
    const id_categoria = req.body.id_categoria ? Number(req.body.id_categoria) : null
    const id_proveedor = req.body.id_proveedor ? Number(req.body.id_proveedor) : null

    if (!nombre) return res.status(400).json({ ok: false, message: 'Nombre del producto es requerido' })
    if (!Number.isFinite(precio) || precio < 0) return res.status(400).json({ ok: false, message: 'Precio inválido' })
    if (!Number.isInteger(stock) || stock < 0) return res.status(400).json({ ok: false, message: 'Stock inválido' })

    const { rows } = await pool.query(
      'INSERT INTO productos (nombre, descripcion, precio, stock, id_categoria, id_proveedor) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, nombre, descripcion, precio, stock, id_categoria, id_proveedor',
      [nombre, descripcion, precio, stock, id_categoria, id_proveedor]
    )

    return res.status(201).json({ ok: true, message: 'Producto creado correctamente', product: normalizeProduct(rows[0]) })
  } catch (error) {
    console.error('createProduct error:', error)
    return res.status(500).json({ ok: false, message: 'Error al crear producto' })
  }
}

exports.updateProduct = async (req, res) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, message: 'ID de producto inválido' })

    const nombre = req.body.nombre !== undefined ? String(req.body.nombre).trim() : undefined
    const descripcion = req.body.descripcion !== undefined ? String(req.body.descripcion).trim() : undefined
    const precio = req.body.precio !== undefined ? Number(req.body.precio) : (req.body.precio_venta !== undefined ? Number(req.body.precio_venta) : undefined)
    const stock = req.body.stock !== undefined ? Number(req.body.stock) : (req.body.stock_actual !== undefined ? Number(req.body.stock_actual) : undefined)

    if (nombre !== undefined && !nombre) return res.status(400).json({ ok: false, message: 'Nombre del producto es requerido' })
    if (precio !== undefined && (!Number.isFinite(precio) || precio < 0)) return res.status(400).json({ ok: false, message: 'Precio inválido' })
    if (stock !== undefined && (!Number.isInteger(stock) || stock < 0)) return res.status(400).json({ ok: false, message: 'Stock inválido' })

    const fields = []
    const values = [id]
    let index = 2
    if (nombre !== undefined) { fields.push(`nombre = $${index++}`); values.push(nombre) }
    if (descripcion !== undefined) { fields.push(`descripcion = $${index++}`); values.push(descripcion) }
    if (precio !== undefined) { fields.push(`precio = $${index++}`); values.push(precio) }
    if (stock !== undefined) { fields.push(`stock = $${index++}`); values.push(stock) }

    if (!fields.length) return res.status(400).json({ ok: false, message: 'No hay campos para actualizar' })

    const { rows } = await pool.query(`UPDATE productos SET ${fields.join(', ')} WHERE id = $1 RETURNING id, nombre, descripcion, precio, stock, id_categoria, id_proveedor`, values)
    if (!rows.length) return res.status(404).json({ ok: false, message: 'Producto no encontrado' })

    return res.json({ ok: true, message: 'Producto actualizado correctamente', product: normalizeProduct(rows[0]) })
  } catch (error) {
    console.error('updateProduct error:', error)
    return res.status(500).json({ ok: false, message: 'Error al actualizar producto' })
  }
}

exports.deleteProduct = async (req, res) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, message: 'ID de producto inválido' })

    const { rowCount } = await pool.query('DELETE FROM productos WHERE id = $1', [id])
    if (!rowCount) return res.status(404).json({ ok: false, message: 'Producto no encontrado' })

    return res.json({ ok: true, message: 'Producto eliminado correctamente' })
  } catch (error) {
    console.error('deleteProduct error:', error)
    return res.status(500).json({ ok: false, message: 'Error al eliminar producto' })
  }
}
