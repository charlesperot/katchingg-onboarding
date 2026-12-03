# Katchingg — Onboarding clients

Parcours d'onboarding en étapes pour les nouveaux clients de l'agence, et dashboard interne pour suivre chaque onboarding.

## Côté client (`/`)

Un parcours en 6 étapes (~5 min), avec un brouillon sauvegardé dans le navigateur au fur et à mesure :

1. **Contact** : marque, interlocuteur, email, site.
2. **Société & facturation** : à qui on envoie nos factures. Raison sociale, adresse, pays, n° de TVA intracom (format vérifié, recommandé hors France pour l'autoliquidation), SIREN/SIRET, email d'envoi des factures, contact compta.
3. **Shopify** : domaine `.myshopify.com` (on accepte aussi l'URL de l'admin, normalisée automatiquement) et **code collaborateur** à 4 chiffres. Un guide indique où le trouver. On peut aussi choisir « plus tard ».
4. **Google Ads**
   - *Compte existant* : numéro client (formaté `123-456-7890`). Une invitation part depuis le MCC.
   - *Pas de compte* : raison sociale et **pays de la société qui paie** (pré-remplis depuis l'étape facturation ; la devise suit le pays, avec une alerte si elle ne correspond pas), fuseau horaire et email admin. Le client est prévenu que la devise et le fuseau ne pourront plus être modifiés.
5. **ROAS** : ROAS breakeven et ROAS cible (optionnel), ou « je ne sais pas ».
6. **Créas** : un ou plusieurs liens. L'outil est reconnu automatiquement (Drive, Frame.io, Dropbox, Notion…), avec une alerte pour les liens WeTransfer qui expirent. Le client confirme le partage et peut laisser des notes de marque.

Après l'envoi, le client arrive sur une **page de suivi personnelle** (`/o/<id>?t=<token>`). Elle liste les actions qui restent de son côté (accepter l'accès Shopify, accepter l'invitation MCC, ajouter la facturation…). Le client peut **revenir compléter** ses réponses depuis cette page.

## Côté agence (`/admin`, protégé par mot de passe)

- Une fiche par client, avec une checklist Facturation / Shopify / Google Ads / ROAS / Créas. Statuts : *À faire*, *En cours*, *Attente client*, *Fait*, *Erreur*.
- Filtres : action agence, attente client, terminés.
- Pour chaque tâche : les infos à copier en un clic (domaine, code, ID, devise…) et la marche à suivre.
- Notes internes, lien de suivi client à copier.
- **Google Ads automatisé** si l'API est configurée : à la soumission, le MCC envoie l'invitation (compte existant) ou crée le compte avec la bonne devise et le bon fuseau, puis invite le client en admin. En cas d'échec, un bouton permet de relancer l'action.
- **Notification Slack** à chaque onboarding soumis ou modifié.

> Shopify n'expose pas d'API pour les demandes d'accès collaborateur : la demande se fait depuis le Partner Dashboard, et la fiche donne le domaine et le code prêts à coller.

## Lancer en local

```bash
npm install
cp .env.example .env.local   # mettre au moins ADMIN_PASSWORD
npm run dev
```

- Formulaire : http://localhost:3000
- Dashboard : http://localhost:3000/admin (n'importe quel identifiant + `ADMIN_PASSWORD`)

Sans configuration, les données sont écrites dans `data/onboardings.json`.

## Déploiement (Vercel recommandé)

1. Importer le repo dans Vercel.
2. Créer une base **Upstash Redis** (intégration Vercel) : `UPSTASH_REDIS_REST_URL` et `UPSTASH_REDIS_REST_TOKEN`. Elle est obligatoire en prod, car le fichier local n'est pas persistant sur Vercel.
3. Renseigner `ADMIN_PASSWORD`, `APP_URL`, `NEXT_PUBLIC_CREAS_SHARE_EMAIL` et éventuellement `SLACK_WEBHOOK_URL`.
4. Optionnel, **Google Ads API** : `GOOGLE_ADS_DEVELOPER_TOKEN` (token de développeur du MCC, accès *Basic* minimum pour toucher des comptes réels), `GOOGLE_ADS_MCC_ID`, et un client OAuth (`CLIENT_ID` / `CLIENT_SECRET`) avec le `REFRESH_TOKEN` d'un utilisateur admin du MCC.

Toutes les variables sont documentées dans `.env.example`.

## Stack

Next.js 16 (App Router), React 19, TypeScript, CSS simple. Aucune dépendance runtime en dehors de Next.

| Chemin | Rôle |
| --- | --- |
| `app/Wizard.tsx` | Parcours client |
| `app/o/[id]/` | Page de suivi client |
| `app/admin/` | Dashboard agence |
| `app/api/` | Création / mise à jour / actions admin |
| `lib/google-ads.ts` | Invitation MCC et création de compte via l'API Google Ads (REST) |
| `lib/store.ts` | Stockage (Upstash Redis ou fichier JSON) |
| `lib/validation.ts` | Validation et normalisation des champs |
| `proxy.ts` | Basic auth sur `/admin` et `/api/admin` |
