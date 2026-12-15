/**
 * @file historique.js
 * @author Anthony
 * @date 2026-12-15
 * @brief Definit les routes de consultation de l'historique des equipements.
 */

const express = require('express');
const router = express.Router();
const connection = require('../models/database');

router.get('/', (req, res) => {
    const aujourdHui = new Date().toLocaleDateString('fr-CA');

    const debut = String(req.query.debut || aujourdHui);
    const fin = String(req.query.fin || aujourdHui);
    const heure = String(req.query.heure || '');
    const moduleMQTT = String(req.query.module || '');
    const capteur = String(req.query.capteur || '');

    let sql = `
        SELECT ID, date_heure, module_mqtt, capteur, valeur
        FROM mesures
        WHERE date_heure >= ?
        AND date_heure < DATE_ADD(?, INTERVAL 1 DAY)
    `;

    const parametres = [debut, fin];

    if (heure !== '') {
        sql += ' AND HOUR(date_heure) = ?';
        parametres.push(Number(heure));
    }

    if (moduleMQTT !== '') {
        sql += ' AND module_mqtt = ?';
        parametres.push(moduleMQTT);
    }

    if (capteur !== '') {
        sql += ' AND capteur = ?';
        parametres.push(capteur);
    }

    sql += ' ORDER BY date_heure DESC, ID DESC LIMIT 20001';

    connection.query(sql, parametres, (err, mesures) => {

        if (err) {
            console.error("Erreur historique :", err);
            return res.status(500).send('Erreur SQL');
        }

        const limiteAtteinte = mesures.length > 20000;

        mesures = mesures.slice(0, 20000).reverse();

        connection.query(
            `SELECT DISTINCT module_mqtt, capteur
             FROM mesures
             ORDER BY module_mqtt, capteur`,

            (err, options) => {

                if (err) {
                    console.error(err);
                    return res.status(500).send('Erreur SQL');
                }

                const modules = [...new Set(
                    options.map(m => m.module_mqtt)
                )];

                const capteurs = [...new Set(
                    options.map(m => m.capteur)
                )].sort();

                res.render('pages/historique', {

                    title: 'Historique des mesures',

                    mesures,
                    modules,
                    capteurs,
                    limiteAtteinte,

                    debut,
                    fin,
                    heure,
                    moduleMQTT,
                    capteurSelectionne: capteur,

                    nom: req.session.user.login,
                    niveau: req.session.user.niveau

                });

            }
        );

    });

});

module.exports = router;