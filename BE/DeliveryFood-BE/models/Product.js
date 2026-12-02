import mongoose from "mongoose";

const productSchema = new mongoose.Schema({
  category_id: {
    type: String,
    ref: "Category",
    required: true,
  },
  name: { type: String, required: true },
  description: { type: String },
  price: { type: Number, required: true },
  image_url: { type: String },
  is_available: { type: Boolean, default: true },
  discount_percent: { type: Number, default: 0.0 },
  original_discount_percent: { type: Number, default: 0.0 },
});

export default mongoose.model("Product", productSchema);
