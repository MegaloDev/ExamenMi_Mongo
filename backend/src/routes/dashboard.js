const router = require('express').Router();
const { ObjectId } = require('mongodb');
const { getDB } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { projectRole } = require('../utils/access');
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const db = getDB();
    const projectIds = (await db.collection('projects').find({
      $or: [{ ownerId: req.user.id }, { members: { $elemMatch: { userId: req.user.id } } }]
    }, { projection: { _id: 1 } }).toArray()).map(p => p._id);
    const [byStatus, overdue, workload, mostCommented, progress] = await Promise.all([
      db.collection('tickets').aggregate([
        { $match: { projectId: { $in: projectIds } } },
        { $group: { _id: { projectId: '$projectId', statut: '$statut' }, total: { $sum: 1 } } },
        { $lookup: { from: 'projects', localField: '_id.projectId', foreignField: '_id', as: 'p' } },
        { $unwind: '$p' }, { $project: { projet: '$p.nom', statut: '$_id.statut', total: 1 } }
      ]).toArray(),
      db.collection('tickets').aggregate([
        { $match: { projectId: { $in: projectIds }, statut: { $ne: 'Terminé' }, dateEstimation: { $lt: new Date() } } },
        { $addFields: { retardJours: { $ceil: { $divide: [{ $subtract: [new Date(), '$dateEstimation'] }, 86400000] } } } },
        { $lookup: { from: 'projects', localField: 'projectId', foreignField: '_id', as: 'p' } },
        { $unwind: '$p' }, { $project: { titre: 1, projet: '$p.nom', retardJours: 1 } }, { $sort: { retardJours: -1 } }
      ]).toArray(),
      db.collection('tickets').aggregate([
        { $match: { projectId: { $in: projectIds }, statut: { $ne: 'Terminé' } } },
        { $unwind: '$assignees' }, { $group: { _id: '$assignees', total: { $sum: 1 } } },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'u' } },
        { $unwind: '$u' }, { $project: { nom: { $concat: ['$u.prenom', ' ', '$u.nom'] }, total: 1 } }, { $sort: { total: -1 } }
      ]).toArray(),
      db.collection('comments').aggregate([
        { $group: { _id: '$ticketId', total: { $sum: 1 } } }, { $sort: { total: -1 } }, { $limit: 3 },
        { $lookup: { from: 'tickets', localField: '_id', foreignField: '_id', as: 't' } }, { $unwind: '$t' },
        { $match: { 't.projectId': { $in: projectIds } } },
        { $lookup: { from: 'projects', localField: 't.projectId', foreignField: '_id', as: 'p' } }, { $unwind: '$p' },
        { $project: { titre: '$t.titre', projet: '$p.nom', total: 1 } }
      ]).toArray(),
      db.collection('tickets').aggregate([
        { $match: { projectId: { $in: projectIds } } },
        { $group: { _id: '$projectId', total: { $sum: 1 }, done: { $sum: { $cond: [{ $eq: ['$statut', 'Terminé'] }, 1, 0] } } } },
        { $lookup: { from: 'projects', localField: '_id', foreignField: '_id', as: 'p' } }, { $unwind: '$p' },
        { $project: { projet: '$p.nom', pourcentage: { $round: [{ $multiply: [{ $divide: ['$done', '$total'] }, 100] }, 1] } } }
      ]).toArray()
    ]);
    res.json({ byStatus, overdue, workload, mostCommented, progress });
  } catch (e) { next(e); }
});

router.get('/project/:id', async (req, res, next) => {
  try {
    const { project } = await projectRole(getDB(), req.params.id, req.user.id);
    if (!project) return res.status(403).json({ message: 'Accès refusé.' });
    const result = await getDB().collection('tickets').aggregate([
      { $match: { projectId: project._id } },
      { $facet: {
        parStatut: [{ $group: { _id: '$statut', total: { $sum: 1 } } }],
        enRetard: [{ $match: { statut: { $ne: 'Terminé' }, dateEstimation: { $lt: new Date() } } }, { $count: 'total' }],
        sansAssigne: [{ $match: { $or: [{ assignees: { $exists: false } }, { assignees: { $size: 0 } }] } }, { $count: 'total' }]
      } }
    ]).toArray();
    res.json(result[0] || { parStatut: [], enRetard: [], sansAssigne: [] });
  } catch (e) { next(e); }
});
module.exports = router;
