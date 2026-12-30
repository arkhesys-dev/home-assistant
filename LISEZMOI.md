# Home Assistant hems

L'intégration Home Assistant d'Arkhesys et l'installation type de la box des sites (Raspberry Pi 4, D-2026-017),
avec le même cycle de mise à jour que les firmwares (D-2026-043, D-2026-075). Venus de `Regulation/09-HomeAssistant`
le 2026-12-04, avec leur historique depuis le 2026-09-28. Home Assistant est l'interface du client et ne décide rien
(D-2026-017, D-2026-021). Son architecture reste dans `Regulation/09-HomeAssistant/architecture-home-assistant.md`,
la table de registres dans `Regulation/00-Systeme/table-registres-canonique.md`. Les chemins `00-Systeme/...` et
`architecture-systeme.md` cités dans les fichiers renvoient à `Regulation`.

| Dossier ou fichier | Contenu |
|---|---|
| `client-controleur/` | client Modbus TCP de la table du central (§6 de la table canonique) |
| `client-maker/` | clients du mode maker, passerelle lue directement, banc SHT20 |
| `banc/hems.yaml` | configuration hems en service sur le banc, chargée comme paquet Home Assistant (`packages/hems.yaml`) |
| `ux/` | maquette de l'interface du client |
| `nomenclature-home-assistant.md` | matériel de la box, à reprendre pour le Raspberry Pi 4 (commande « Installation type ») |

Aucun secret ni aucune donnée de client dans ce dépôt.
