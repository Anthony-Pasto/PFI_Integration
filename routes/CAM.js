/**
 * @file CAM.js
 * @author Anthony
 * @date 2026-12-15
 * @brief Definit les routes de consultation de la camera.
 */

const express = require('express');
const router = express.Router();
router.get('/', (req, res) => {

    if (!req.session?.user) {
        return res.redirect('/connexion');
    }

    const niveau = Number(req.session.user.niveau);

    if (niveau === 0) {
        req.session.erreurAcces = true;
        return res.redirect('/acceuil');
    }

    res.render('pages/CAM', {
        title: "CAM",
        niveau: niveau
    });

});
router.post('/', (req, res) => {
    console.log(req.body);
    res.render('pages/CAM', { title: 'CAM' });
});
module.exports = router;
