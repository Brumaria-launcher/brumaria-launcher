# Code signing policy

Free code signing provided by [SignPath.io](https://signpath.io), certificate by [SignPath Foundation](https://signpath.org).

## What is signed
Only the Windows installer of **Brumaria Launcher** (`Brumaria-Launcher-setup-<version>.exe`), built from this
repository by the GitHub Actions workflow [`.github/workflows/windows-signe.yml`](.github/workflows/windows-signe.yml).
Nothing built outside that workflow is signed.

## Team roles
- **Committers and reviewers:** members of the GitHub organization [Brumaria-launcher](https://github.com/orgs/Brumaria-launcher/people).
  Every change from someone outside the organization is reviewed by a member before it is merged.
- **Approvers:** owners of the organization [Brumaria-launcher](https://github.com/orgs/Brumaria-launcher/people).
  Every signing request is approved manually by an approver.

## Privacy policy
This program will not transfer any information to other networked systems unless specifically requested by the user
or the person installing or operating it. To do what the user asks, it connects to:
- Microsoft and Xbox Live, to sign in with the user's Microsoft account;
- Mojang / Minecraft services, to download the game and check the account;
- `brumaria.fr`, to download the game files, mods and news;
- GitHub, to check for launcher updates;
- Discord (only if Discord is running), to show the game being played.
Account tokens are stored only on the user's computer.

---

# Politique de signature (français)
Signature de code gratuite fournie par SignPath.io, certificat de la SignPath Foundation. Seul l'installeur Windows
fabriqué par le workflow GitHub de ce dépôt est signé, après une approbation manuelle. Le launcher ne se connecte
qu'aux services nécessaires (Microsoft, Mojang, brumaria.fr, GitHub pour les mises à jour, Discord s'il est ouvert) ;
les jetons de connexion restent sur l'ordinateur du joueur.
