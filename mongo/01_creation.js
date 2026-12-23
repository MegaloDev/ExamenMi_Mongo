use("uaz_tickets");

const objectId = { bsonType: "objectId" };
const date = { bsonType: "date" };
const email = { bsonType: "string", pattern: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$" };
const phone = { bsonType: "string", pattern: "^[+0-9() .-]{6,20}$" };

function create(name, schema) {
  if (db.getCollectionNames().includes(name)) db.getCollection(name).drop();
  db.createCollection(name, { validator: { $jsonSchema: schema }, validationLevel: "strict", validationAction: "error" });
  print(`Collection créée : ${name}`);
}

create("users", {
  bsonType: "object", required: ["nom", "prenom", "email", "passwordHash", "createdAt"],
  properties: {
    nom: { bsonType: "string", minLength: 1 }, prenom: { bsonType: "string", minLength: 1 },
    email, telephone: phone, passwordHash: { bsonType: "string" }, createdAt: date, updatedAt: date
  }
});
create("projects", {
  bsonType: "object", required: ["nom", "statut", "ownerId", "members", "createdAt"],
  properties: {
    nom: { bsonType: "string", minLength: 1 }, description: { bsonType: "string" },
    statut: { enum: ["Actif", "Inactif", "Archivé"] }, ownerId: objectId,
    members: { bsonType: "array", items: { bsonType: "object", required: ["userId", "role"],
      properties: { userId: objectId, role: { enum: ["administrateur", "membre"] }, addedAt: date } } },
    createdAt: date, updatedAt: date
  }
});
create("tickets", {
  bsonType: "object", required: ["projectId", "titre", "statut", "dateEstimation", "creePar", "assignees", "createdAt"],
  properties: {
    projectId: objectId, titre: { bsonType: "string", minLength: 1 }, description: { bsonType: "string" },
    statut: { enum: ["À faire", "En cours", "En validation", "Terminé"] },
    dateEstimation: date, creePar: objectId, assignees: { bsonType: "array", items: objectId },
    createdAt: date, updatedAt: date
  }
});
create("comments", {
  bsonType: "object", required: ["ticketId", "auteurId", "contenu", "createdAt"],
  properties: { ticketId: objectId, auteurId: objectId, contenu: { bsonType: "string", minLength: 1 }, createdAt: date, updatedAt: date }
});
create("password_reset_tokens", {
  bsonType: "object", required: ["userId", "tokenHash", "createdAt", "expiresAt", "used"],
  properties: { userId: objectId, tokenHash: { bsonType: "string" }, createdAt: date, expiresAt: date, used: { bsonType: "bool" } }
});

db.users.createIndex({ email: 1 }, { unique: true });
print("Index unique email créé.");

// Preuves : ces insertions doivent échouer (code 121).
for (const [name, doc] of [
  ["users", { nom: "Test", prenom: "Invalide", email: "pas-un-email", passwordHash: "x", createdAt: new Date() }],
  ["projects", { nom: "Projet invalide", statut: "Fantôme", ownerId: ObjectId(), members: [], createdAt: new Date() }],
  ["tickets", { projectId: "pas-objectid", titre: "Ticket invalide", statut: "À faire", dateEstimation: new Date(), creePar: ObjectId(), assignees: [], createdAt: new Date() }],
  ["comments", { ticketId: ObjectId(), auteurId: ObjectId(), contenu: 123, createdAt: new Date() }]
]) {
  try { db.getCollection(name).insertOne(doc); print(`ERREUR : validation non déclenchée pour ${name}`); }
  catch (e) { print(`Refus attendu ${name} : code=${e.code} ; ${e.message.split("\\n")[0]}`); }
}
