<!--- @file README.md
@author Anthony
@date 2026-12-15
@brief Présente le tableau de contrôle, ses prérequis, son installation et son utilisation.
-->

# PFI - Tableau de contrôle industriel

Application web Node.js permettant de visualiser les états des équipements et d'envoyer des commandes MQTT.

## Technologies

- Node.js
- Express 5
- EJS
- Socket.IO
- MQTT
- MySQL
- cookie-session

## Prérequis

- Node.js installé
- Un courtier MQTT accessible sur `mqtt://127.0.0.1:1883`
- MariaDB avec une base de données nommée `PaysG20`

Les paramètres de la base sont centralisés dans `models/database.js` :

- Hôte : `localhost`
- Utilisateur : `root`
- Mot de passe : `root`
- Base de données : `PaysG20`

## Installation

```bash
npm install
```

## Démarrage

```bash
npm start
```

L'application est disponible à l'adresse :

<http://localhost:3000>

Pour y accéder depuis un autre ordinateur du même réseau :

1. Démarrez l'application sur le PC serveur avec `npm start`.
2. Repérez l'adresse « Depuis le réseau » affichée dans le terminal, ou trouvez l'adresse IPv4 du PC avec `ipconfig`.
3. Sur l'autre ordinateur, ouvrez `http://ADRESSE-IP-DU-PC:3000`.

Si la page ne s'ouvre pas, autorisez Node.js ou le port TCP `3000` dans le pare-feu Windows pour les réseaux privés. Ne configurez pas de redirection de port sur le routeur pour rendre cette application accessible depuis Internet.

## Pages disponibles

- `/` - Tableau de bord
- `/aspirateur` - Aspirateur
- `/balance` - Balance
- `/panneau` - Panneau
- `/powermeter` - Power Meter
- `/melangeur` - Mélangeur
- `/alarmes` - Alarmes
- `/valves` - Valves

## Communication MQTT

Le serveur s'abonne aux sujets commençant par `RAM/#`.

Les sujets des états doivent respecter la structure :

```text
RAM/<module>/ETATS/<capteur>
```

Les commandes envoyées depuis le navigateur sont publiées avec le format :

```text
RAM/<module>/CMD/<capteur>
```

## Structure du projet

```text
app.js              Configuration du serveur Express, Socket.IO, MQTT et MySQL
routes/             Définitions des routes
views/pages/        Pages EJS
views/partials/     En-tête, pied de page et éléments communs
public/css/         Feuilles de style
public/js/          Scripts côté navigateur
public/images/      Images
```



