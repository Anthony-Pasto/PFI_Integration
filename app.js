/**
 * @file app.js
 * @author Anthony
 * @date 2026-12-15
 * @brief Configure le serveur web du tableau de contrôle avec Express, EJS, Socket.IO et MQTT.
 *
 * prendre note que tout la stylisation a été fait par AI, elle est vraiment meilleur que moi
 * les commentaire on été fait par AI
*/
const express = require('express');
const http = require('http');
const os = require('os');
const app = express();
const PORT = 3000;
const { Server } = require("socket.io");
const server = http.createServer(app);
const io = new Server(server);
app.set('io', io);
const connection = require('./models/database');
const session = require('cookie-session');
const mqtt = require('mqtt');
const client = mqtt.connect('mqtt://172.17.15.112:1883');
const { spawn } = require('child_process');
const { lumieresRouges, lumieresVertes } = require('./routes/hue');
const sessionsActives = require('./routes/sessionsActives');

let dernierEtatLumieres = null;

app.use(express.urlencoded({ extended: true }));

/** @brief Partage une session signee entre toutes les routes pendant huit heures. */
const sessionMiddleware = session({
  name: 'session',
  keys: ['ma-cle-secrete-a-remplacer'],
    maxAge: sessionsActives.DUREE_SESSION,
  httpOnly: true,
  sameSite: 'lax'
});

app.use(sessionMiddleware);
io.engine.use(sessionMiddleware);

const cameraIP = "172.17.15.110";
const cameraUser = "etudiant";
const cameraPassword = "Panneau_RAM";

const cameraURL = `rtsp://${encodeURIComponent(cameraUser)}:${encodeURIComponent(cameraPassword)}@${cameraIP}:554/Streaming/Channels/102`;
const bufferMQTT = {};
const NB_CONFIRMATIONS = 3;




// Vérifie que l'utilisateur connecté possède le niveau administrateur.
function verifierAdmin(req, res, next) {

    if (!req.session?.user) {
        return res.redirect('/connexion');
    }

    connection.query(
        'SELECT niveau FROM acces WHERE ID = ?',
        [req.session.user.ID],
        // Compare le niveau enregistré au niveau administrateur requis.
        (err, resultats) => {

            if (err) {
                return res.status(500).send('Erreur SQL');
            }

            if (!resultats.length ||
                Number(resultats[0].niveau) !== 3) {

                return res.status(403).send('Accès refusé');
            }

            next();
        }
    );
}

// Valide les informations puis crée un compte utilisateur.
app.post('/ajouter-utilisateur', requireAuth, verifierAdmin, (req, res) => {

    const { login, password, texte, niveau } = req.body;

    if (!login?.trim() || !password ||
        !['0', '1', '2', '3'].includes(String(niveau))) {

        return res.status(400).send('Informations invalides');
    }

    connection.query(
        'SELECT ID FROM acces WHERE login = ?',
        [login.trim()],
        // Vérifie si le nom de connexion est déjà utilisé.
        (err, resultats) => {

            if (err) {
                return res.status(500).send('Erreur SQL');
            }

            if (resultats.length > 0) {
                return res.status(409).send(
                    'Cet utilisateur existe déjà'
                );
            }

            connection.query(
                `INSERT INTO acces
                (login, password, texte_daceuil, niveau)
                VALUES (?, ?, ?, ?)`,

                [login.trim(), password, texte || '', Number(niveau)],

                // Termine l'ajout puis redirige vers la gestion des comptes.
                (err) => {

                    if (err) {
                        return res.status(500).send(
                            "Erreur lors de l'ajout"
                        );
                    }

                    res.redirect('/modifier');
                }
            );
        }
    );
});




