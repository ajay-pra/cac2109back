const { mongoose } = require("../db");

const noteSchema = new mongoose.Schema({
  videoId: String,
  text: String,
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Note", noteSchema);
