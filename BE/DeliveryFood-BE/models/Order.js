import mongoose from "mongoose";
import RevenueReport from "./RevenueReport.js";
const orderSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  total_amount: { type: Number, required: true },
  shipping_address: { type: String, required: true, default: "Chưa có địa chỉ"},
  note: { type: String, required: false},
  payment_method: { type: String, default: "Thanh toán khi nhận hàng" },
  status: { type: String, default: "init" }, // init, pending, confirmed, assigned, delivering, deliveried, cancelled
  shipper_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  store_location: {
    latitude: { type: Number, default: 21.028511 },
    longitude: { type: Number, default: 105.854444 },
    address: { type: String, default: "123 Phố Huế, Hai Bà Trưng, Hà Nội" },
    name: { type: String, default: "Cửa hàng DeliveryFood" },
    phone: { type: String, default: "0988888888" }
  },
  customer_location: {
    latitude: { type: Number, default: 21.0368 },
    longitude: { type: Number, default: 105.7828 }
  },
  shipper_location: {
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    heading: { type: Number, default: 0 },
    updatedAt: { type: Date, default: Date.now }
  },
  timeline: {
    placedAt: { type: Date, default: Date.now },
    confirmedAt: { type: Date },
    assignedAt: { type: Date },
    deliveringAt: { type: Date },
    deliveredAt: { type: Date }
  },
  delivery_proof_image: { type: String, default: null },
  pii_envelope: {
    crypto_version: { type: Number, default: 1 },
    kek_ref: { type: String, default: "kek-v1" },
    wrapped_dek: { type: String },
    nonce: { type: String },
    ciphertext_with_tag: { type: String }
  }
}, { timestamps: true });


orderSchema.post("findOneAndUpdate", async function(doc) {
  const wasJustDelivered = this.options.wasJustDelivered;
  if (wasJustDelivered && doc && doc.status === "deliveried") {
    const month = doc.createdAt.getMonth() + 1;
    const year = doc.createdAt.getFullYear();
    await RevenueReport.findOneAndUpdate(
      { month, year },
      { 
        $inc: { 
          total_revenue: doc.total_amount,
          total_orders: 1
        }
      },
      { upsert: true }
    );
  }
});

export default mongoose.model("Order", orderSchema);
