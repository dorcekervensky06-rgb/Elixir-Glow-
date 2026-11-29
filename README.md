# Elixir Glow Bijoux

Boutique responsive de bijoux Femme & Homme, en français.

## Fonctionnalités présentes
- Catalogue, recherche et filtres Femme/Homme
- Panier et formulaire de commande
- Numéro de commande automatique
- Fiche de commande imprimable
- Tableau de bord local : produits, stock, commandes et statuts
- Export CSV des commandes

## Publication GitHub Pages
Le workflow `.github/workflows/pages.yml` publie le site à chaque push sur `main`.
Dans GitHub : **Settings → Pages → Build and deployment → Source → GitHub Actions**.
Après le premier déploiement, l'adresse sera affichée dans **Actions** ou **Settings → Pages**.

## Limites actuelles à régler avant une vraie exploitation
Les produits et commandes sont actuellement enregistrés dans le stockage local du navigateur. Ils ne sont donc pas synchronisés entre appareils et une commande passée sur le téléphone d'un client n'apparaît pas automatiquement dans le tableau de bord du vendeur.
Le mot de passe administrateur actuel est un code de démonstration côté navigateur : il ne constitue pas une sécurité réelle.
Aucun paiement en ligne n'est activé.

## Prochaine étape
Connecter une base de données distante avec des règles d'accès (par exemple Supabase) et une authentification administrateur. Ne jamais placer de clé secrète/service-role dans le code public.