// Modifie le niveau d'accès d'un autre utilisateur.
app.post('/modifier-niveau', requireAuth, verifierAdmin, (req, res) => {

    const { login, niveau } = req.body;

    if (!login || !['0', '1', '2', '3'].includes(String(niveau))) {
        return res.status(400).send('Informations invalides');
    }

    connection.query(
        'UPDATE acces SET niveau = ? WHERE login = ? AND ID <> ?',

        [Number(niveau), login, req.session.user.ID],

        // Vérifie la mise à jour et refuse les comptes introuvables.
        (err, resultat) => {

            if (err) {
                return res.status(500).send(
                    'Erreur lors de la modification'
                );
            }

            if (resultat.affectedRows === 0) {
                return res.status(400).send(
                    'Utilisateur introuvable ou modification de son propre niveau interdite'
                );
            }

            res.redirect('/modifier');
        }
    );
});



// Enregistre dans l'historique les mesures numériques valides.
function enregistrerMesure(moduleMQTT, capteur, texte) {

    if (!moduleMQTT || !capteur) return;

    // Ignorer les alarmes
    if (moduleMQTT === 'ALARMES') return;

    // Ignorer les états des actionneurs connus
    if (
        moduleMQTT === 'PANNEAU' &&
        (
            capteur.startsWith('Valve') ||
            capteur === 'Pompe' ||
            capteur === 'Mode'
        )
    ) {
        return;
    }

    // Ignorer les états textuels et les valeurs vides
    if (!texte || !texte.trim()) return;

    const valeur = Number(texte);

    // Enregistrer uniquement les valeurs numériques
    if (!Number.isFinite(valeur)) return;

    connection.query(
        `INSERT INTO mesures
        (module_mqtt, capteur, valeur)
        VALUES (?, ?, ?)`,

        [moduleMQTT, capteur, valeur],

        // Signale toute erreur lors de l'enregistrement de la mesure.
        (err) => {

            if (err) {
                console.error(
                    "Erreur historique des mesures :",
                    err.message
                );
            }

        }
    );
}
// Attend plusieurs valeurs identiques avant de confirmer un état MQTT.
function filtrerMQTT(topic, valeur) {

    if (!Object.hasOwn(bufferMQTT, topic)) {
        bufferMQTT[topic] = {
            derniereValeur: null,
            compteur: 0
        };
    }

    const buffer = bufferMQTT[topic];

    if (buffer.derniereValeur === valeur) {

        buffer.compteur = Math.min(
            buffer.compteur + 1,
            NB_CONFIRMATIONS
        );

    } else {

        buffer.derniereValeur = valeur;
        buffer.compteur = 1;

    }

    return buffer.compteur >= NB_CONFIRMATIONS;
}
// Ouvre le flux vidéo de la caméra pour un utilisateur connecté.
app.get('/camera/flux', (req, res) => {

  console.log("Demande de flux vidéo reçue");

  if (!req.session?.user) {
    console.log("Session non autorisée");
    return res.sendStatus(403);
  }

  console.log("Démarrage de FFmpeg");

  const ffmpeg = spawn('ffmpeg', [
    '-hide_banner',
    '-rtsp_transport', 'tcp',
    '-i', cameraURL,
    '-an',
    '-vf', 'fps=15',
    '-c:v', 'mjpeg',
    '-q:v', '5',
    '-f', 'mpjpeg',
    '-boundary_tag', 'ffmpeg',
    'pipe:1'
  ]);

  res.setHeader(
    'Content-Type',
    'multipart/x-mixed-replace; boundary=ffmpeg'
  );

  res.setHeader('Cache-Control', 'no-store');

    // Signale l'arrivée des premières données vidéo.
    ffmpeg.stdout.once('data', () => {
    console.log("Flux vidéo reçu !");
  });

  ffmpeg.stdout.pipe(res);

    // Affiche les diagnostics FFmpeg en masquant l'adresse de la caméra.
    ffmpeg.stderr.on('data', (data) => {
    console.log("FFmpeg :", data.toString()
      .split(cameraURL).join('[CAMERA]'));
  });

    // Gère les erreurs de lancement ou d'exécution de FFmpeg.
    ffmpeg.on('error', (err) => {
    console.error("ERREUR :", err.message);

    if (!res.headersSent) {
      res.removeHeader('Content-Type');
      res.sendStatus(500);
    } else {
      res.end();
    }
  });

    // Termine la réponse HTTP à la fermeture du processus FFmpeg.
    ffmpeg.on('close', (code) => {
    console.log("FFmpeg terminé :", code);
    res.end();
  });

    // Arrête FFmpeg lorsque le navigateur ferme le flux.
    res.on('close', () => {
    ffmpeg.kill();
  });
});



