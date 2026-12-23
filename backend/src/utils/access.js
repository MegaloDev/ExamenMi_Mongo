const { ObjectId } = require('mongodb');

async function projectRole(db, projectId, userId) {
  const project = await db.collection('projects').findOne({
    _id: new ObjectId(projectId),
    $or: [{ ownerId: userId }, { members: { $elemMatch: { userId } } }]
  });
  if (!project) return { project: null, role: null };
  if (project.ownerId.equals(userId)) return { project, role: 'proprietaire' };
  const member = project.members.find(m => m.userId.equals(userId));
  return { project, role: member?.role || null };
}

function canManageProject(role) {
  return role === 'proprietaire' || role === 'administrateur';
}

module.exports = { projectRole, canManageProject };
