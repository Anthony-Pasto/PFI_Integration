/**
 * @file index.js
 * @author Anthony
 * @date 2026-12-15
 * @brief Definit la route du tableau de bord principal.
 */

const express = require('express');
const router = express.Router();
router.get('/', (req, res) => {
    const erreur = Boolean(req.session.erreurAcces);
    delete req.session.erreurAcces;

    return res.render('pages/index', {
        title: 'Accueil',
        erreur,
        niveau: Number(req.session.user?.niveau ?? 0)
    });

});
module.exports = router;
