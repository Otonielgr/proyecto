const express = require('express')
const router = express.Router()
const salesController = require('../controllers/salesController')
const auth = require('../middlewares/authMiddleware')

router.get('/', auth, salesController.listSales)
router.post('/', auth, salesController.createSale)
router.delete('/:id', auth, salesController.deleteSale)

module.exports = router