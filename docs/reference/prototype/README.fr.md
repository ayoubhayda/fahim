# Fahim — application BYD Maroc (Auto Nejma)
Développé par AMX Tech · Un cadeau d’Intlaka

Guide développeur : contenu du code, lancement, et ce qu’il faut pour une vraie mise en production.

---

## 1. Contenu

```
fahim-source/
├── web/
│   ├── index.html          ← l’application complète (un seul fichier : HTML + CSS + JS)
│   ├── demo-offline.html   ← version démo sans serveur (réponses de Fahim préparées)
│   ├── logo-byd.png
│   └── logo-nejma.png
├── server/
│   ├── server.js           ← petit serveur Node : sert l’app et relie Fahim à l’IA
│   ├── package.json
│   └── .env.example
├── docs/
│   └── seagull-2025-specs.txt   ← fiche technique Seagull (aussi intégrée à index.html)
├── README.ar.md
└── README.fr.md
```

## 2. Lancer (5 minutes)

```bash
cd server
cp .env.example .env        # mettre la clé Anthropic dans ANTHROPIC_API_KEY
npm install
node --env-file=.env server.js   # Node 20.6+, sinon exporter les variables
# ouvrir http://localhost:3000
```

- Sans clé, ou avec `window.FAHIM_API = ""` dans le `<head>` de `index.html`, Fahim répond avec les réponses préparées (mode démo).
- La voix utilise la Web Speech API du navigateur : l’écoute marche bien sur Chrome (ordinateur et Android), en HTTPS uniquement.

## 3. Architecture

**Front (`web/index.html`)**, une page sans framework :

| Partie | Rôle |
|---|---|
| `T` | tous les textes en 4 langues : `ar`, `da` (darija), `fr`, `en` |
| `CARS`, `PLACES`, `CITIES`, `SLOTS` | modèles, showrooms et bornes, villes, créneaux |
| `KNOWLEDGE` + `system()` | consignes et connaissances de Fahim (ton, langue, sécurité, réservation, prix, transfert) |
| `TOOLS` | outils que Fahim utilise lui-même (tableau ci-dessous) |
| `ask()` | envoie la conversation à l’IA, exécute les outils, affiche et lit la réponse |
| `backendSample()` | appelle `/api/chat` et gère la boucle tool_use ↔ tool_result |
| `demoBrain()` | réponses préparées du mode démo |
| `browserDictation()` / `speak()` | micro et voix du navigateur |
| `leadScore()`, `track()` | score d’intention d’achat des invités ayant consenti (0–100) |
| `openSheet()` | écran de transfert (4 services : WhatsApp, appel, rappel) |

**Outils de Fahim (`TOOLS`)**

| Outil | Fonction |
|---|---|
| `book_appointment` | réserver entretien / visite / essai |
| `first_free_slot` | premier créneau libre d’un centre |
| `find_charging` | bornes et showrooms les plus proches |
| `get_model_specs` | fiche technique Seagull |
| `show_step` | carte d’étape interactive pour une panne |
| `handoff` | ouvrir le transfert vers un service, avec un résumé en français |
| `update_profile` | enregistrer les infos client et véhicule dites à l’oral |
| `qualify_lead` | budget, horizon d’achat, paiement (invités consentants uniquement) |
| `send_to_sales` | demande de prix / financement / reprise à un conseiller |

**Serveur (`server/server.js`)** : sert `web/` et relaie `POST /api/chat` vers l’API Messages d’Anthropic. La clé reste côté serveur. Limite simple : 30 requêtes / 5 min par IP.

## 4. À remplacer avant la mise en production

1. **Stockage :** tout est dans `localStorage` (utilisateur, rendez-vous, demandes `fahim_leads`, conversations). Prévoir une base (PostgreSQL) et une API : users, bookings, leads, events, consents.
2. **Connexion par téléphone :** code fixe `1234`. Mettre un vrai OTP par SMS avec limite d’essais.
3. **Rendez-vous :** créneaux occupés simulés (`fullSlots`). Brancher l’agenda atelier d’Auto Nejma.
4. **Numéros officiels :** les 4 services et le WhatsApp d’assistance (le lien WhatsApp s’ouvre aujourd’hui sans numéro).
5. **Contenu :** prix et adresses issus de la presse ; à fournir par Auto Nejma. Photos officielles des modèles.
6. **Manuels :** ajouter les manuels officiels (PDF) : découpés dans `KNOWLEDGE` ou via un outil `search_manual` côté serveur.
7. **Entretien :** `SVC_KM = 20000` est un exemple ; à régler par modèle.
8. **Financement :** le taux est saisi par l’utilisateur ; il doit venir du financeur.
9. **Tableau de bord Auto Nejma :** prochaine étape (rendez-vous, prospects, scores, transferts).
10. **Notifications :** confirmations et rappels via WhatsApp Business API / SMS.

## 5. Données personnelles (loi 09-08)

- Deux consentements séparés et horodatés : traitement des données (`consent`) et offres + analyse des intérêts (`offers`, `offersAt`).
- Le score n’est calculé que pour les invités ayant consenti, et n’est jamais montré au client.
- Avant le lancement : déclaration CNDP, politique de confidentialité, lieu d’hébergement, durée de conservation.
- Le diagnostic de Fahim est indicatif ; l’avertissement est visible dans la conversation.

## 6. Stores

Le front peut être emballé avec Capacitor ou une WebView React Native. Ensuite : micro et voix natifs, notifications, Siri Shortcuts / App Intents, commandes Google, CarPlay et Android Auto.

## 7. Sécurité

- Ne jamais mettre la clé API dans le front.
- Restreindre CORS et la taille des requêtes en production ; ajouter une protection anti-abus.
- Tout texte venant de l’IA est échappé avant affichage (déjà en place).
