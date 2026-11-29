# Elixir Glow — Google Sheets backend

Le fichier Code.gs contient le backend Google Apps Script prévu pour le classeur :
https://docs.google.com/spreadsheets/d/1NQtPyzoJanUgMKoouFjVO7ncQ4jC5If7m4ZG_akRvCs/edit

## Installation manuelle requise par le propriétaire du classeur

1. Ouvrir le classeur Google Sheets.
2. Aller dans Extensions → Apps Script.
3. Remplacer le contenu de Code.gs par le contenu du fichier de ce dossier.
4. Enregistrer, puis exécuter setupElixirGlow depuis l'éditeur Apps Script.
5. Autoriser le script à gérer le classeur. Lors de l'exécution, créer un code administrateur long (au moins 12 caractères) et le conserver en lieu sûr. Ne pas le publier dans le dépôt ni le partager dans le chat.
6. Dans Déployer → Nouveau déploiement → Application Web, choisir Exécuter en tant que : Moi et définir l'accès selon le besoin de l'API publique. Le catalogue et la création de commande sont publics; les actions administrateur exigent le code administrateur.
7. Copier l'URL de l'application Web /exec et la fournir pour connecter le frontend.

## API

- GET ?action=getProducts : catalogue public.
- GET ?action=getOrders&token=... : commandes (admin).
- GET ?action=getStock&token=... : stock (admin).
- GET ?action=getSales&token=... : ventes (admin).
- POST JSON avec action=createOrder et order : commande client.
- POST JSON avec action=addProduct|updateProduct|deleteProduct|updateOrderStatus, token et les champs correspondants : actions admin.

Pour les requêtes POST depuis un navigateur, utiliser Content-Type: text/plain;charset=utf-8 afin d'éviter une requête CORS preflight non prise en charge par Apps Script.

## Important

Le script crée les onglets manquants et ajoute les en-têtes uniquement si l'onglet est vide. Il ne supprime pas les données existantes. Le backend n'est pas actif tant qu'il n'a pas été copié et déployé depuis le compte Google propriétaire. Le frontend GitHub Pages doit ensuite être connecté à l'URL /exec et adapté pour demander le code administrateur au propriétaire.
