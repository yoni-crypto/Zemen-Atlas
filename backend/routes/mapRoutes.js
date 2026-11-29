const express = require('express');
const { getMapClientConfig, getMapTile } = require('../controllers/mapController');

const router = express.Router();

router.get('/config', getMapClientConfig);
router.get('/tiles/:z/:x/:y.png', getMapTile);

module.exports = router;
