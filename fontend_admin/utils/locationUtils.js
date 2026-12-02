import i18n from "../i18n";

/**
 * Chuyển toạ độ GPS thành địa chỉ thực tế (Tên toà nhà, đường, phường, quận, tỉnh)
 * Hỗ trợ tiếng Việt, chạy trên React Native native fetch (không bị giới hạn bởi browser fetch trong WebView)
 */
export async function reverseGeocodeCoords(latitude, longitude) {
  if (!latitude || !longitude) return "";

  // 1. Thử gọi Nominatim OpenStreetMap (đầy đủ chi tiết số nhà, tên đường, phường/xã)
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1&accept-language=vi`;
    const res = await fetch(nomUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent": "DeliveryFoodApp/2.0 (contact@deliveryfood.vn)",
        "Accept-Language": "vi,en;q=0.9",
      },
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      if (data && data.address) {
        const addr = data.address;
        const parts = [];

        // Địa danh đặc thù: trường học, toà nhà, bệnh viện...
        const landmark =
          addr.amenity ||
          addr.building ||
          addr.shop ||
          addr.office ||
          addr.tourism ||
          addr.leisure;
        if (landmark) parts.push(landmark);

        // Số nhà + tên đường
        let road = addr.road || addr.pedestrian || addr.street;
        if (road) {
          if (addr.house_number) {
            road = `${addr.house_number} ${road}`;
          }
          parts.push(road);
        }

        // Phường / Xã
        const ward =
          addr.suburb || addr.quarter || addr.neighbourhood || addr.village;
        if (ward && !parts.includes(ward)) parts.push(ward);

        // Quận / Huyện / Thị xã
        const district =
          addr.city_district || addr.district || addr.county || addr.town;
        if (district && !parts.includes(district)) parts.push(district);

        // Tỉnh / Thành phố
        const city = addr.city || addr.province || addr.state;
        if (city && !parts.includes(city)) parts.push(city);

        if (parts.length > 0) {
          return parts.join(", ");
        }
      }

      if (data && data.display_name) {
        // Lấy 4 cụm đầu tiên của display_name, bỏ qua mã bưu chính / Việt Nam
        const cleaned = data.display_name
          .split(",")
          .map((s) => s.trim())
          .filter(
            (s) =>
              !/^\d{5,6}$/.test(s) &&
              s.toLowerCase() !== "việt nam" &&
              s.toLowerCase() !== "vietnam"
          )
          .slice(0, 4)
          .join(", ");
        if (cleaned) return cleaned;
      }
    }
  } catch (err) {
    // Thử phương án dự phòng
  }

  // 2. Dự phòng: BigDataCloud Reverse Geocode Client API
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=vi`;
    const res = await fetch(bdcUrl, { signal: controller.signal });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      const parts = [];
      if (data.locality && data.locality !== data.city) parts.push(data.locality);
      if (data.city) parts.push(data.city);
      if (data.principalSubdivision && data.principalSubdivision !== data.city) {
        parts.push(data.principalSubdivision);
      }
      if (parts.length > 0) return parts.join(", ");
    }
  } catch (err) {}

  return i18n.t("location.selected_on_map", "Vị trí đã chọn trên bản đồ");
}

/**
 * Hiển thị địa chỉ thân thiện, không hiển thị toạ độ thô
 */
export function formatFriendlyAddress(address) {
  if (!address || typeof address !== "string") return i18n.t("location.on_map", "Vị trí trên bản đồ");
  const trimmed = address.trim();
  if (
    trimmed.startsWith("Toạ độ:") ||
    trimmed.startsWith("Tọa độ:") ||
    trimmed.startsWith("GPS:") ||
    /^\d+\.\d+,\s*\d+\.\d+$/.test(trimmed)
  ) {
    return i18n.t("location.pinned_on_map", "Vị trí đã ghim trên bản đồ");
  }
  return trimmed;
}
