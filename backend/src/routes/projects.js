const router = require('express').Router();
const { ObjectId } = require('mongodb');
const { getDB } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { projectRole, canManageProject } = require('../utils/access');
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const projects = await getDB().collection('projects').find({
      $or: [{ ownerId: req.user.id }, { members: { $elemMatch: { userId: req.user.id } } }]
    }).sort({ createdAt: -1 }).toArray();
    res.json(projects);
  } catch (e) { next(e); }
});

router.post('/', async (req, res, next) => {
  try {
    const nom = typeof req.body.nom === 'string' ? req.body.nom.trim() : '';
    if (!nom) return res.status(400).json({ message: 'Le nom du projet est obligatoire.' });
    const now = new Date();
    const r = await getDB().collection('projects').insertOne({
      nom, description: req.body.description || '', statut: 'Actif',
      ownerId: req.user.id, members: [], createdAt: now, updatedAt: now
    });
    res.status(201).json({ _id: r.insertedId, nom, statut: 'Actif' });
  } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'ID invalide.' });
    const { project } = await projectRole(getDB(), req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Projet introuvable ou accès refusé.' });
    res.json(project);
  } catch (e) { next(e); }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'ID invalide.' });
    const db = getDB();
    const r = await db.collection('projects').updateOne({
      _id: new ObjectId(req.params.id),
      $or: [{ ownerId: req.user.id }, { members: { $elemMatch: { userId: req.user.id, role: 'administrateur' } } }]
    }, { $set: { nom: String(req.body.nom || '').trim(), description: String(req.body.description || ''), statut: req.body.statut, updatedAt: new Date() } });
    if (!r.matchedCount) return res.status(403).json({ message: 'Modification refusée.' });
    res.json({ message: 'Projet modifié.' });
  } catch (e) { next(e); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'ID invalide.' });
    const db = getDB(), projectId = new ObjectId(req.params.id);
    const session = require('../db').getClient().startSession();
    try {
      await session.withTransaction(async () => {
        const p = await db.collection('projects').findOne({ _id: projectId, ownerId: req.user.id }, { session });
        if (!p) throw Object.assign(new Error('Suppression réservée au propriétaire.'), { status: 403 });
        const ids = (await db.collection('tickets').find({ projectId }, { session, projection: { _id: 1 } }).toArray()).map(x => x._id);
        await db.collection('comments').deleteMany({ ticketId: { $in: ids } }, { session });
        await db.collection('tickets').deleteMany({ projectId }, { session });
        await db.collection('projects').deleteOne({ _id: projectId, ownerId: req.user.id }, { session });
      });
    } finally { await session.endSession(); }
    res.json({ message: 'Projet, tickets et commentaires supprimés.' });
  } catch (e) { if (e.status) return res.status(e.status).json({ message: e.message }); next(e); }
});

router.post('/:id/members', async (req, res, next) => {
  try {
    const db = getDB(), projectId = new ObjectId(req.params.id);
    const roleToAdd = req.body.role;
    if (!ObjectId.isValid(req.body.userId) || !['administrateur', 'membre'].includes(roleToAdd))
      return res.status(400).json({ message: 'Utilisateur ou rôle invalide.' });
    const { project, role } = await projectRole(db, req.params.id, req.user.id);
    if (!project || (roleToAdd === 'administrateur' ? role !== 'proprietaire' : !canManageProject(role)))
      return res.status(403).json({ message: 'Ajout de membre refusé.' });
    const userId = new ObjectId(req.body.userId);
    if (!(await db.collection('users').findOne({ _id: userId }))) return res.status(404).json({ message: 'Utilisateur inconnu.' });
    await db.collection('projects').updateOne({ _id: projectId, 'members.userId': { $ne: userId } },
      { $push: { members: { userId, role: roleToAdd, addedAt: new Date() } } });
    res.json({ message: 'Membre ajouté (ou déjà présent).' });
  } catch (e) { next(e); }
});

router.delete('/:id/members/:userId', async (req, res, next) => {
  try {
    const db = getDB();
    const { project, role } = await projectRole(db, req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Projet introuvable.' });
    const member = project.members.find(m => m.userId.toString() === req.params.userId);
    if (!member) return res.status(404).json({ message: 'Membre introuvable.' });
    if (member.role === 'administrateur' ? role !== 'proprietaire' : !canManageProject(role))
      return res.status(403).json({ message: 'Retrait refusé.' });
    await db.collection('projects').updateOne({ _id: project._id }, { $pull: { members: { userId: new ObjectId(req.params.userId) } } });
    res.json({ message: 'Membre retiré.' });
  } catch (e) { next(e); }
});

module.exports = router;
