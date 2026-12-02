export const uploadImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Không có file nào được gửi lên." });
    }

    res.status(200).json({
      message: "Upload thành công",
      imageUrl: req.file.path,
    });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: "Lỗi upload ảnh" });
  }
};
