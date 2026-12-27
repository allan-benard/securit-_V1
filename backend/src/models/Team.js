// Team model.
const mongoose = require("mongoose");

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, minlength: 3, maxlength: 30, match: /^[\w .-]+$/ },
    inviteCode: { type: String, required: true, unique: true, match: /^[A-Z0-9]{4}-[A-Z0-9]{4}$/, select: false },
  },
  { timestamps: true, strict: "throw" },
);

module.exports = mongoose.model("Team", teamSchema);
