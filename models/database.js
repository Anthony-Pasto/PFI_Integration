/**
 * @file database.js
 * @author Anthony
 * @date 2026-12-15
 * @brief Configure et exporte le pool de connexions a la base de donnees.
 */

const mysql = require('mysql');

const database = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: 'root',
    database: 'PaysG20'
});

module.exports = database;
