/**
 * @file POWERMETER.js
 * @author Anthony
 * @date 2026-12-15
 * @brief Definit les routes de consultation du powermeter.
 */

const express = require('express');
const router = express.Router();
router.get('/', (req, res) => {

    if (!req.session?.user) {
        return res.redirect('/connexion');
    }

    const niveau = Number(req.session.user.niveau);


    res.render('pages/POWERMETER', {
        title: "POWERMETER",
        niveau: niveau
    });

});
router.post('/', (req, res) => {
    console.log(req.body);
    res.render('pages/POWERMETER', { title: 'POWERMETER' });
});
module.exports = router;
