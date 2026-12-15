/**
 * @file BALANCE.js
 * @author Anthony
 * @date 2026-12-15
 * @brief Definit les routes d'affichage et de gestion de la balance.
 */

const express = require('express');
const router = express.Router();
router.get('/', (req, res) => {

    if (!req.session?.user) {
        return res.redirect('/connexion');
    }

    const niveau = Number(req.session.user.niveau);



    res.render('pages/BALANCE', {
        title: "BALANCE",
        niveau: niveau
    });

});
router.post('/', (req, res) => {
    console.log(req.body);
    res.render('pages/BALANCE', { title: 'BALANCE' });
});
module.exports = router;
