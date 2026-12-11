import 'dotenv/config';
import { MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI?.trim();
const dbName = process.env.MONGODB_DB?.trim() || 'brightday_florals';
if (!uri) {
  console.error('MONGODB_URI is empty. Copy .env.example to .env and add your MongoDB Atlas connection string first.');
  process.exit(2);
}
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000, connectTimeoutMS: 8000 });
try {
  await client.connect();
  await client.db(dbName).command({ ping: 1 });
  const admin = await client.db(dbName).admin().command({ hello: 1 });
  console.log(`MongoDB ping successful for database "${dbName}".`);
  console.log(`Replica set / transaction support advertised: ${Boolean(admin.setName || admin.msg === 'isdbgrid')}.`);
  if (!admin.setName && admin.msg !== 'isdbgrid') {
    console.warn('This appears not to be a replica set or mongos. Multi-document transactions may not be available. MongoDB Atlas clusters support transactions.');
  }
  console.log('This only confirms connectivity. It does not prove the full app workflow or credentials/permissions are correct.');
} catch (error) {
  console.error('MongoDB connection test failed:', error.message);
  process.exitCode = 1;
} finally {
  await client.close().catch(() => {});
}
