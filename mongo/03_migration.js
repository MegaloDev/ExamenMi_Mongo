use("uaz_tickets");

// Prérequis : exécuter d'abord le script officiel examen_taches.js.
// Ne lancez jamais ce script si la collection taches n'existe pas.
const sourceCount = db.taches.countDocuments();
if (sourceCount !== 16) {
  throw new Error(`Migration annulée : 16 tâches attendues, ${sourceCount} trouvées. Vérifiez examen_taches.js.`);
}
const owner = db.users.findOne({ email: "user1@example.com" });
if (!owner) throw new Error("Propriétaire user1@example.com introuvable. Exécutez 02_donnees.js.");

const projectResult = db.projects.insertOne({
  nom: "Reprise de l'ancienne application",
  description: "Projet issu de la migration des anciennes tâches.",
  statut: "Actif", ownerId: owner._id, members: [], createdAt: new Date(), updatedAt: new Date()
});
const projectId = projectResult.insertedId;
db.taches.aggregate([
  { $project: {
    _id: 0, projectId: { $literal: projectId }, titre: "$titre",
    description: { $literal: "Reprise de l'ancienne application" },
    statut: { $cond: ["$fait", "Terminé", "À faire"] },
    dateEstimation: { $add: ["$creeLe", 14 * 24 * 3600 * 1000] },
    creePar: { $literal: owner._id }, assignees: { $literal: [] },
    createdAt: "$creeLe", updatedAt: new Date()
  } },
  { $merge: { into: "tickets", whenMatched: "fail", whenNotMatched: "insert" } }
]);
const migrated = db.tickets.countDocuments({ projectId });
print(`Tickets migrés : ${migrated}`);
if (migrated !== 16) {
  db.projects.deleteOne({ _id: projectId });
  db.tickets.deleteMany({ projectId });
  throw new Error("16 tickets non vérifiés : la collection taches n'est PAS renommée.");
}
db.taches.renameCollection("taches_archive");
print("Migration validée : taches renommée en taches_archive.");
