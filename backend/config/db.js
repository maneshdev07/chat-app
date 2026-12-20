
const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const uri = process.env.MONGODB_URI;

    if (!uri) {
      throw new Error('MONGODB_URI is missing from .env');
    }

    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log('✅ MongoDB Atlas Connected');
    console.log(`Database: ${mongoose.connection.name}`);

  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    process.exit(1);
  }
};

mongoose.connection.on('error', (error) => {
  console.error('MongoDB error:', error.message);
});

mongoose.connection.on('disconnected', () => {
  console.log('⚠️ MongoDB disconnected');
});

const checkDBHealth = async () => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return false;
    }

    await mongoose.connection.db.admin().ping();
    return true;
  } catch (error) {
    console.error('Database health check failed:', error.message);
    return false;
  }
};

const getDBStats = async () => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return null;
    }

    const stats = await mongoose.connection.db.stats();

    return {
      collections: stats.collections,
      dataSizeMB: (stats.dataSize / 1024 / 1024).toFixed(2),
      storageSizeMB: (stats.storageSize / 1024 / 1024).toFixed(2),
      indexes: stats.indexes,
    };
  } catch (error) {
    console.error('Database statistics error:', error.message);
    return null;
  }
};

module.exports = {
  connectDB,
  checkDBHealth,
  getDBStats,
};
