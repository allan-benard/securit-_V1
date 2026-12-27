// Challenge model (points set by the difficulty, flag stored hashed).
const mongoose = require("mongoose");

const CATEGORIES = ["web", "crypto", "forensic", "network"];
const DIFFICULTIES = ["easy", "medium", "hard"];
const POINTS = { easy: 100, medium: 250, hard: 500 };

const hintSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, maxlength: 1000 },
    cost: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const fileSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 100 },
    size: { type: String, maxlength: 20 },
  },
  { _id: false },
);

const challengeSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, match: /^[a-z0-9-]{3,60}$/ },
    title: { type: String, required: true, maxlength: 80 },
    category: { type: String, required: true, enum: CATEGORIES },
    difficulty: { type: String, required: true, enum: DIFFICULTIES },
    points: { type: Number, required: true },
    summary: { type: String, required: true, maxlength: 200 },
    description: { type: String, required: true, maxlength: 10000 },
    author: { type: String, required: true, maxlength: 40 },
    files: { type: [fileSchema], default: [] },
    hints: { type: [hintSchema], default: [], select: false },
    flagHash: { type: String, required: true, match: /^[a-f0-9]{64}$/, select: false },
    requires: { type: String, default: null },
  },
  { timestamps: true, strict: "throw" },
);

challengeSchema.pre("validate", function () {
  this.points = POINTS[this.difficulty];
});

module.exports = mongoose.model("Challenge", challengeSchema);
module.exports.CATEGORIES = CATEGORIES;
module.exports.DIFFICULTIES = DIFFICULTIES;
module.exports.POINTS = POINTS;
