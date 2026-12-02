import Event from "../models/Event.js";
import Product from "../models/Product.js";

// Tạo sự kiện mới
export const createEvent = async (req, res) => {
  try {
    const { title, banner_image_url, description, start_date, end_date, products, is_active } = req.body;

    const now = new Date();
    const startDateObj = new Date(start_date);
    const endDateObj = new Date(end_date);
    
    let initialStatus = "upcoming";
    const activeFlag = is_active !== undefined ? Boolean(is_active) : true;

    if (activeFlag && startDateObj <= now && endDateObj >= now) {
      initialStatus = "ongoing";
    } else if (endDateObj < now) {
      initialStatus = "ended";
    }

    const newEvent = new Event({
      title,
      banner_image_url,
      description,
      start_date,
      end_date,
      products: Array.isArray(products) ? products : [],
      is_active: activeFlag,
      status: initialStatus,
    });

    await newEvent.save();

    // Nếu sự kiện đang diễn ra ngay, áp dụng discount cho sản phẩm luôn
    if (initialStatus === "ongoing" && activeFlag) {
      for (const item of newEvent.products) {
        const product = await Product.findById(item.product_id);
        if (product) {
          if (!product.original_discount_percent) {
            product.original_discount_percent = product.discount_percent || 0;
          }
          product.discount_percent = item.event_discount_percent;
          await product.save();
        }
      }
    }

    res.status(201).json({ message: "Sự kiện được tạo thành công", data: newEvent });
  } catch (error) {
    console.error("Lỗi createEvent:", error);
    res.status(500).json({ message: "Lỗi tạo sự kiện", error: error.message });
  }
};

// Cập nhật sự kiện
export const updateEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const oldEvent = await Event.findById(id);
    if (!oldEvent) {
      return res.status(404).json({ message: "Không tìm thấy sự kiện" });
    }

    const updatedEvent = await Event.findByIdAndUpdate(id, req.body, { new: true });

    // Nếu sự kiện bị tắt (is_active: false) hoặc kết thúc, phục hồi giá cho sản phẩm
    if (oldEvent.status === "ongoing" && (updatedEvent.is_active === false || updatedEvent.status === "ended")) {
      for (const item of oldEvent.products) {
        const product = await Product.findById(item.product_id);
        if (product) {
          product.discount_percent = product.original_discount_percent || 0;
          product.original_discount_percent = 0;
          await product.save();
        }
      }
    }

    // Nếu sự kiện được bật lại và đang trong thời gian diễn ra
    const now = new Date();
    if (
      updatedEvent.is_active &&
      new Date(updatedEvent.start_date) <= now &&
      new Date(updatedEvent.end_date) >= now
    ) {
      updatedEvent.status = "ongoing";
      await updatedEvent.save();
      for (const item of updatedEvent.products) {
        const product = await Product.findById(item.product_id);
        if (product) {
          if (!product.original_discount_percent) {
            product.original_discount_percent = product.discount_percent || 0;
          }
          product.discount_percent = item.event_discount_percent;
          await product.save();
        }
      }
    }

    res.status(200).json({ message: "Cập nhật sự kiện thành công", data: updatedEvent });
  } catch (error) {
    console.error("Lỗi updateEvent:", error);
    res.status(500).json({ message: "Lỗi cập nhật sự kiện", error: error.message });
  }
};

// Xóa sự kiện
export const deleteEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const event = await Event.findById(id);
    
    if (!event) {
      return res.status(404).json({ message: "Không tìm thấy sự kiện" });
    }

    // Nếu sự kiện đang ongoing, khôi phục giá gốc cho sản phẩm
    if (event.status === "ongoing") {
      for (const item of event.products) {
        const product = await Product.findById(item.product_id);
        if (product) {
          product.discount_percent = product.original_discount_percent || 0;
          product.original_discount_percent = 0;
          await product.save();
        }
      }
    }

    await Event.findByIdAndDelete(id);
    res.status(200).json({ message: "Xóa sự kiện thành công" });
  } catch (error) {
    console.error("Lỗi deleteEvent:", error);
    res.status(500).json({ message: "Lỗi xóa sự kiện", error: error.message });
  }
};

// Lấy danh sách toàn bộ sự kiện (dành cho Admin)
export const getAllEvents = async (req, res) => {
  try {
    const events = await Event.find()
      .populate("products.product_id")
      .sort({ createdAt: -1 });
    res.status(200).json({ data: events });
  } catch (error) {
    console.error("Lỗi getAllEvents:", error);
    res.status(500).json({ message: "Lỗi lấy danh sách sự kiện", error: error.message });
  }
};

// Lấy danh sách sự kiện đang diễn ra (dành cho Homepage)
export const getActiveEvents = async (req, res) => {
  try {
    const now = new Date();
    const activeEvents = await Event.find({
      is_active: true,
      start_date: { $lte: now },
      end_date: { $gte: now }
    })
      .populate("products.product_id")
      .sort({ createdAt: -1 });

    res.status(200).json({ data: activeEvents });
  } catch (error) {
    console.error("Lỗi getActiveEvents:", error);
    res.status(500).json({ message: "Lỗi lấy sự kiện", error: error.message });
  }
};

// Lấy chi tiết 1 sự kiện cụ thể
export const getEventById = async (req, res) => {
  try {
    const { id } = req.params;
    const event = await Event.findById(id).populate("products.product_id");
    
    if (!event) {
      return res.status(404).json({ message: "Không tìm thấy sự kiện" });
    }

    res.status(200).json({ data: event });
  } catch (error) {
    console.error("Lỗi getEventById:", error);
    res.status(500).json({ message: "Lỗi lấy chi tiết sự kiện", error: error.message });
  }
};

// Lấy sản phẩm trong 1 sự kiện cụ thể
export const getEventProducts = async (req, res) => {
  try {
    const { id } = req.params;
    const event = await Event.findById(id).populate("products.product_id");
    
    if (!event) {
      return res.status(404).json({ message: "Không tìm thấy sự kiện" });
    }

    res.status(200).json({ data: event.products });
  } catch (error) {
    console.error("Lỗi getEventProducts:", error);
    res.status(500).json({ message: "Lỗi lấy sản phẩm sự kiện", error: error.message });
  }
};
