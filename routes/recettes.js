/**
 * @file recettes.js
 * @author Anthony
 * @date 2026-12-15
 * @brief Gere l'affichage et les actions associees aux recettes.
 */

const express = require('express');
const connection = require('../models/database');

module.exports = function (client, io) {

    const router = express.Router();

    router.use(express.json());

    function query(sql, valeurs = []) {
        return new Promise((resolve, reject) => {
            connection.query(sql, valeurs, (err, resultats) => {
                if (err) return reject(err);
                resolve(resultats);
            });
        });
    }

    // Vérification des permissions
    router.use((req, res, next) => {

        const niveau = Number(req.session?.user?.niveau);

        if (![1, 2, 3].includes(niveau)) {
            return res.status(403).json({
                erreur: 'Accès non autorisé'
            });
        }

        next();
    });

    // Empêche deux modifications simultanées
    let operationEnCours = Promise.resolve();

    function traitement(action) {

        return (req, res) => {

            const operation = operationEnCours.then(async () => {
                try {
                    await action(req, res);
                } catch (err) {
                    console.error('Erreur recettes :', err);

                    res.status(500).json({
                        erreur: 'Erreur lors du traitement'
                    });
                }
            });

            operationEnCours = operation.catch(() => {});
        };
    }


    // ========================================
    // LIRE LES RECETTES
    // ========================================

    router.get('/', traitement(async (req, res) => {

        const recettes = await query(`
            SELECT *
            FROM file_recettes
            ORDER BY position ASC, id ASC
        `);

        res.json(recettes);
    }));


    // ========================================
    // AJOUTER UNE RECETTE
    // ========================================

    router.post('/ajouter', traitement(async (req, res) => {

        const recette = req.body?.recette;

        if (
            typeof recette !== 'string' ||
            recette.length > 100 ||
            !/^[0-9]+-[0-9]+-[0-9]+$/.test(recette)
        ) {
            return res.status(400).json({
                erreur: 'Format de recette invalide'
            });
        }

        const resultat = await query(`
            SELECT COALESCE(MAX(position), 0) AS maximum
            FROM file_recettes
        `);

        await query(`
            INSERT INTO file_recettes (recette, position)
            VALUES (?, ?)
        `, [
            recette,
            resultat[0].maximum + 1
        ]);

        io.emit('fileRecettesModifiee');

        res.json({ succes: true });
    }));


    // ========================================
    // SUPPRIMER UNE RECETTE
    // ========================================

    router.delete('/supprimer/:id', traitement(async (req, res) => {

        const id = req.params.id;

        await query(`
            DELETE FROM file_recettes
            WHERE id = ?
        `, [id]);

        io.emit('fileRecettesModifiee');

        res.json({ succes: true });
    }));


    // ========================================
    // MODIFIER L'ORDRE DES RECETTES
    // ========================================

    router.post('/ordre', traitement(async (req, res) => {

        const ids = req.body?.ids;

        const recettes = await query(`
            SELECT id FROM file_recettes
        `);

        const idsSQL = new Set(recettes.map(r => r.id));

        if (
            !Array.isArray(ids) ||
            ids.length !== recettes.length ||
            new Set(ids).size !== ids.length ||
            !ids.every(id => idsSQL.has(id))
        ) {
            return res.status(409).json({
                erreur: 'La liste a changé. Réessaie.'
            });
        }

        if (ids.length > 0) {

            const conditions = ids
                .map(() => 'WHEN ? THEN ?')
                .join(' ');

            const valeurs = ids.flatMap(
                (id, index) => [id, index + 1]
            );

            await query(`
                UPDATE file_recettes
                SET position = CASE id
                    ${conditions}
                    ELSE position
                END
            `, valeurs);
        }

        io.emit('fileRecettesModifiee');

        res.json({ succes: true });
    }));


    // ========================================
    // ENVOYER LA PREMIÈRE RECETTE
    // ========================================

    router.post('/envoyer', traitement(async (req, res) => {

        const recettes = await query(`
            SELECT *
            FROM file_recettes
            ORDER BY position ASC, id ASC
            LIMIT 1
        `);

        if (recettes.length === 0) {
            return res.status(400).json({
                erreur: 'Aucune recette à envoyer'
            });
        }

        if (!client.connected) {
            return res.status(503).json({
                erreur: 'MQTT non connecté'
            });
        }

        const recette = recettes[0];

        // Publication MQTT
        await new Promise((resolve, reject) => {

            client.publish(
                'RAM/MELANGEUR/CMD/recette',
                recette.recette,
                { qos: 1, retain: false },
                (err) => {

                    if (err) return reject(err);

                    resolve();
                }
            );
        });

        // Supprimer seulement après confirmation MQTT
        await query(`
            DELETE FROM file_recettes
            WHERE id = ?
        `, [recette.id]);

        console.log(
            'Recette envoyée :',
            recette.recette
        );

        io.emit('fileRecettesModifiee');

        res.json({
            succes: true,
            recette: recette.recette
        });
    }));

    return router;
};