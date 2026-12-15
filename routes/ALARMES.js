const express = require('express');
const router = express.Router();

router.get('/', (req, res) => {

    if (!req.session?.user) {
        return res.redirect('/connexion');
    }

    const niveau = Number(req.session.user.niveau);



    res.render('pages/ALARMES', {
        title: "ALARMES",
        niveau: niveau
    });

});

router.post('/', (req, res) => {
    if (!req.session?.user) {
        return res.redirect('/connexion');
    }

    console.log(req.body);

    res.render('pages/ALARMES', {
        title: 'ALARMES',
        niveau: req.session.user.niveau
    });
});

module.exports = router;