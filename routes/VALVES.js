/**
 * @file VALVES.js
 * @author Anthony
 * @date 2026-12-15
 * @brief Definit les routes de commande et d'affichage des valves.
 */

const express = require('express');
const router = express.Router();
router.get('/', (req, res) => {

    if (!req.session?.user) {
        return res.redirect('/connexion');
    }

    const niveau = Number(req.session.user.niveau);

   /* if (niveau === 0) {
          return res.redirect('/acceuil/?erreur=true');
    }*/

    res.render('pages/VALVES', {
        title: "VALVES",
        niveau: niveau
    });

});
router.post('/', (req, res) => {
    console.log(req.body);
    res.render('pages/VALVES', { title: 'VALVES' });
});
module.exports = router;
