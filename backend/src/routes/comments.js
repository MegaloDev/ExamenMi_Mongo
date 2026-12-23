const router = require('express').Router();
const { ObjectId } = require('mongodb');
const { getDB } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { projectRole } = require('../utils/access');
router.use(requireAuth);

router.get('/ticket/:ticketId', async (req, res, next) => {
  try {
    const ticket = await getDB().collection('tickets').findOne({ _id: new ObjectId(req.params.ticketId) });
    if (!ticket) return res.status(404).json({ message: 'Ticket introuvable.' });
    const { project } = await projectRole(getDB(), ticket.projectId.toString(), req.user.id);
    if (!project) return res.status(403).json({ message: 'Accès refusé.' });
    const comments = await getDB().collection('comments').aggregate([
      { $match: { ticketId: ticket._id } }, { $sort: { createdAt: 1 } },
      { $lookup: { from: 'users', localField: 'auteurId', foreignField: '_id', as: 'author' } },
      { $unwind: { path: '$author', preserveNullAndEmptyArrays: true } },
      { $project: { contenu: 1, createdAt: 1, auteurId: 1, auteur: { $concat: [{ $ifNull: ['$author.prenom', ''] }, ' ', { $ifNull: ['$author.nom', ''] }] } } }
    ]).toArray();
    res.json(comments);
  } catch (e) { next(e); }
});

router.post('/', async (req, res, next) => {
  try {
    const ticketId = new ObjectId(req.body.ticketId);
    const ticket = await getDB().collection('tickets').findOne({ _id: ticketId });
    if (!ticket) return res.status(404).json({ message: 'Ticket introuvable.' });
    const { project } = await projectRole(getDB(), ticket.projectId.toString(), req.user.id);
    if (!project) return res.status(403).json({ message: 'Commentaire refusé.' });
    const contenu = typeof req.body.contenu === 'string' ? req.body.contenu.trim() : '';
    if (!contenu) return res.status(400).json({ message: 'Le commentaire est obligatoire.' });
    const doc = { ticketId, auteurId: req.user.id, contenu, createdAt: new Date(), updatedAt: new Date() };
    const r = await getDB().collection('comments').insertOne(doc);
    res.status(201).json({ ...doc, _id: r.insertedId });
  } catch (e) { next(e); }
});

router.put('/:id', async (req, res, next) => {
  try {
    const contenu = typeof req.body.contenu === 'string' ? req.body.contenu.trim() : '';
    if (!contenu) return res.status(400).json({ message: 'Contenu obligatoire.' });
    const r = await getDB().collection('comments').updateOne(
      { _id: new ObjectId(req.params.id), auteurId: req.user.id },
      { $set: { contenu, updatedAt: new Date() } }
    );
    if (!r.matchedCount) return res.status(403).json({ message: 'Modification refusée : vous devez être l’auteur.' });
    res.json({ message: 'Commentaire modifié.' });
  } catch (e) { next(e); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const r = await getDB().collection('comments').deleteOne({ _id: new ObjectId(req.params.id), auteurId: req.user.id });
    if (!r.deletedCount) return res.status(403).json({ message: 'Suppression refusée : vous devez être l’auteur.' });
    res.json({ message: 'Commentaire supprimé.' });
  } catch (e) { next(e); }
});

module.exports = router;
