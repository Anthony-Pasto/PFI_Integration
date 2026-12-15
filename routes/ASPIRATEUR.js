/**
 * @file ASPIRATEUR.js
 * @author Anthony
 * @date 2026-12-15
 * @brief Definit les routes de commande et d'affichage de l'aspirateur.
 */

const express = require('express');
const router = express.Router();
router.get('/', (req, res) => {

    if (!req.session?.user) {
        return res.redirect('/connexion');
    }

    const niveau = Number(req.session.user.niveau);



    res.render('pages/ASPIRATEUR', {
        title: "ASPIRATEUR",
        niveau: niveau
    });

});
router.post('/', (req, res) => {
    console.log(req.body);
    res.render('pages/ASPIRATEUR', { title: 'ASPIRATEUR' });
});
module.exports = router;
