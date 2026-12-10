/**
 * @file connexion.js
 * @brief Gere l'authentification et les connexions uniques.
 * @author Anthony
 * @date 2026-11-03
 */

const express = require('express');
const router = express.Router();
var mysql = require('mysql');
const sessionsActives = require('./sessionsActives');

var connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'root',
    database: 'PaysG20'
});


// ========================================
// AFFICHAGE DE LA PAGE DE CONNEXION
// ========================================

router.get('/', (req, res) => {

    if (req.session && req.session.user) {

        const user = req.session.user;

        if (sessionsActives.verifier(user.login, user.token)) {

            return res.redirect('/acceuil');
        }

        req.session = null;
    }

    return res.render('pages/connexion', {
        title: 'Connexion'
    });
});


// ========================================
// AUTHENTIFICATION
// ========================================

router.post('/', (req, res) => {

    connection.query(
        'SELECT * FROM acces WHERE login = ? AND password = ?',
        [req.body.name, req.body.password],
        (error, results) => {

            if (error) {

                console.error(error);

                return res.status(500).render('pages/connexion', {
                    title: 'Connexion',
                    error: 'Erreur lors de la connexion'
                });

            } else {

                if (results.length > 0) {

                    const utilisateur = results[0];


                    // Vérification des alarmes majeures

                    if (req.app.locals.doitDeconnecter(utilisateur)) {

                        req.session = null;

                        return res.status(403).render('pages/connexion', {
                            title: 'Connexion',
                            error: "Une alarme majeure est active. Veuillez demander à une personne autorisée de régler cette alarme avant de vous connecter."
                        });
                    }


                    // Vérification si le compte est déjà connecté

                    const token = sessionsActives.connecter(
                        utilisateur.login
                    );

                    if (!token) {

                        return res.status(409).render('pages/connexion', {
                            title: 'Connexion',
                            error: 'Ce compte est déjà connecté.'
                        });
                    }


                    // Création de la session

                    req.session.user = {
                        ID: utilisateur.ID,
                        login: utilisateur.login,
                        niveau: Number(utilisateur.niveau),
                        token: token
                    };

                    return res.redirect('/acceuil');

                } else {

                    return res.status(401).render('pages/connexion', {
                        title: 'Connexion',
                        error: 'Nom d\'utilisateur ou mot de passe incorrect'
                    });
                }
            }
        }
    );
});

module.exports = router;