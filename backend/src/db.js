const { MongoClient } = require('mongodb');

let client;
let db;

async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI est absente du fichier .env');
  client = new MongoClient(uri);
  await client.connect();
  db = client.db();
  console.log(`MongoDB connecté : ${db.databaseName}`);
  return db;
}

function getDB() {
  if (!db) throw new Error('MongoDB non connecté');
  return db;
}

function getClient() {
  return client;
}

module.exports = { connectDB, getDB, getClient };
