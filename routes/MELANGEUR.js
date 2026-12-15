/**
 * @file MELANGEUR.js
 * @author Anthony
 * @date 2026-12-15
 * @brief Definit les routes de commande et d'affichage du melangeur.
 */

const express = require('express');
const router = express.Router();
router.get('/', (req, res) => {

    if (!req.session?.user) {
        return res.redirect('/connexion');
    }

    const niveau = Number(req.session.user.niveau);

    /*if (niveau === 0) {
          return res.redirect('/acceuil/?erreur=true');
    }*/

    res.render('pages/MELANGEUR', {
        title: "MELANGEUR",
        niveau: niveau
    });

});
router.post('/', (req, res) => {
    console.log(req.body);
    res.render('pages/MELANGEUR', { title: 'MELANGEUR' });
});
module.exports = router;
