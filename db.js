

const mongoose = require("mongoose");

let connected = false;

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    connected = true;
    console.log("MongoDB connected");
  } catch (err) {
    connected = false;
    console.warn("MongoDB not available, falling back to JSON files.");
  }
};

connectDB();

module.exports = { mongoose, isDBConnected: () => connected };
