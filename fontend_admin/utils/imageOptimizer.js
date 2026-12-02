/**
 * Tiện ích tối ưu hóa Image Pipeline cho ứng dụng quản trị DeliveryFood Admin
 * - Tự động transform kích thước ảnh thông qua Cloudinary CDN (On-The-Fly Resizing)
 * - Chuyển đổi định dạng sang WebP (f_auto) và nén chất lượng tự động (q_auto)
 * - Việc lưu đệm (cache RAM + đĩa) do expo-image đảm nhiệm qua cachePolicy="memory-disk"
 */

export function getOptimizedImageUrl(originalUrl, targetWidth = 160, targetHeight = 160) {
  if (!originalUrl || typeof originalUrl !== "string") {
    return "https://via.placeholder.com/150";
  }

  const trimmed = originalUrl.trim();

  // Kiểm tra nếu là ảnh lưu trữ trên Cloudinary
  if (trimmed.includes("cloudinary.com") && trimmed.includes("/upload/")) {
    const transformParams = `w_${targetWidth},h_${targetHeight},c_fill,q_auto,f_auto`;
    
    // Nếu URL đã có các tham số transform trước đó, thay thế bằng tham số mới
    if (/\/upload\/[a-zA-Z0-9_,.-]+\//.test(trimmed) && !trimmed.includes("/upload/v")) {
      return trimmed.replace(/\/upload\/[a-zA-Z0-9_,.-]+\//, `/upload/${transformParams}/`);
    }

    return trimmed.replace("/upload/", `/upload/${transformParams}/`);
  }

  return trimmed;
}
