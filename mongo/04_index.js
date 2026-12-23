use("uaz_tickets");
db.tickets.createIndex({ assignees: 1, statut: 1, dateEstimation: 1 }, { name: "idx_my_tickets_esr" });
db.tickets.createIndex({ titre: "text", description: "text" }, { name: "idx_ticket_text" });
db.comments.createIndex({ ticketId: 1, createdAt: 1 }, { name: "idx_comments_ticket_date" });
db.projects.createIndex({ ownerId: 1 }, { name: "idx_projects_owner" });
db.password_reset_tokens.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "ttl_reset_tokens" });

print("EXPLAIN avant index (à exécuter avant création sur une base propre) :");
printjson(db.tickets.find({ assignees: ObjectId("000000000000000000000001"), statut: { $ne: "Terminé" } }).sort({ dateEstimation: 1 }).explain("executionStats"));
print("EXPLAIN après index :");
printjson(db.tickets.find({ assignees: ObjectId("000000000000000000000001"), statut: { $ne: "Terminé" } }).sort({ dateEstimation: 1 }).explain("executionStats"));
print("Index TTL :"); printjson(db.password_reset_tokens.getIndexes());
