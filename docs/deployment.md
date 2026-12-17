# Déploiement sur GitHub Pages et domaine clem-hub.fr

État constaté le 17 décembre 2026 : le dépôt `ClemNTTS/clem-hub` existe et est vide, GitHub Pages n'y est pas activé, `clem-hub.fr` pointe vers `217.160.0.69` (pas GitHub) et `www.clem-hub.fr` n'existe pas.

## 1. Première mise en ligne

1. Pousser le code sur `main`.
2. Dépôt → **Settings → Pages → Build and deployment → Source : GitHub Actions**.
3. Le workflow **Deploy** se lance au push. Sinon : **Actions → Deploy → Run workflow**.

Avec un déploiement par GitHub Actions, le fichier `CNAME` est ignoré : le domaine se règle dans les paramètres, il n'y a donc pas de `CNAME` dans ce dépôt.

## 2. Vérifier le domaine (recommandé, avant le DNS)

Profil GitHub → **Settings → Pages → Add a domain** → `clem-hub.fr`. GitHub fournit un enregistrement `TXT` à créer chez le registraire. Cela empêche un autre compte de s'approprier le domaine.

## 3. DNS

Chez le gestionnaire de la zone. **Vérifier les enregistrements existants avant d'en supprimer** : ne retirer que les `A` / `AAAA` de l'apex qui pointent ailleurs, et garder les `MX` et `TXT` (messagerie).

| Type | Nom | Valeur |
| --- | --- | --- |
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| AAAA | `@` | `2606:50c0:8000::153` |
| AAAA | `@` | `2606:50c0:8001::153` |
| AAAA | `@` | `2606:50c0:8002::153` |
| AAAA | `@` | `2606:50c0:8003::153` |
| CNAME | `www` | `clemntts.github.io` |

Adresses relevées dans la documentation officielle GitHub le 17 décembre 2026. Les revérifier au moment de la configuration : [Managing a custom domain](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).

## 4. Associer le domaine et activer HTTPS

1. Dépôt → **Settings → Pages → Custom domain** → `clem-hub.fr` → Save.
2. Attendre « DNS check successful » (la propagation peut prendre jusqu'à 24 h).
3. Cocher **Enforce HTTPS** dès que la case est disponible. Le certificat est émis automatiquement ; cela peut prendre jusqu'à une heure.

Avec l'apex en domaine personnalisé et le `CNAME` `www`, GitHub redirige `www.clem-hub.fr` vers `clem-hub.fr`.

Contrôle :

```bash
nslookup clem-hub.fr
curl -I https://clem-hub.fr
curl -I https://www.clem-hub.fr   # doit rediriger vers l'apex
```

## 5. Prévisualiser sous un sous-chemin

Avant de brancher le domaine, le site peut vivre sur `https://clemntts.github.io/clem-hub/`. Ajouter ces variables à l'étape Build de `deploy.yml` :

```yaml
env:
  SITE_URL: https://clemntts.github.io
  BASE_PATH: /clem-hub/
```

Les retirer en passant au domaine. Les tests e2e supposent une base `/`.

## 6. Déclencher une synchronisation

- Automatique : chaque jour, et à chaque push sur `main`.
- Manuelle : **Actions → Deploy → Run workflow**, ou `gh workflow run deploy.yml`.
- Depuis un autre dépôt : `repository_dispatch` de type `portfolio-refresh` (voir [github-sync.md](github-sync.md)).

## 7. Revenir à une version précédente

- Le plus simple : `git revert <commit>` puis push. Le workflow redéploie.
- Sans toucher au code : **Actions → Deploy**, ouvrir une exécution antérieure réussie → **Re-run all jobs**. Attention, la synchronisation est rejouée : le catalogue sera celui du jour, pas celui d'alors.

## Sécurité du pipeline

- Permissions par défaut en lecture seule ; seul le job `deploy` a `pages: write` et `id-token: write`.
- Les pull requests passent par `ci.yml` : aucun secret, aucun déploiement, aucun appel authentifié.
- La synchronisation n'utilise que le jeton automatique du workflow, pour lire des dépôts publics. Aucun jeton personnel n'est nécessaire.