// Vérifie la connexion à la base puis libère la connexion empruntée.
connection.getConnection(function (err, databaseConnection) {
  if (err) {
    console.error('Erreur de connexion à la base de données :', err.message);
    return;
  }
  console.log('Vous êtes connecté à votre BDD...');
    databaseConnection.release();
});

// Indique si au moins une alarme critique est mémorisée.
function alarmeCritiqueActive() {
    return alarmesCritiques.some(
        // Vérifie l'état mémorisé de chaque alarme critique.
        capteur => alarmes[capteur].memorisee
    );
}

// Détermine si une alarme critique impose la déconnexion de l'utilisateur.
function doitDeconnecter(utilisateur) {

    if (!utilisateur) return false;

    const niveau = Number(utilisateur.niveau);

    return alarmeCritiqueActive() &&
           (niveau === 0 || niveau === 1);
}


const index = require('./routes/index');


app.locals.doitDeconnecter = doitDeconnecter;


// Confirme la connexion du client au broker MQTT.
client.on('connect', function () {
  console.log("MQTT connecté !");
});

client.subscribe('RAM/#');
let dernierModePanneau;
// Synchronise la couleur des lumières Hue avec l'état des alarmes.
function actualiserLumieres(alarmeActive) {

    // Éviter de renvoyer la même commande
    if (dernierEtatLumieres === alarmeActive) return;

    dernierEtatLumieres = alarmeActive;

    if (alarmeActive) {

        // Réinitialise l'état pour permettre un nouvel essai après une erreur.
        lumieresRouges().catch(error => {
            console.error("Erreur Hue :", error);
            dernierEtatLumieres = null;
        });

    } else {

        // Réinitialise l'état pour permettre un nouvel essai après une erreur.
        lumieresVertes().catch(error => {
            console.error("Erreur Hue :", error);
            dernierEtatLumieres = null;
        });

    }
}
const alarmes = {
  ALR_GB_OVF: { etatPi: null, memorisee: false },
  ALR_PB_OVF: { etatPi: null, memorisee: false },
  ALR_GB_NIV_MAX: { etatPi: null, memorisee: false },
  ALR_PB_NIV_MAX: { etatPi: null, memorisee: false },
  ALR_CNX_BAL: { etatPi: null, memorisee: false },
  ALR_CNX_POW: { etatPi: null, memorisee: false }
};
let dernierEtatPopup = "";
const alarmesCritiques = [
    "ALR_GB_OVF",
    "ALR_PB_OVF"
];
// Prépare et diffuse l'état des alarmes et les messages de notification.
function actualiserPopup(socket = null) {

    const alarmesActives = Object.entries(alarmes)
        // Garde les alarmes actuellement mémorisées.
        .filter(([capteur, alarme]) => alarme.memorisee)
        // Extrait les identifiants des alarmes actives.
        .map(([capteur, alarme]) => capteur);

    const messages = {
        ALR_GB_OVF: "Débordement du gros bassin !",
        ALR_PB_OVF: "Débordement du petit bassin !",
        ALR_GB_NIV_MAX: "Niveau maximal du gros bassin !",
        ALR_PB_NIV_MAX: "Niveau maximal du petit bassin !",
        ALR_CNX_BAL: "Perte de connexion avec la balance !",
        ALR_CNX_POW: "Perte de connexion avec le PowerMeter !"
    };

const data = {
    active: alarmesActives.length > 0,
    popup: alarmeCritiqueActive(),

    titre: "ALARME CRITIQUE",

    message: alarmesActives
        // Convertit les alarmes actives en messages lisibles.
        .map(capteur => messages[capteur])
        .join(" | "),

        // Ne conserve que les messages des alarmes critiques.
    messageCritique: alarmesActives
        .filter(capteur => alarmesCritiques.includes(capteur))
        // Convertit les alarmes critiques en messages lisibles.
        .map(capteur => messages[capteur])
        .join(" | "),

        // Ne conserve que les messages des alarmes non critiques.
    messageMineur: alarmesActives
        .filter(capteur => !alarmesCritiques.includes(capteur))
        // Convertit les alarmes mineures en messages lisibles.
        .map(capteur => messages[capteur])
        .join(" | "),

    page: "/alarmes"
};
actualiserLumieres(data.active);
    const nouvelEtat = JSON.stringify(data);

    // Envoyer les informations selon l'utilisateur connecté
    // Envoie l'état courant à un socket avec ses droits de déconnexion.
    function envoyerAlarme(clientSocket) {

        const utilisateur =
            clientSocket.request.session?.user;

        clientSocket.emit("alarme", {
            ...data,
            deconnexion: doitDeconnecter(utilisateur)
        });
    }

    // Nouvelle connexion
    if (socket !== null) {
        envoyerAlarme(socket);
        return;
    }

    // Changement d'état d'une alarme
    if (nouvelEtat !== dernierEtatPopup) {

        dernierEtatPopup = nouvelEtat;

        for (const clientSocket of io.sockets.sockets.values()) {
            envoyerAlarme(clientSocket);
        }
    }
}

