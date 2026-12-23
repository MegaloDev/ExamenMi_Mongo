use("uaz_tickets");
db.users.deleteMany({});
db.projects.deleteMany({});
db.tickets.deleteMany({});
db.comments.deleteMany({});
db.password_reset_tokens.deleteMany({});

const bcryptNote = "Les mots de passe de démonstration sont hachés avec bcrypt dans l'application.";
const users = [];
for (let i = 1; i <= 7; i++) users.push({
  nom: ["Rakoto", "Rabe", "Andria", "Randria", "Rasoa", "Raja", "Solo"][i-1],
  prenom: ["Mika", "Lina", "Tiana", "Hery", "Fara", "Noro", "Koto"][i-1],
  email: `user${i}@example.com`, telephone: `+26134000000${i}`,
  passwordHash: "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy", createdAt: new Date(), updatedAt: new Date()
});
db.users.insertMany(users);
const U = db.users.find().sort({ email: 1 }).toArray();
const projects = [
  { nom: "Portail étudiant", description: "Amélioration du portail.", statut: "Actif", ownerId: U[0]._id,
    members: [{ userId: U[1]._id, role: "administrateur" }, { userId: U[2]._id, role: "membre" }, { userId: U[3]._id, role: "membre" }], createdAt: new Date(), updatedAt: new Date() },
  { nom: "Infrastructure réseau", description: "Maintenance réseau.", statut: "Inactif", ownerId: U[1]._id,
    members: [{ userId: U[2]._id, role: "administrateur" }, { userId: U[4]._id, role: "membre" }], createdAt: new Date(), updatedAt: new Date() },
  { nom: "Ancien intranet", description: "Projet archivé.", statut: "Archivé", ownerId: U[2]._id,
    members: [{ userId: U[3]._id, role: "membre" }], createdAt: new Date(), updatedAt: new Date() }
];
db.projects.insertMany(projects);
const P = db.projects.find().sort({ nom: 1 }).toArray();
const statuses = ["À faire", "En cours", "En validation", "Terminé"];
const tickets = [];
for (let i = 0; i < 20; i++) {
  const p = P[i % 2];
  const created = new Date(Date.now() - (i + 2) * 86400000);
  tickets.push({
    projectId: p._id, titre: `Ticket de démonstration ${i + 1}`,
    description: `Description détaillée du ticket ${i + 1}.`,
    statut: statuses[i % 4],
    dateEstimation: i < 3 ? new Date(Date.now() - (i + 1) * 86400000) : new Date(Date.now() + (i + 5) * 86400000),
    creePar: p.ownerId, assignees: i === 0 ? [] : [p.ownerId],
    createdAt: created, updatedAt: new Date()
  });
}
db.tickets.insertMany(tickets);
const T = db.tickets.find().toArray();
const comments = [];
for (let i = 0; i < 30; i++) comments.push({
  ticketId: T[i % T.length]._id, auteurId: U[i % 6]._id,
  contenu: `Commentaire de démonstration numéro ${i + 1}.`,
  createdAt: new Date(Date.now() - (30 - i) * 3600000), updatedAt: new Date()
});
db.comments.insertMany(comments);
printjson({
  users: db.users.countDocuments(), projects: db.projects.countDocuments(),
  tickets: db.tickets.countDocuments(), comments: db.comments.countDocuments(),
  archivedProjects: db.projects.countDocuments({ statut: "Archivé" }),
  unassignedTickets: db.tickets.countDocuments({ assignees: { $size: 0 } }),
  overdueTickets: db.tickets.countDocuments({ statut: { $ne: "Terminé" }, dateEstimation: { $lt: new Date() } })
});
print("Comptes de test : user1@example.com à user7@example.com ; mot de passe commun : password.");
print("Ces comptes sont réservés à la démonstration locale : changez les mots de passe avant tout déploiement.");
