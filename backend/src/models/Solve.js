// Challenge solved by a team (one per team and challenge).
const mongoose = require("mongoose");

const solveSchema = new mongoose.Schema(
  {
    team: { type: mongoose.Schema.Types.ObjectId, ref: "Team", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    challenge: { type: mongoose.Schema.Types.ObjectId, ref: "Challenge", required: true },
    points: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, strict: "throw" },
);

solveSchema.index({ team: 1, challenge: 1 }, { unique: true });

module.exports = mongoose.model("Solve", solveSchema);
