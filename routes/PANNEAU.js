/**
 * @file PANNEAU.js
 * @author Anthony
 * @date 2026-12-15
 * @brief Definit les routes d'affichage et de commande du panneau de controle.
 */

const express = require('express');
const router = express.Router();
router.get('/', (req, res) => {

    if (!req.session?.user) {
        return res.redirect('/connexion');
    }

    const niveau = Number(req.session.user.niveau);


    res.render('pages/PANNEAU', {
        title: "PANNEAU",
        niveau: niveau
    });

});
router.post('/', (req, res) => {
    console.log(req.body);
    res.render('pages/PANNEAU', { title: 'PANNEAU' });
});
module.exports = router;
