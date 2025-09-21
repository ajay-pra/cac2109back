
const { mongoose } = require("../db");

const eventSchema = new mongoose.Schema({
  eventType: String,
  details: Object,
  timestamp: { type: Date, default: Date.now },
});

module.exports = mongoose.model("EventLog", eventSchema);
