require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { connectDB } = require('./db');

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'gestion-tickets-api' }));

const routes = [
  ['auth', './routes/auth'],
  ['projects', './routes/projects'],
  ['tickets', './routes/tickets'],
  ['comments', './routes/comments'],
  ['dashboard', './routes/dashboard']
];
for (const [path, file] of routes) app.use(`/api/${path}`, require(file));

app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.code === 121) return res.status(400).json({ message: 'Données refusées par la validation MongoDB (schéma invalide).' });
  if (err.code === 11000) return res.status(409).json({ message: 'Cette adresse email existe déjà.' });
  res.status(500).json({ message: 'Erreur interne du serveur.' });
});

const PORT = process.env.PORT || 5000;
connectDB().then(() => app.listen(PORT, () => console.log(`API disponible sur http://localhost:${PORT}`)))
  .catch(err => { console.error('Connexion MongoDB impossible :', err.message); process.exit(1); });
