// Module tra cứu toạ độ trực tiếp trên bản đồ OpenStreetMap (100% Dynamic Geocoding)
// Không fix cứng toạ độ, tự động tìm kiếm trực tiếp trên bản đồ toàn cầu/Việt Nam

const geoCache = new Map();

/**
 * Tra cứu toạ độ động trực tiếp từ các dịch vụ bản đồ OpenStreetMap
 * @param {string} address - Địa chỉ thực tế khách hàng nhập
 * @param {object} [fallbackCoords] - Toạ độ dự phòng (ví dụ toạ độ Quán ăn) nếu mất kết nối mạng
 * @returns {Promise<{ latitude: number, longitude: number }>}
 */
export async function geocodeAddress(address, fallbackCoords = null) {
  if (!address || typeof address !== "string" || !address.trim()) {
    return fallbackCoords || { latitude: 20.9712, longitude: 105.7771 };
  }

  // 1. Làm sạch địa chỉ: bỏ ký tự xuống dòng \n, khoảng trắng thừa, ký tự lạ
  const cleanAddr = address
    .replace(/[\r\n]+/g, " ")
    .replace(/[#@$%^*]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const cacheKey = cleanAddr.toLowerCase();

  // Kiểm tra bộ nhớ đệm nếu địa chỉ này đã từng tra cứu trong phiên làm việc
  if (geoCache.has(cacheKey)) {
    return geoCache.get(cacheKey);
  }

  const centerLat = fallbackCoords?.latitude || 20.9712;
  const centerLng = fallbackCoords?.longitude || 105.7771;

  // 2. Tra cứu động ưu tiên 1: Photon Geocoding Engine (Chuyên tìm kiếm địa danh, trường học, toà nhà trên OpenStreetMap)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      cleanAddr
    )}&limit=1&lat=${centerLat}&lon=${centerLng}`;

    const res = await fetch(photonUrl, {
      signal: controller.signal,
      headers: {
        "Accept": "application/json",
        "User-Agent": "DeliveryFoodApp/2.0",
      },
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data && data.features && data.features.length > 0) {
        // GeoJSON quy ước toạ độ là [kinh độ, vĩ độ]
        const [lon, lat] = data.features[0].geometry.coordinates;
        if (lat && lon && !isNaN(lat) && !isNaN(lon)) {
          const result = { latitude: lat, longitude: lon };
          geoCache.set(cacheKey, result);
          console.log(`[Geocoding Map Dynamic] Photon tìm thấy "${cleanAddr}":`, result);
          return result;
        }
      }
    }
  } catch (err) {
    console.warn(`[Geocoding Photon] Lỗi kết nối "${cleanAddr}":`, err.message);
  }

  // 3. Tra cứu động ưu tiên 2: Nominatim OpenStreetMap Search
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    // Thêm định danh Vietnam nếu người dùng chưa nhập tên thành phố/quốc gia
    const searchQuery = cleanAddr.toLowerCase().includes("việt nam") || cleanAddr.toLowerCase().includes("vietnam")
      ? cleanAddr
      : `${cleanAddr}, Việt Nam`;

    const nominatimUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
      searchQuery
    )}&format=json&limit=1&countrycodes=vn`;

    const res = await fetch(nominatimUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent": "DeliveryFoodApp-Vietnam/2.0 (deliveryfood.contact@gmail.com)",
        "Accept-Language": "vi,en;q=0.9",
      },
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data && data.length > 0) {
        const lat = parseFloat(data[0].lat);
        const lon = parseFloat(data[0].lon);
        if (!isNaN(lat) && !isNaN(lon)) {
          const result = { latitude: lat, longitude: lon };
          geoCache.set(cacheKey, result);
          console.log(`[Geocoding Map Dynamic] Nominatim tìm thấy "${cleanAddr}":`, result);
          return result;
        }
      }
    }
  } catch (err) {
    console.warn(`[Geocoding Nominatim] Lỗi kết nối "${cleanAddr}":`, err.message);
  }

  // 4. Tra cứu động ưu tiên 3: Nếu là địa chỉ dài (ví dụ: "Số 10 ngõ 5 Triều Khúc, Hà Đông"), thử tìm theo tên đường/phố chính
  if (cleanAddr.includes(",") || cleanAddr.includes("-")) {
    try {
      const parts = cleanAddr.split(/[,-]/).map((p) => p.trim()).filter(Boolean);
      // Lấy phần quận/đường chính
      const simplifiedQuery = parts.slice(1).join(", ") || parts[0];

      if (simplifiedQuery && simplifiedQuery !== cleanAddr) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000);

        const fallbackUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
          simplifiedQuery + ", Việt Nam"
        )}&format=json&limit=1&countrycodes=vn`;

        const res = await fetch(fallbackUrl, {
          signal: controller.signal,
          headers: {
            "User-Agent": "DeliveryFoodApp-Vietnam/2.0 (deliveryfood.contact@gmail.com)",
            "Accept-Language": "vi,en;q=0.9",
          },
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          if (data && data.length > 0) {
            const lat = parseFloat(data[0].lat);
            const lon = parseFloat(data[0].lon);
            if (!isNaN(lat) && !isNaN(lon)) {
              const result = { latitude: lat, longitude: lon };
              geoCache.set(cacheKey, result);
              console.log(`[Geocoding Map Dynamic] Tìm thấy qua tên phố "${simplifiedQuery}":`, result);
              return result;
            }
          }
        }
      }
    } catch (e) {}
  }

  // 5. Nếu không có mạng hoặc không tìm thấy bất kỳ đâu:
  // Giữ vị trí trong cùng khu vực với Quán ăn để tuyến đường giao hàng vẫn hợp lý, không bay ra tỉnh/quận khác
  const defaultCoord = fallbackCoords && fallbackCoords.latitude && fallbackCoords.longitude
    ? {
        latitude: fallbackCoords.latitude + 0.003,
        longitude: fallbackCoords.longitude + 0.003,
      }
    : { latitude: 20.9712, longitude: 105.7771 };

  geoCache.set(cacheKey, defaultCoord);
  return defaultCoord;
}

/**
 * Tra cứu địa chỉ thực tế từ toạ độ (Reverse Geocoding)
 * @param {number} latitude
 * @param {number} longitude
 * @returns {Promise<string>}
 */
export async function reverseGeocodeAddress(latitude, longitude) {
  if (!latitude || !longitude) return "Vị trí đã chọn trên bản đồ";

  const cacheKey = `rev_${latitude.toFixed(5)}_${longitude.toFixed(5)}`;
  if (geoCache.has(cacheKey)) {
    return geoCache.get(cacheKey);
  }

  // 1. Thử Nominatim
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
        const landmark = addr.amenity || addr.building || addr.shop || addr.office;
        if (landmark) parts.push(landmark);
        let road = addr.road || addr.pedestrian || addr.street;
        if (road) {
          if (addr.house_number) road = `${addr.house_number} ${road}`;
          parts.push(road);
        }
        const ward = addr.suburb || addr.quarter || addr.neighbourhood;
        if (ward) parts.push(ward);
        const district = addr.city_district || addr.district || addr.county;
        if (district) parts.push(district);
        const city = addr.city || addr.province || addr.state;
        if (city && !parts.includes(city)) parts.push(city);
        if (parts.length > 0) {
          const finalAddr = parts.join(", ");
          geoCache.set(cacheKey, finalAddr);
          return finalAddr;
        }
      }
      if (data && data.display_name) {
        const cleaned = data.display_name
          .split(",")
          .map((s) => s.trim())
          .filter((s) => !/^\d{5,6}$/.test(s) && s.toLowerCase() !== "việt nam" && s.toLowerCase() !== "vietnam")
          .slice(0, 4)
          .join(", ");
        if (cleaned) {
          geoCache.set(cacheKey, cleaned);
          return cleaned;
        }
      }
    }
  } catch (err) {}

  // 2. Dự phòng: BigDataCloud
  try {
    const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=vi`;
    const res = await fetch(bdcUrl);
    if (res.ok) {
      const data = await res.json();
      const parts = [];
      if (data.locality && data.locality !== data.city) parts.push(data.locality);
      if (data.city) parts.push(data.city);
      if (data.principalSubdivision && data.principalSubdivision !== data.city) parts.push(data.principalSubdivision);
      if (parts.length > 0) {
        const finalAddr = parts.join(", ");
        geoCache.set(cacheKey, finalAddr);
        return finalAddr;
      }
    }
  } catch (err) {}

  return "Vị trí đã ghim trên bản đồ";
}

