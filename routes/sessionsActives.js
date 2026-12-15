/**
 * @file sessionsActives.js
 * @author Anthony
 * @date 2026-12-15
 * @brief Gère les sessions actives, leur expiration et leurs connexions Socket.IO.
 */

const crypto = require('crypto');

const sessionsActives = new Map();

const DUREE_SESSION = 8 * 60 * 60 * 1000;
const DELAI_DECONNEXION = 10000;


// Vérifier si une session existe encore
function obtenir(login) {

    const session = sessionsActives.get(login);

    if (session && Date.now() >= session.expiration) {

        sessionsActives.delete(login);

        return null;
    }

    return session || null;
}


// Créer une session unique
function connecter(login) {

    if (obtenir(login)) {
        return null;
    }

    const token = crypto.randomBytes(32).toString('hex');

    sessionsActives.set(login, {
        token: token,
        socketId: null,
        onglet: null,
        expiration: Date.now() + DUREE_SESSION
    });

    return token;
}


// Vérifier la validité de la session
function verifier(login, token) {

    const session = obtenir(login);

    return session !== null &&
           session.token === token;
}


// Libérer le compte
function deconnecter(login, token) {

    if (verifier(login, token)) {

        sessionsActives.delete(login);
    }
}


// Autoriser un seul onglet
function connecterSocket(login, token, socketId, onglet) {

    if (!verifier(login, token)) {
        return 'SESSION_INVALIDE';
    }

    const session = obtenir(login);

    if (session.socketId && session.onglet !== onglet) {
        return 'COMPTE_DEJA_CONNECTE';
    }

    session.socketId = socketId;
    session.onglet = onglet;

    return 'OK';
}


// Vérifier le socket actif
function verifierSocket(login, token, socketId) {

    return verifier(login, token) &&
           obtenir(login).socketId === socketId;
}


// Déconnexion du navigateur
function deconnecterSocket(login, token, socketId) {

    if (!verifierSocket(login, token, socketId)) {
        return;
    }

    const session = obtenir(login);

    session.socketId = null;

    setTimeout(() => {

        const sessionActuelle = obtenir(login);

        if (
            sessionActuelle &&
            sessionActuelle.token === token &&
            sessionActuelle.socketId === null
        ) {
            sessionsActives.delete(login);
        }

    }, DELAI_DECONNEXION);
}


module.exports = {
    DUREE_SESSION,
    connecter,
    verifier,
    deconnecter,
    connecterSocket,
    verifierSocket,
    deconnecterSocket
};