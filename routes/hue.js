const https = require('https');

const IP_BRIDGE = '172.17.15.186';
const CLE_API = process.env.HUE_API_KEY || '8QF62OjKnehLqSqlIiOsIi0eQgQtcMAZiLtWC1b8';

// Identifiants des trois ampoules
const LUMIERES = [
    '24009be2-56af-4768-ae6d-2651d3357685', // Gauche
    '2e4a15d0-8409-4aec-a15a-7197bf7dcd8e', // Centre
    '8fbddf97-a1d1-4754-a75e-3cd034fa8a09'  // Droite
];

// ========================================
// COMMANDE D'UNE LUMIERE
// ========================================

function commanderLumiere(id, x, y) {

    return new Promise((resolve, reject) => {

        const body = JSON.stringify({
            on: { on: true },
            dimming: { brightness: 100 },
            color: {
                xy: { x, y }
            }
        });

        const options = {
            hostname: IP_BRIDGE,
            port: 443,
            path: `/clip/v2/resource/light/${id}`,
            method: 'PUT',
            rejectUnauthorized: false,
            headers: {
                'hue-application-key': CLE_API,
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(body)
            }
        };

        const req = https.request(options, (res) => {

            let data = '';

            res.on('data', chunk => {
                data += chunk;
            });

            res.on('error', reject);

            res.on('end', () => {

                try {
                    const resultat = JSON.parse(data);

                    if (
                        res.statusCode < 200 ||
                        res.statusCode >= 300 ||
                        resultat.errors?.length
                    ) {
                        reject(new Error(data));
                    } else {
                        resolve(resultat);
                    }

                } catch (error) {
                    reject(error);
                }
            });
        });

        req.setTimeout(5000, () => {
            req.destroy(new Error("Timeout Philips Hue"));
        });

        req.on('error', reject);

        req.end(body);
    });
}

// ========================================
// LUMIERES ROUGES
// ========================================

async function lumieresRouges() {

    await Promise.all(
        LUMIERES.map(id =>
            commanderLumiere(id, 0.6915, 0.3083)
        )
    );

    console.log("Philips Hue : lumieres rouges");
}

// ========================================
// LUMIERES VERTES
// ========================================

async function lumieresVertes() {

    await Promise.all(
        LUMIERES.map(id =>
            commanderLumiere(id, 0.17, 0.7)
        )
    );

    console.log("Philips Hue : lumieres vertes");
}

// ========================================
// EXPORTATION
// ========================================

module.exports = {
    lumieresRouges,
    lumieresVertes
};