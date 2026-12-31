# Site de mariage — Valentine & Jean-Baptiste

Site statique (HTML / CSS / JS), une seule page, thème classique + easter egg « T’y es fada ? » (thème OM).

```
public/            site déployé (Firebase Hosting)
  index.html
  css/style.css
  js/config.js     <- URL du backend RSVP, lien de la cagnotte
  js/main.js
apps-script/Code.gs  backend RSVP (Google Apps Script + Google Sheet)
mockups/, joke/      maquettes (non déployées)
```

## Tester en local
```
cd public && python3 -m http.server 8765   # http://localhost:8765  (ajouter ?om pour le thème OM)
```
Sans `rsvpEndpoint`, le formulaire fonctionne en mode démo (rien n’est envoyé).

## Brancher le RSVP
1. Créer un Google Sheet « RSVP Mariage ».
2. Extensions → Apps Script, coller `apps-script/Code.gs`, renseigner `SITE_URL` (et optionnellement `REPLY_TO`, `NOTIFY`).
3. Exécuter `setup` une fois (autoriser). Les onglets « Réponses » et « Synthèse » sont créés.
4. Déployer → Nouveau déploiement → Application Web → Exécuter en tant que « moi », accès « Tout le monde ».
5. Copier l’URL `/exec` dans `public/js/config.js` (`rsvpEndpoint`).
6. Après chaque modification du script : Déployer → Gérer les déploiements → nouvelle version.

Export Excel : Fichier → Télécharger → .xlsx.

## Déployer
Hébergement : Firebase Hosting, projet GCP `goupil-apps`, site `mariage-jibouvalou` → https://mariage-jibouvalou.web.app

```
npm i -g firebase-tools && firebase login
firebase deploy --only hosting
```
Le site cible est défini dans `.firebaserc` (`mariage-jibouvalou`). Alerte de budget : 2 €/mois sur le projet (console Facturation).
