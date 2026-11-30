const express = require('express');
const router = express.Router();
const mysql = require('mysql');

const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'root',
    database: 'PaysG20'
});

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