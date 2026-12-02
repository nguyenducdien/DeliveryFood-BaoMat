import mongoose from "mongoose";
const revenueReportSchema = new mongoose.Schema({
  month: Number,
  year: Number,
  total_revenue: Number,
  total_orders: Number
}, { timestamps: true });

export default mongoose.model("RevenueReport", revenueReportSchema);
