import cron from "node-cron";
import Event from "../models/Event.js";
import Product from "../models/Product.js";

// Chạy cron job mỗi phút để kiểm tra sự kiện
const startEventCronJobs = () => {
  cron.schedule("* * * * *", async () => {
    try {
      const now = new Date();
      console.log(`[Cron] Kiểm tra sự kiện tại thời điểm (Local): ${now.toLocaleString()} | (UTC): ${now.toISOString()}`);
      // 1. Kiểm tra các sự kiện BẮT ĐẦU
      const startingEvents = await Event.find({
        status: "upcoming",
        is_active: true,
        start_date: { $lte: now },
        end_date: { $gte: now }
      });
      if (startingEvents.length > 0) {
        console.log(`[Cron] Tìm thấy ${startingEvents.length} sự kiện sắp BẮT ĐẦU.`);
      }

      for (const event of startingEvents) {
        for (const item of event.products) {
          const product = await Product.findById(item.product_id);
          if (product) {
            if (!product.original_discount_percent) {
              product.original_discount_percent = product.discount_percent;
            }
            product.discount_percent = item.event_discount_percent;
            await product.save();
          }
        }
        event.status = "ongoing";
        await event.save();
        console.log(`[Cron] Sự kiện "${event.title}" đã BẮT ĐẦU.`);
      }

      // 2. Kiểm tra các sự kiện KẾT THÚC (hoặc bị admin tắt thủ công)
      const endingEvents = await Event.find({
        status: "ongoing",
        $or: [
          { end_date: { $lt: now } }, // Hết hạn
          { is_active: false }        // Bị tắt thủ công
        ]
      });
      if (endingEvents.length > 0) {
        console.log(`[Cron] Tìm thấy ${endingEvents.length} sự kiện sắp KẾT THÚC.`);
      }

      for (const event of endingEvents) {
        for (const item of event.products) {
          const product = await Product.findById(item.product_id);
          if (product) {
            // Phục hồi lại discount cũ
            product.discount_percent = product.original_discount_percent || 0;
            product.original_discount_percent = 0; // Reset
            await product.save();
          }
        }
        // Cập nhật trạng thái sự kiện thành "ended"
        event.status = "ended";
        event.is_active = false;
        await event.save();
        console.log(`[Cron] Sự kiện "${event.title}" đã KẾT THÚC.`);
      }

      // 3. Dọn dẹp các sự kiện "upcoming" nhưng đã quá hạn (VD: Admin set end_date trong quá khứ)
      await Event.updateMany(
        { status: "upcoming", end_date: { $lt: now } },
        { $set: { status: "ended", is_active: false } }
      );

    } catch (error) {
      console.error("[Cron] Lỗi khi chạy cron job kiểm tra sự kiện:", error);
    }
  });

  console.log("Cron jobs đã được khởi động.");
};

export default startEventCronJobs;
