// Hint bought by a team (one per team and hint).
const mongoose = require("mongoose");

const hintUnlockSchema = new mongoose.Schema(
  {
    team: { type: mongoose.Schema.Types.ObjectId, ref: "Team", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    challenge: { type: mongoose.Schema.Types.ObjectId, ref: "Challenge", required: true },
    hintIndex: { type: Number, required: true, min: 0 },
    cost: { type: Number, required: true, min: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, strict: "throw" },
);

hintUnlockSchema.index({ team: 1, challenge: 1, hintIndex: 1 }, { unique: true });

module.exports = mongoose.model("HintUnlock", hintUnlockSchema);
