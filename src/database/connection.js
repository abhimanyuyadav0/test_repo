import mongoose from 'mongoose';

// Central database connection helpers used across all services/models.

export async function connectDB(mongoUri) {
  try {
    const uriFromEnv = process.env.MONGODB_URI;
    const uri = mongoUri || uriFromEnv || 'mongodb://127.0.0.1:27017/master-backend';

    if (!uri) {
      throw new Error('MongoDB URI is not defined');
    }

    if (mongoose.connection.readyState === 1) {
      console.log('✅ MongoDB already connected');
      return mongoose.connection;
    }

    await mongoose.connect(uri, {
      autoIndex: true,
    });

    console.log('✅ MongoDB connected');

    mongoose.connection.on('error', (err) => {
      console.error('❌ MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      console.log('⚠️ MongoDB disconnected');
    });

    return mongoose.connection;
  } catch (err) {
    console.error('❌ MongoDB connection error:', err.message);
    throw err;
  }
}

export function getConnection() {
  return mongoose.connection;
}

