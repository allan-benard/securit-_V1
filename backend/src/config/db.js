// MongoDB connection (Mongoose), protected against NoSQL injection.
const mongoose = require("mongoose");

mongoose.set("sanitizeFilter", true);
mongoose.set("strictQuery", true);

async function connectDB(uri) {
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });
  console.log(`Connected to MongoDB (database "${mongoose.connection.name}")`);
}

function isDBConnected() {
  return mongoose.connection.readyState === 1;
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = { connectDB, isDBConnected, disconnectDB };
