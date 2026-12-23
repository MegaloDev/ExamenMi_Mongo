const router = require('express').Router();
const { ObjectId } = require('mongodb');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { getDB } = require('../db');
const { requireAuth } = require('../middleware/auth');

const emailOK = s => typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const clean = s => typeof s === 'string' ? s.trim() : '';

router.post('/register', async (req, res, next) => {
  try {
    const nom = clean(req.body.nom), prenom = clean(req.body.prenom);
    const email = clean(req.body.email).toLowerCase(), password = req.body.password;
    if (!nom || !prenom || !emailOK(email) || typeof password !== 'string' || password.length < 8)
      return res.status(400).json({ message: 'Nom, prénom, email valide et mot de passe de 8 caractères minimum requis.' });
    const db = getDB();
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await db.collection('users').insertOne({
      nom, prenom, email, telephone: clean(req.body.telephone),
      passwordHash, createdAt: new Date(), updatedAt: new Date()
    });
    res.status(201).json({ message: 'Compte créé.', userId: result.insertedId });
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = clean(req.body.email).toLowerCase();
    const password = req.body.password;
    if (!emailOK(email) || typeof password !== 'string')
      return res.status(400).json({ message: 'Identifiants invalides.' });
    const user = await getDB().collection('users').findOne({ email });
    // Refuse les objets tels que { "$ne": "" } : le mot de passe doit être une chaîne.
    if (!user || !(await bcrypt.compare(password, user.passwordHash)))
      return res.status(401).json({ message: 'Email ou mot de passe incorrect.' });
    const token = jwt.sign({ email: user.email }, process.env.JWT_SECRET, { subject: user._id.toString(), expiresIn: '8h' });
    res.json({ token, user: { id: user._id, nom: user.nom, prenom: user.prenom, email: user.email } });
  } catch (e) { next(e); }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await getDB().collection('users').findOne({ _id: req.user.id }, { projection: { passwordHash: 0 } });
    if (!user) return res.status(404).json({ message: 'Utilisateur introuvable.' });
    res.json(user);
  } catch (e) { next(e); }
});

router.put('/profile', requireAuth, async (req, res, next) => {
  try {
    const nom = clean(req.body.nom), prenom = clean(req.body.prenom);
    const email = clean(req.body.email).toLowerCase();
    if (!nom || !prenom || !emailOK(email)) return res.status(400).json({ message: 'Profil invalide.' });
    await getDB().collection('users').updateOne({ _id: req.user.id }, {
      $set: { nom, prenom, email, telephone: clean(req.body.telephone), updatedAt: new Date() }
    });
    res.json({ message: 'Profil mis à jour.' });
  } catch (e) { next(e); }
});

router.post('/forgot-password', async (req, res, next) => {
  try {
    const email = clean(req.body.email).toLowerCase();
    if (!emailOK(email)) return res.status(400).json({ message: 'Adresse email invalide.' });
    const db = getDB();
    const user = await db.collection('users').findOne({ email });
    // Réponse identique pour ne pas révéler si le compte existe.
    if (!user) return res.json({ message: 'Si le compte existe, un lien a été créé.' });
    const raw = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(raw).digest('hex');
    await db.collection('password_reset_tokens').insertOne({
      userId: user._id, tokenHash, createdAt: new Date(),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000), used: false
    });
    const base = process.env.CLIENT_URL || 'http://localhost:5173';
    res.json({ message: 'Lien de réinitialisation (à conserver pour le test).', resetUrl: `${base}/reset-password?token=${raw}` });
  } catch (e) { next(e); }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const token = req.body.token, password = req.body.password;
    if (typeof token !== 'string' || typeof password !== 'string' || password.length < 8)
      return res.status(400).json({ message: 'Token ou mot de passe invalide (8 caractères minimum).' });
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const db = getDB();
    const entry = await db.collection('password_reset_tokens').findOne({
      tokenHash, used: false, expiresAt: { $gt: new Date() }
    });
    if (!entry) return res.status(400).json({ message: 'Lien invalide ou expiré.' });
    const passwordHash = await bcrypt.hash(password, 12);
    await db.collection('users').updateOne({ _id: entry.userId }, { $set: { passwordHash, updatedAt: new Date() } });
    await db.collection('password_reset_tokens').updateOne({ _id: entry._id }, { $set: { used: true } });
    res.json({ message: 'Mot de passe réinitialisé.' });
  } catch (e) { next(e); }
});

module.exports = router;
