const router = require('express').Router();
const { ObjectId } = require('mongodb');
const { getDB } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { projectRole } = require('../utils/access');
const STATUSES = ['À faire', 'En cours', 'En validation', 'Terminé'];
router.use(requireAuth);

router.get('/mine', async (req, res, next) => {
  try {
    const rows = await getDB().collection('tickets').aggregate([
      { $match: { assignees: req.user.id, statut: { $ne: 'Terminé' } } },
      { $sort: { dateEstimation: 1 } },
      { $lookup: { from: 'projects', localField: 'projectId', foreignField: '_id', as: 'project' } },
      { $unwind: { path: '$project', preserveNullAndEmptyArrays: true } }
    ]).toArray();
    res.json(rows);
  } catch (e) { next(e); }
});

router.get('/search', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) return res.json([]);
    const rows = await getDB().collection('tickets').find({ $text: { $search: q } }).limit(30).toArray();
    const visible = [];
    for (const t of rows) {
      const { project } = await projectRole(getDB(), t.projectId.toString(), req.user.id);
      if (project) visible.push(t);
    }
    res.json(visible);
  } catch (e) { next(e); }
});

router.get('/project/:projectId', async (req, res, next) => {
  try {
    const { project } = await projectRole(getDB(), req.params.projectId, req.user.id);
    if (!project) return res.status(403).json({ message: 'Accès au projet refusé.' });
    const tickets = await getDB().collection('tickets').find({ projectId: project._id }).sort({ createdAt: -1 }).toArray();
    res.json(tickets);
  } catch (e) { next(e); }
});

router.post('/', async (req, res, next) => {
  try {
    const db = getDB(), { project } = await projectRole(db, req.body.projectId, req.user.id);
    if (!project) return res.status(403).json({ message: 'Projet inaccessible.' });
    if (project.statut !== 'Actif') return res.status(400).json({ message: 'Impossible de créer un ticket dans un projet inactif ou archivé.' });
    const titre = typeof req.body.titre === 'string' ? req.body.titre.trim() : '';
    const estimate = new Date(req.body.dateEstimation);
    if (!titre || !ObjectId.isValid(req.body.projectId) || !Number.isFinite(estimate.getTime()))
      return res.status(400).json({ message: 'Titre, projet et date d’estimation valides requis.' });
    const now = new Date();
    if (estimate < now) return res.status(400).json({ message: 'La date d’estimation ne peut pas précéder la création.' });
    const rawAssignees = Array.isArray(req.body.assignees) ? req.body.assignees : [];
    if (!rawAssignees.every(ObjectId.isValid)) return res.status(400).json({ message: 'Liste des assignés invalide.' });
    const assignees = rawAssignees.map(x => new ObjectId(x));
    const allowed = [project.ownerId, ...project.members.map(m => m.userId)];
    if (assignees.some(id => !allowed.some(a => a.equals(id))))
      return res.status(403).json({ message: 'Une personne assignée doit être membre du projet.' });
    const doc = { projectId: project._id, titre, description: String(req.body.description || ''),
      statut: STATUSES.includes(req.body.statut) ? req.body.statut : 'À faire',
      dateEstimation: estimate, creePar: req.user.id, assignees, createdAt: now, updatedAt: now };
    const r = await db.collection('tickets').insertOne(doc);
    res.status(201).json({ ...doc, _id: r.insertedId });
  } catch (e) { next(e); }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'ID invalide.' });
    const db = getDB(), current = await db.collection('tickets').findOne({ _id: new ObjectId(req.params.id) });
    if (!current) return res.status(404).json({ message: 'Ticket introuvable.' });
    const { project, role } = await projectRole(db, current.projectId.toString(), req.user.id);
    if (!project || !role) return res.status(403).json({ message: 'Modification refusée.' });
    const set = { updatedAt: new Date() };
    if (typeof req.body.titre === 'string') set.titre = req.body.titre.trim();
    if (typeof req.body.description === 'string') set.description = req.body.description;
    if (STATUSES.includes(req.body.statut)) set.statut = req.body.statut;
    if (req.body.dateEstimation) {
      const d = new Date(req.body.dateEstimation);
      if (!Number.isFinite(d.getTime()) || d < current.createdAt) return res.status(400).json({ message: 'Date d’estimation invalide.' });
      set.dateEstimation = d;
    }
    if (Array.isArray(req.body.assignees)) {
      if (!req.body.assignees.every(ObjectId.isValid)) return res.status(400).json({ message: 'Assignés invalides.' });
      const ids = req.body.assignees.map(x => new ObjectId(x));
      const members = [project.ownerId, ...project.members.map(m => m.userId)];
      if (ids.some(id => !members.some(m => m.equals(id)))) return res.status(403).json({ message: 'Assignation à une personne hors projet refusée.' });
      set.assignees = ids;
    }
    await db.collection('tickets').updateOne({ _id: current._id, projectId: project._id }, { $set: set });
    res.json({ message: 'Ticket modifié.' });
  } catch (e) { next(e); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'ID invalide.' });
    const r = await getDB().collection('tickets').deleteOne({ _id: new ObjectId(req.params.id), creePar: req.user.id });
    if (!r.deletedCount) return res.status(403).json({ message: 'Suppression refusée : seul le créateur peut supprimer ce ticket.' });
    await getDB().collection('comments').deleteMany({ ticketId: new ObjectId(req.params.id) });
    res.json({ message: 'Ticket et commentaires supprimés.' });
  } catch (e) { next(e); }
});

module.exports = router;
