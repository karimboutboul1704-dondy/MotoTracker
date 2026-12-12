# 🏍️ Suzuki GSX-8S Telemetry (PWA)

Application Web Progressive (PWA) hors-ligne dédiée au suivi kilométrique, carburant et entretien courant pour **Suzuki GSX-8S** (thème Team Suzuki).

## Fonctionnalités
- **Suivi kilométrique :** Mise à jour rapide de l'odomètre à tout moment ou lors d'un plein.
- **Carburant & Coûts :** Calcul automatique de la consommation moyenne (`L/100 km`), de la consommation sur le dernier plein complet et du coût carburant au kilomètre (`€/km`).
- **Alertes visuelles d'entretien :**
  - Graissage / tension de chaîne tous les **500 km**.
  - Vérification de la pression des pneus toutes les **2 semaines (14 jours)**.
- **100 % Hors-ligne & Local :** Données stockées dans le navigateur (`localStorage`) avec fonction d'**export / import JSON** pour sauvegarder ou transférer l'historique.

## Structure du projet
```text
gsx8s-tracker/
├── index.html      # Interface principale
├── style.css       # Thème sombre Team Suzuki
├── app.js          # Logique métier, calculs et sauvegarde JSON
├── manifest.json   # Métadonnées PWA
└── sw.js           # Service Worker (cache hors-ligne)
