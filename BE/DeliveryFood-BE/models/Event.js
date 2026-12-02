import mongoose from "mongoose";

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true },
  banner_image_url: { type: String },
  description: { type: String },
  
  // Thời gian bắt đầu và kết thúc sự kiện
  start_date: { type: Date, required: true },
  end_date: { type: Date, required: true },
  
  // Danh sách các sản phẩm áp dụng trong sự kiện
  products: [{
    product_id: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
    // Mức giảm giá riêng của sản phẩm này trong sự kiện
    event_discount_percent: { type: Number, required: true } 
  }],
  
  // Trạng thái cho phép bật/tắt thủ công (mặc định là true)
  is_active: { type: Boolean, default: true },
  
  // Cờ để đánh dấu sự kiện đã được cron job xử lý bắt đầu/kết thúc chưa
  status: { type: String, enum: ["upcoming", "ongoing", "ended"], default: "upcoming" }
}, { timestamps: true });

export default mongoose.model("Event", eventSchema);
