use("admin");
const appPassword = passwordPrompt("Mot de passe pour app_tickets : ");
const dashboardPassword = passwordPrompt("Mot de passe pour tableau_de_bord : ");
db = db.getSiblingDB("uaz_tickets");

// Vue sans les champs sensibles. Le rôle du tableau de bord ne reçoit aucun accès à users.
try { db.users_public.drop(); } catch (_) {}
db.createView("users_public", "users", [{ $project: { passwordHash: 0 } }]);

db.createRole({
  role: "dashboardReadOnly",
  privileges: [
    { resource: { db: "uaz_tickets", collection: "projects" }, actions: ["find"] },
    { resource: { db: "uaz_tickets", collection: "tickets" }, actions: ["find"] },
    { resource: { db: "uaz_tickets", collection: "comments" }, actions: ["find"] },
    { resource: { db: "uaz_tickets", collection: "users_public" }, actions: ["find"] }
  ],
  roles: []
});
db.createUser({ user: "app_tickets", pwd: appPassword, roles: [{ role: "readWrite", db: "uaz_tickets" }] });
db.createUser({ user: "tableau_de_bord", pwd: dashboardPassword, roles: [{ role: "dashboardReadOnly", db: "uaz_tickets" }] });
print("Comptes créés. tableau_de_bord lit la vue users_public sans passwordHash.");
