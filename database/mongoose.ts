import mongoose from 'mongoose';

declare global {
    var mongooseCache: {
        conn: typeof mongoose | null
        promise: Promise<typeof mongoose> | null
    }
}

let cached = global.mongooseCache || (global.mongooseCache = { conn: null, promise: null });

export const connectToDatabase = async () => {
    if (global.mongooseCache?.conn) return global.mongooseCache.conn;

    const mongodbUri = process.env.MONGODB_URI;

    if (!mongodbUri) {
        throw new Error('Please define the MONGODB_URI environment variable');
    }

    if (!cached.promise) {
        cached.promise = mongoose.connect(mongodbUri, { bufferCommands: false });
    }

    try {
        cached.conn = await cached.promise;
        global.mongooseCache.conn = cached.conn;
    } catch (e) {
        cached.promise = null;
        global.mongooseCache.promise = null;
        console.error('MongoDB connection error. Please make sure MongoDB is running. ' + e);
        throw e;
    }

    console.info('Connected to MongoDB');
    return cached.conn;
}
