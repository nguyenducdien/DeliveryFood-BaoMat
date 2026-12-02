import mongoose from "mongoose";

const favoriteSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  food_id: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  created_at: { type: Date, default: Date.now },
});
favoriteSchema.index({ user_id: 1, food_id: 1 }, { unique: true });
export default mongoose.model("Favorite", favoriteSchema);
