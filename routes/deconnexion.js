/**
 * @file deconnexion.js
 * @brief Termine la session, libère le compte et redirige vers la connexion.
 * @author Anthony
 * @date 2026-11-03
 */

const express = require('express');
const router = express.Router();
const sessionsActives = require('./sessionsActives');

function deconnecter(req, res) {

    const utilisateur = req.session?.user;

    // Libérer le compte pour permettre une nouvelle connexion
    if (utilisateur) {

        sessionsActives.deconnecter(
            utilisateur.login,
            utilisateur.token
        );

        console.log('Compte déconnecté :', utilisateur.login);
    }

    // Supprimer la session
    req.session = null;

    return res.redirect('/connexion');
}

router.get('/', deconnecter);
router.post('/', deconnecter);

module.exports = router;