// Traite les messages MQTT, met à jour les alarmes et relaie les états.
client.on('message', function (topic, message) {
    const [element, gestion, lecture, capteur] = topic.toString().split('/');
    const texte = message.toString().trim();
    const alarme = alarmes[capteur];

    // Filtre des états des actionneurs du panneau
    if (element === 'RAM' &&
        lecture === 'ETATS' &&
        gestion === 'PANNEAU' &&
        (capteur?.startsWith('Valve') || capteur === 'Pompe') &&
        ['ON', 'OFF', '1', '0'].includes(texte)) {

        if (!filtrerMQTT(topic, texte)) return;
    }

    // Gestion des alarmes
    if (element === 'RAM' &&
        gestion === 'ALARMES' &&
        lecture === 'ETATS' &&
        Object.hasOwn(alarmes, capteur)) {

        if (texte !== 'ON' && texte !== 'OFF') return;

        // Filtre des alarmes
        const confirme = filtrerMQTT(topic, texte);

        // Activation immédiate, disparition après 3 confirmations
        if (texte === 'OFF' && !confirme) return;

        if (alarme.etatPi === texte) return;

    // Enregistrer le changement dans SQL
    if (alarme.etatPi !== null || texte === 'ON') {

      connection.query(
        'INSERT INTO journal (alarme, valeur) VALUES (?, ?)',
        [capteur, texte],
        // Signale les erreurs lors de l'ajout au journal.
        (error) => {
          if (error) {
            console.error("Erreur journal :", error);
          }
        }
      );

    }


    alarme.etatPi = texte;
    alarme.memorisee = (texte === 'ON');

    io.emit('ALARMES', {
      capteur,
      texte: alarme.memorisee ? 'ON' : 'OFF'
    });

    actualiserPopup();

    return;
  }



  if (element === 'RAM' && lecture === 'ETATS') {

     enregistrerMesure(gestion, capteur, texte);
    if (gestion === 'PANNEAU' && capteur === 'Mode') {
      dernierModePanneau = texte;
    }
        io.emit(gestion, { capteur, texte });
  }

  console.log(element, gestion, lecture, capteur);
});
// Autorise le socket uniquement si sa session et son onglet sont valides.
io.use((socket, next) => {

    const user = socket.request.session?.user;
    const onglet = socket.handshake.auth?.onglet;

    // Autoriser la réception des alarmes
    // sur la page de connexion
    if (!user) {
        return next();
    }

    if (typeof onglet !== 'string' || !onglet) {

        return next(new Error('SESSION_INVALIDE'));
    }

    const resultat = sessionsActives.connecterSocket(
        user.login,
        user.token,
        socket.id,
        onglet
    );

    if (resultat !== 'OK') {

        return next(new Error(resultat));
    }

    next();
});

