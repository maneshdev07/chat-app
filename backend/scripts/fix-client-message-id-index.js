// One-time migration: replace the broken sparse unique index on
// messages.clientMessageId with a partial index that only covers strings.
// Run: node scripts/fix-client-message-id-index.js
require('dotenv').config();
const mongoose = require('mongoose');

const run = async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const coll = mongoose.connection.collection('messages');

  const indexes = await coll.indexes();
  const bad = indexes.find(i => i.key && i.key.clientMessageId === 1 && !i.partialFilterExpression);
  if (bad) {
    console.log('Dropping old index:', bad.name);
    await coll.dropIndex(bad.name);
  } else {
    console.log('Old index not found (already migrated?)');
  }

  await coll.createIndex(
    { clientMessageId: 1 },
    { unique: true, partialFilterExpression: { clientMessageId: { $type: 'string' } }, name: 'clientMessageId_1' }
  );
  console.log('Partial unique index ensured.');
  await mongoose.disconnect();
};

run().catch(e => { console.error(e); process.exit(1); });
