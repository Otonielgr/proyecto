const express = require('express')
const router = express.Router()
const reportsController = require('../controllers/reportsController')
const auth = require('../middlewares/authMiddleware')

router.get('/dashboard', auth, reportsController.dashboard)
router.get('/sales', auth, reportsController.sales)
router.get('/products', auth, reportsController.products)
router.get('/top-products', auth, reportsController.topProducts)
router.get('/stock', auth, reportsController.stock)

module.exports = router
