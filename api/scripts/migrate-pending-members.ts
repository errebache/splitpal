/**
 * Migration: Add status to existing group members
 * Run: npx ts-node scripts/migrate-pending-members.ts
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

async function migrate() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/splitpal';
  await mongoose.connect(uri);

  const db = mongoose.connection.db;
  if (!db) throw new Error('No db');
  const groups = db.collection('groups');

  const result = await groups.updateMany(
    { 'members.status': { $exists: false } },
    {
      $set: {
        'members.$[].status': 'active',
      },
    }
  );

  console.log(`Updated ${result.modifiedCount} groups`);
  await mongoose.disconnect();
}

migrate().catch((e) => {
  console.error(e);
  process.exit(1);
});
