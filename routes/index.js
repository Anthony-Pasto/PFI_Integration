const express = require('express');
const router = express.Router();
router.get('/', (req, res) => {

    res.render('pages/index', {
        title: 'Accueil',
        erreur: req.query.erreur === 'true'
    });

});
module.exports = router;
