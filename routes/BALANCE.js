const express = require('express');
const router = express.Router();
router.get('/', (req, res) => {

    if (!req.session?.user) {
        return res.redirect('/connexion');
    }

    const niveau = Number(req.session.user.niveau);

   /* if (niveau === 0) {
          return res.redirect('/acceuil/?erreur=true');
    }*/

    res.render('pages/BALANCE', {
        title: "BALANCE",
        niveau: niveau
    });

});
router.post('/', (req, res) => {
    console.log(req.body);
    res.render('pages/BALANCE', { title: 'BALANCE' });
});
module.exports = router;
