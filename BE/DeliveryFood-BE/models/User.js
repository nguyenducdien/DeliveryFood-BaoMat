import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  phone: { type: String },
  address: { type: String },
  image_url: { type: String },
  fcmToken: { type: String },
  role: { type: String, enum: ["user", "admin", "shipper"], default: "user" },
  vehicle: { type: String, default: "Honda Wave Alpha" },
  vehicle_number: { type: String, default: "29-X1 567.89" },
  rating: { type: Number, default: 4.9 },
  latitude: { type: Number },
  longitude: { type: Number },
  tokenVersion: { type: Number, default: 0 },
  pii_envelope: {
    crypto_version: { type: Number, default: 1 },
    kek_ref: { type: String, default: "kek-v1" },
    wrapped_dek: { type: String },
    nonce: { type: String },
    ciphertext_with_tag: { type: String }
  },
  created_at: { type: Date, default: Date.now },
}, {
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual getters để tương thích an toàn nếu có nơi truy xuất .isAdmin hoặc .isShipper
userSchema.virtual("isAdmin").get(function () {
  return this.role === "admin";
});

userSchema.virtual("isShipper").get(function () {
  return this.role === "shipper";
});


export default mongoose.model("User", userSchema);
