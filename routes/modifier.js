/**
 * @file modifier.js
 * @author Anthony
 * @date 2026-12-15
 * @brief Definit les routes de modification des informations de compte.
 */

const express = require('express');
const router = express.Router();
const connection = require('../models/database');

function redirigerAvecResultat(req, res, resultat) {
    req.session.modifierFlash = resultat;
    return res.redirect('/modifier');
}

router.get('/', (req, res) => {
    const utilisateur = req.session.user;

    if (!utilisateur) {
        return res.redirect('/connexion');
    }
    const niveau = Number(utilisateur.niveau);

    if (niveau === 0 || niveau === 1 || niveau === 2) {
        req.session.erreurAcces = true;
        return res.redirect('/acceuil');
    }

    const resultat = req.session.modifierFlash;
    delete req.session.modifierFlash;

    connection.query(
        'SELECT ID, login, texte_daceuil, niveau FROM acces WHERE ID = ?',
        [utilisateur.ID],
        (error, results) => {
            if (error) {
                console.error(error);
                return res.status(500).render('pages/modifier', {
                    title: 'Modifier',
                    error: 'Erreur lors du chargement du compte'
                });
            }

            if (results.length === 0) {
                req.session = null;
                return res.redirect('/connexion');
            }

            const compte = results[0];
            let confirmation;
            let erreur;

            if (resultat === 'success') {
                confirmation = 'Modification réussie.';
            } else if (resultat === 'unchanged') {
                confirmation = 'Aucune modification : les valeurs sont déjà identiques.';
            }

            if (resultat === 'error') {
                erreur = 'Échec de la modification. Vérifie les données et tes droits.';
            }

            const renderPage = (utilisateurs = []) => res.render('pages/modifier', {
                title: 'Modifier',
                nom: compte.login,
                texte: compte.texte_daceuil,
                niveau: Number(compte.niveau),
                utilisateurs,
                confirmation,
                error: erreur
            });

            if (Number(compte.niveau) !== 3) {
                return renderPage([{ login: compte.login, texte_daceuil: compte.texte_daceuil }]);
            }

            connection.query('SELECT login, texte_daceuil, niveau FROM acces', (usersError, utilisateurs) => {
                if (usersError) {
                    console.error(usersError);
                    return res.status(500).render('pages/modifier', {
                        title: 'Modifier',
                        nom: compte.login,
                        texte: compte.texte_daceuil,
                        niveau: Number(compte.niveau),
                        utilisateurs: [],
                        error: 'Erreur lors du chargement des utilisateurs'
                    });
                }

                renderPage(utilisateurs);
            });
        }
    );
});
/** @brief Autorise la modification selon le niveau du compte en session. */
router.post('/', (req, res) => {

    const utilisateur = req.session.user;

    if (!utilisateur) {
        return res.redirect('/connexion');
    }

    const niveau = Number(utilisateur.niveau ?? utilisateur.type ?? 0);

    if (niveau < 1) {
        return redirigerAvecResultat(req, res, 'error');
    }

    /** @brief Le niveau 3 cible un compte; les autres niveaux restent sur leur propre compte. */
    const login = niveau === 3
        ? req.body.login
        : utilisateur.login;

    if (!login) {
        return redirigerAvecResultat(req, res, 'error');
    }

    let colonne;
    let valeur;

    if (typeof req.body.texte === 'string') {
        colonne = 'texte_daceuil';
        valeur = req.body.texte;
    } else if (typeof req.body.password === 'string') {
        if (niveau < 2) {
            return redirigerAvecResultat(req, res, 'error');
        }
        if (!req.body.password.trim()) {
            return redirigerAvecResultat(req, res, 'error');
        }
        colonne = 'password';
        valeur = req.body.password;
    } else {
        return redirigerAvecResultat(req, res, 'error');
    }

    connection.query(
        `UPDATE acces SET ${colonne} = ? WHERE login = ?`,
        [valeur, login],
        (error, results) => {

            if (error) {
                console.error(error);
                return redirigerAvecResultat(req, res, 'error');
            }

            if (results.affectedRows > 0) {
                redirigerAvecResultat(req, res, 'success');
            } else {
                redirigerAvecResultat(req, res, 'unchanged');
            }
        }
    );
});



module.exports = router;