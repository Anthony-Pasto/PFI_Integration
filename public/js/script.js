



let dernierEtatLumieres = null;

// Identifiant unique de l'onglet
let onglet = sessionStorage.getItem('identifiantOnglet');

if (!onglet) {

    onglet = Array.from(
        window.crypto.getRandomValues(new Uint32Array(4))
    ).join('-');

    sessionStorage.setItem('identifiantOnglet', onglet);
}

// Connexion Socket.IO
const socket = io({
    auth: {
        onglet: onglet
    }
});


// Gestion des connexions refusées
let tentativesConnexion = 0;

socket.on('connect_error', function (error) {

    console.log("Erreur Socket.IO :", error.message);

    // L'ancien socket peut être en train de se fermer
    // lors d'un changement de page
    if (
        error.message === 'ATTENDRE' &&
        tentativesConnexion < 5
    ) {

        tentativesConnexion++;

        setTimeout(() => {
            socket.connect();
        }, 500);

        return;
    }

    if (
        error.message === 'COMPTE_DEJA_CONNECTE' ||
        error.message === 'ATTENDRE'
    ) {

        socket.disconnect();

        document.body.innerHTML = `
            <main style="text-align: center;">
                <h2>Connexion refusée</h2>

                <div class="erreur-acces">
                    Ce compte est déjà utilisé dans
                    un autre onglet ou navigateur.
                </div>

                <p>Veuillez fermer la session déjà active.</p>

                <button onclick="window.location.reload()">
                    Réessayer
                </button>
            </main>
        `;

        return;
    }

    if (
        error.message === 'SESSION_INVALIDE' &&
        window.location.pathname !== '/connexion'
    ) {

        window.location.replace('/connexion');
    }
});

socket.on('connect', function () {
    tentativesConnexion = 0;
});

socket.on('connect', function() {
    console.log("Socket.IO connecté :", socket.id);
});

function envoyerMQTT(module, capteur, valeur) {
    console.log(`Commande MQTT : RAM/${module}/CMD/${capteur} = ${valeur}`);

    socket.emit('commandeMQTT', {
        topic: `RAM/${module}/CMD/${capteur}`,
        valeur: valeur
    });
}
function envoyerMQTT_ACK( capteur,message) {
    console.log(`Commande MQTT : RAM/ALARMES/ACK/${capteur} = 1`);


    socket.emit('commandeMQTT', {
        topic: `RAM/ALARMES/ACK/${capteur}`,
        valeur: 1,
        message: message
    });
}


let deconnexionObligatoire = false;
let deconnexionEnCours = false;

socket.on("alarme", function (data) {

    const popup = document.getElementById("popup");
    const bandeau = document.getElementById("bandeauAlarme");
    const bouton = document.getElementById("popupRedirection");
    const boutonFermer = document.getElementById("popupFermer");

    const pageActuelle = window.location.pathname.replace(/\/+$/, '');

    const surConnexion = pageActuelle === "/connexion";
    const surAlarmes = pageActuelle === "/alarmes";

    if (!bandeau) return;

    // Page de connexion : toutes les alarmes en bandeau
    if (surConnexion) {

        if (popup) popup.close();

        bandeau.textContent = data.message || "";
        bandeau.hidden = !data.active;

        return;
    }

    if (!popup || !bouton || !boutonFermer) return;

    // Réinitialiser les boutons
    deconnexionObligatoire = false;
    boutonFermer.hidden = false;
    bouton.hidden = false;
    bouton.textContent = "Aller aux alarmes";

    // Aucune alarme active
    if (!data.active) {

        popup.close();
        bandeau.hidden = true;
        return;
    }

    // Alarmes mineures : bandeau pour tous les niveaux

    // Alarmes mineures : bandeau pour tous les niveaux
    bandeau.textContent = data.messageMineur || "";
    bandeau.hidden = !data.messageMineur;

    // Niveau 0 ou 1 avec une alarme critique
    if (data.deconnexion) {

        deconnexionObligatoire = true;

        afficherPopup(
            "ALARME CRITIQUE",
            data.messageCritique +
            "\n\nVous ne possédez pas les autorisations nécessaires." +
            "\nVeuillez demander à une personne autorisée de régler cette alarme.",
            "/connexion"
        );

        bouton.textContent = "Déconnexion";
        boutonFermer.hidden = true;

        bouton.onclick = deconnexionAlarme;

        return;
    }

    // Utilisateur autorisé déjà sur la page ALARMES
    if (surAlarmes) {

        popup.close();
        bandeau.textContent = data.message;
        bandeau.hidden = false;
        return;
    }

    // Utilisateur autorisé avec une alarme critique
    if (data.popup) {

        afficherPopup(
            data.titre,
            data.messageCritique,
            data.page
        );

    } else {

        popup.close();
    }
});
async function deconnexionAlarme() {

    if (deconnexionEnCours) return;

    deconnexionEnCours = true;

    try {

        const reponse = await fetch('/deconnexionAlarme', {
            method: 'POST'
        });

        if (!reponse.ok) {
            throw new Error("Erreur de déconnexion");
        }

        socket.disconnect();

        window.location.replace("/connexion");

    } catch (error) {

        console.error(error);
        alert("Impossible de vous déconnecter.");

        deconnexionEnCours = false;
    }
}

// Affichage de la pop-up
function afficherPopup(titre, message, page) {

    const popup = document.getElementById("popup");

    document.getElementById("popupTitre").textContent = titre;
    document.getElementById("popupMessage").textContent = message;

    document.getElementById("popupRedirection").onclick = function() {
        window.location.href = page;
    };

    if (!popup.open) {
        popup.showModal();
    }
}

// Fermeture de la pop-up
function fermerPopup() {

    if (deconnexionObligatoire) return;

    document.getElementById("popup").close();
}
document.addEventListener("DOMContentLoaded", function () {

    const popup = document.getElementById("popup");

    if (!popup) return;

    popup.addEventListener("cancel", function (event) {

        if (deconnexionObligatoire) {
            event.preventDefault();
        }
    });
});