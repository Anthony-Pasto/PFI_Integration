/**
 * @file journal.js
 * @author Anthony
 * @date 2026-12-15
 * @brief Definit les routes de consultation du journal des evenements.
 */

const express = require('express');
const router = express.Router();
const connection = require('../models/database');

router.get('/', (req, res) => {

    if (!req.session?.user) {
        return res.redirect('/connexion');
    }

    const niveau = Number(req.session.user.niveau);

    if (niveau !== 3) {
        req.session.erreurAcces = true;
        return res.redirect('/acceuil');
    }

    connection.query(
        'SELECT * FROM journal ORDER BY ID DESC',
        (error, results) => {

            if (error) {
                console.error(error);
                return res.sendStatus(500);
            }

            res.render('pages/journal', {
                title: "Journal",
                niveau: niveau,
                journal: results
            });

        }
    );

});

module.exports = router;