// Initialise un nouveau socket avec l'état actuel des équipements et alarmes.
io.on('connection', function (socket) {

  console.log('Client Web connecté :', socket.id);
  actualiserPopup(socket);
  if (dernierModePanneau !== undefined) {
    socket.emit('PANNEAU', { capteur: 'Mode', texte: dernierModePanneau });
  }
  for (const [capteur, alarme] of Object.entries(alarmes)) {
    socket.emit('ALARMES', {
      capteur,
      texte: alarme.memorisee ? 'ON' : 'OFF'
    });
  }
    // Libère la session active lorsque le socket se déconnecte.
    socket.on('disconnect', () => {

    const user = socket.request.session?.user;

    if (user) {

        sessionsActives.deconnecterSocket(
            user.login,
            user.token,
            socket.id
        );
    }
});

    // Acquitte une alarme inactive pour un utilisateur autorisé.
    socket.on('acquitterAlarme', (capteur) => {
    const utilisateur = socket.request.session?.user;
    if (
    !utilisateur ||
    !sessionsActives.verifierSocket(
        utilisateur.login,
        utilisateur.token,
        socket.id
    )
) {
    return;
}

if (![2, 3].includes(Number(utilisateur.niveau))) {
    return;
}
    if (!Object.hasOwn(alarmes, capteur)) return;

    const alarme = alarmes[capteur];
    if (alarme.etatPi !== 'OFF') return;

    alarme.memorisee = false;
    io.emit('ALARMES', { capteur, texte: 'OFF' });
    actualiserPopup();
  });

    // Valide les droits et publie les commandes reçues du navigateur.
    socket.on('commandeMQTT', function (data) {

        const topic = data?.topic;
    const valeur = String(data?.valeur ?? '').trim();
    const message = data?.message;

    const utilisateur = socket.request.session?.user;

    // Vérifier que la session et le socket sont autorisés
    if (
        !utilisateur ||
        !sessionsActives.verifierSocket(
            utilisateur.login,
            utilisateur.token,
            socket.id
        )
    ) {
        return;
    }

    // Interdire les commandes pendant une alarme critique
    if (doitDeconnecter(utilisateur)) return;

    // Vérification du topic
    if (typeof topic !== 'string') return;

    // Vérifier si la commande est un acquittement
    const estACK = topic.startsWith('RAM/ALARMES/ACK/');
    const capteur = topic.split('/')[3];

    if (estACK) {

      // Vérification de l'utilisateur
      if (!utilisateur) return;

      const niveau = Number(utilisateur.niveau);

      if (niveau !== 2 && niveau !== 3) return;

      // Vérification de l'alarme
      if (!Object.hasOwn(alarmes, capteur)) return;

      if (topic !== `RAM/ALARMES/ACK/${capteur}`) return;

      if (valeur !== '1') return;

      // Vérification du message
      if (typeof message !== 'string' || !message.trim()) return;
    }

    if (!client.connected) {
      console.log('MQTT non connecté');
      return;
    }

    // Publication MQTT comme avant
    // Publie la commande puis journalise les acquittements d'alarme.
    client.publish(topic, valeur, function (err) {

      if (err) {
        console.error('Erreur MQTT :', err);
        return;
      }

      console.log(`MQTT publié : ${topic} = ${valeur}`);

      // Enregistrement SQL uniquement pour les ACK
      if (estACK) {

        connection.query(
          `INSERT INTO journal
                (alarme, valeur, utilisateur, message)
                VALUES (?, ?, ?, ?)`,
          [capteur, 'ACK', utilisateur.login, message.trim()],
            // Confirme l'enregistrement de l'acquittement.
          (error) => {

            if (error) {
              console.error("Erreur journal :", error);
            } else {
              console.log("Acquittement enregistré dans SQL");
            }

          }
        );

      }

    });

  });

});

