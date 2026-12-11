const mysql = require('mysql');

const database = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: 'root',
    database: 'PaysG20'
});

module.exports = database;
