const pool = require('../config/db')

exports.dashboard = async (_req, res) => {
  try {
    const { rows: [{ total_productos }] } = await pool.query('SELECT COUNT(*)::int AS total_productos FROM productos')
    const { rows: [{ total_ventas }] } = await pool.query("SELECT COUNT(*)::int AS total_ventas FROM ventas WHERE fecha::date = CURRENT_DATE")
    const { rows: [{ total_ganancias }] } = await pool.query('SELECT COALESCE(SUM(total), 0)::numeric AS total_ganancias FROM ventas')
    const { rows: [{ stock_bajo }] } = await pool.query('SELECT COUNT(*)::int AS stock_bajo FROM productos WHERE stock <= 10')

    const { rows: recentSales } = await pool.query(`
      SELECT v.id AS id_venta, v.cliente, v.fecha, v.total,
             COALESCE(SUM(dv.cantidad), 0)::int AS cantidad_total,
             COALESCE(string_agg(p.nombre, ', '), 'Sin productos') AS productos
      FROM ventas v
      LEFT JOIN detalle_venta dv ON dv.id_venta = v.id
      LEFT JOIN productos p ON p.id = dv.id_producto
      GROUP BY v.id
      ORDER BY v.fecha DESC
      LIMIT 5
    `)

    const { rows: categoriesData } = await pool.query(`
      SELECT c.nombre, COUNT(p.id)::int AS total
      FROM categorias c
      LEFT JOIN productos p ON p.id_categoria = c.id
      GROUP BY c.id, c.nombre
      ORDER BY total DESC
    `)

    const { rows: weeklyData } = await pool.query(`
      SELECT TO_CHAR(fecha::date, 'Dy') AS day,
             fecha::date AS date,
             COUNT(*)::int AS sales,
             COALESCE(SUM(total), 0)::numeric AS revenue
      FROM ventas
      WHERE fecha >= CURRENT_DATE - INTERVAL '7 days'
      GROUP BY fecha::date
      ORDER BY fecha::date ASC
    `)

    return res.json({
      ok: true,
      stats: {
        total_productos,
        total_ventas,
        total_ganancias: Number(total_ganancias),
        stock_bajo
      },
      recentSales,
      weeklyData,
      categoriesData
    })
  } catch (error) {
    console.error('dashboard error:', error.message, error.stack)
    return res.status(500).json({ ok: false, message: error.message })
  }
}

exports.sales = async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT v.id, v.cliente, v.fecha, v.total,
             COALESCE(SUM(dv.cantidad), 0)::int AS cantidad_total
      FROM ventas v
      LEFT JOIN detalle_venta dv ON dv.id_venta = v.id
      GROUP BY v.id
      ORDER BY v.fecha DESC
    `)
    return res.json({ ok: true, sales: rows })
  } catch (error) {
    console.error('sales report error:', error)
    return res.status(500).json({ ok: false, message: 'Error al obtener ventas' })
  }
}

exports.products = async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT p.id AS id_producto, p.nombre AS product, COALESCE(c.nombre, 'Sin categoría') AS category,
             p.stock, 10 AS minStock,
             CASE WHEN p.stock = 0 THEN 'Agotado' WHEN p.stock <= 10 THEN 'Bajo' ELSE 'Bien' END AS status
      FROM productos p
      LEFT JOIN categorias c ON c.id = p.id_categoria
      ORDER BY p.stock ASC
    `)
    return res.json({ ok: true, products: rows })
  } catch (error) {
    console.error('products report error:', error)
    return res.status(500).json({ ok: false, message: 'Error al obtener inventario' })
  }
}

exports.topProducts = async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT p.id, p.nombre AS name, COALESCE(SUM(dv.cantidad), 0)::int AS value,
             ROUND(COALESCE(SUM(dv.cantidad), 0)::numeric / NULLIF((SELECT SUM(cantidad) FROM detalle_venta), 0) * 100, 2) AS percentage
      FROM productos p
      LEFT JOIN detalle_venta dv ON dv.id_producto = p.id
      GROUP BY p.id, p.nombre
      ORDER BY value DESC
      LIMIT 10
    `)
    return res.json({ ok: true, topProducts: rows })
  } catch (error) {
    console.error('topProducts error:', error)
    return res.status(500).json({ ok: false, message: 'Error al obtener productos más vendidos' })
  }
}

exports.stock = async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT id, nombre, stock FROM productos WHERE stock <= 10 ORDER BY stock ASC')
    return res.json({ ok: true, lowStock: rows })
  } catch (error) {
    console.error('stock error:', error)
    return res.status(500).json({ ok: false, message: 'Error al obtener stock' })
  }
}