app.set('view engine', 'ejs');
app.set('views', './views');
app.use(express.static('./public'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Protège une route en vérifiant la session active de l'utilisateur.
function requireAuth(req, res, next) {

    const user = req.session?.user;

    if (
        !user ||
        !sessionsActives.verifier(user.login, user.token)
    ) {

        req.session = null;

        return res.redirect('/connexion');
    }

    next();
}
// Déconnecte l'utilisateur si son niveau l'exige pendant une alarme critique.
app.post('/deconnexionAlarme', (req, res) => {

    const utilisateur = req.session?.user;

    if (!utilisateur) {
        return res.sendStatus(204);
    }

    if (doitDeconnecter(utilisateur)) {

        console.log(
            "Déconnexion automatique :",
            utilisateur.login
        );

        req.session = null;

        return res.sendStatus(204);
    }

    return res.sendStatus(403);
});
app.use('/deconnexion', require('./routes/deconnexion'));
app.use('/connexion', require('./routes/connexion'));

// Redirige vers l'accueil ou la page de connexion selon la session.
app.get('/', (req, res) => {
  if (req.session && req.session.user) {
    return res.redirect('/acceuil');
  }
  return res.redirect('/connexion');
});

app.use('/historique', requireAuth, require('./routes/historique'));

app.use('/chartjs', express.static(
    require('path').join(__dirname, 'node_modules', 'chart.js', 'dist')
));
app.use('/api/recettes', require('./routes/recettes')(client, io));
app.use('/acceuil', requireAuth, require('./routes/index'));
app.use('/journal', requireAuth, require('./routes/journal'));
app.use('/modifier', requireAuth, require('./routes/modifier'));
app.use('/aspirateur', requireAuth, require('./routes/ASPIRATEUR'));
app.use('/balance', requireAuth, require('./routes/BALANCE'));
app.use('/panneau', requireAuth, require('./routes/PANNEAU'));
app.use('/powermeter', requireAuth, require('./routes/POWERMETER'));
app.use('/melangeur', requireAuth, require('./routes/MELANGEUR'));
app.use('/alarmes', requireAuth, require('./routes/ALARMES'));
app.use('/valves', requireAuth, require('./routes/VALVES'));
app.use('/cam', requireAuth, require('./routes/CAM'));

// Affiche la page 404 pour toute adresse sans route correspondante.
app.use((req, res) => res.status(404).render('pages/404', { title: 'Page introuvable' }));
// Affiche la page d'erreur avec les détails autorisés selon l'environnement.
app.use((err, req, res, next) => {
  res.locals.message = err.message;
  res.locals.error = req.app.get('env') === 'development' ? err : {};
  res.status(err.status || 500).render('error');
});
if (require.main === module) {
    // Démarre le serveur et affiche les adresses disponibles sur le réseau.
    server.listen(PORT, '0.0.0.0', () => {
        console.log(`Sur ce PC : http://localhost:${PORT}`);

        const interfaces = os.networkInterfaces();

        for (const adresses of Object.values(interfaces)) {
            for (const adresse of adresses || []) {
                if (adresse.family === 'IPv4' && !adresse.internal) {
                    console.log(`Depuis le réseau : http://${adresse.address}:${PORT}`);
                }
            }
        }
    });
}
module.exports = { app, server, io };
