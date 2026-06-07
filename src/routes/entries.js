const express = require('express')
const router = express.Router()
const entriesController = require('../controllers/entriesController')
const auth = require('../middlewares/authMiddleware')

router.get('/', auth, entriesController.list)
router.get('/:id', auth, entriesController.getById)
router.post('/', auth, entriesController.createEntry)
router.put('/:id', auth, entriesController.updateEntry)
router.delete('/:id', auth, entriesController.deleteEntry)

module.exports = router
