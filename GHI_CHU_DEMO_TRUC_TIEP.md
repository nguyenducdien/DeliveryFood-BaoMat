# GHI CHÚ DEMO TRỰC TIẾP CHO GIÁO VIÊN

Gói ứng dụng: `com.deliveryfood.app`. Chỉ demo ứng dụng **Khách hàng** (bản **release**, đã cài và đăng nhập sẵn).

---

## 1. Những phần NÊN demo trực tiếp

| # | Demo | Cách làm | Giáo viên thấy gì |
|---|---|---|---|
| 1 | **Overdraw** | Bật Debug GPU Overdraw trên máy bản After, mở `HomeScreen`, `FoodListScreen`, `OrderHistoryScreen`, `MyFavouriteScreen`; đặt cạnh ảnh chụp Before đã chuẩn bị | Màn hình từ đỏ chuyển sang xanh dương và xanh lá (phần ấn tượng nhất) |
| 2 | **Lướt nhanh danh sách nhiều món** | Lướt nhanh `FoodListScreen` với dữ liệu seed (300–500 món), rồi chạy `gfxinfo` | Mượt, kèm số Janky Frames cụ thể |
| 3 | **Ảnh gốc và ảnh đã resize** | Mở hai URL Cloudinary cạnh nhau trong trình duyệt, cho xem dung lượng | Vài MB xuống vài chục KB; giải thích công thức Bitmap `Width × Height × 4` |
| 4 | **Cache khi offline** | Duyệt các màn hình có ảnh, bật chế độ máy bay, mở lại | Ảnh vẫn hiện (`expo-image` cache hoạt động trên Android) |
| 5 | **Tìm kiếm có debounce** | Gõ nhanh một từ khóa dài, đồng thời cho xem số request (log backend hoặc Network) | Một request thay vì một request cho mỗi phím gõ |
| 6 | **RAM bằng một lệnh** | `dumpsys meminfo` sau khi lướt hết danh sách, so với số Before đã đo | Con số RAM thật ngay trước mặt giáo viên |

### Phần giải thích bằng mã nguồn (mở sẵn, không chạy)
- **`getItemLayout` và chỉ số dòng:** với `numColumns=2`, `index` là chỉ số dòng, không phải chỉ số món (`FoodListScreen.js`).
- **Các lớp nền chồng nhau:** `App.js` (theme nền trong suốt, bỏ nền `View` gốc); từ 5 lớp nền toàn màn hình còn 2 (window và container).
- **`imageOptimizer.js`:** hàm chèn tham số vào URL Cloudinary.

---

## 2. Những phần KHÔNG nên làm trực tiếp
- Build ứng dụng (mất nhiều phút, dễ lỗi `PATH`/Gradle).
- React DevTools Profiler và Android Studio Profiler (cài đặt nặng, dễ lỗi kết nối): dùng ảnh chụp đã chuẩn bị.
- Seed hoặc xóa dữ liệu thật trước mặt giáo viên.
- Đổi qua lại bản Before và After bằng cách cài lại (cùng `applicationId`, mất vài phút).

### Xử lý phần "Before"
Chọn một trong các cách:
- **Hai máy:** một máy bản Before, một máy bản After đặt cạnh nhau (trực quan nhất).
- **Video quay sẵn bản Before** (30–60 giây fling, có overlay FPS) phát cạnh bản After chạy thật.
- Hoặc bổ sung màn hình "Performance Lab" với công tắc bật/tắt từng kỹ thuật (chưa làm, nói nếu cần).

---

## 3. Lệnh dán sẵn (mở file này khi demo, không gõ tay)

```bash
# --- Overdraw ---
adb shell setprop debug.hwui.overdraw show    # bật, rồi force-stop và mở lại app
adb shell setprop debug.hwui.overdraw false   # tắt

# --- Janky Frames khi lướt (chạy theo thứ tự) ---
adb shell dumpsys gfxinfo com.deliveryfood.app reset
# --- RAM ---
adb shell dumpsys meminfo com.deliveryfood.app | grep -E "TOTAL|Native Heap|Graphics"

# --- Dừng app giữa các lần demo ---
adb shell am force-stop com.deliveryfood.app

# --- Chụp / quay màn hình dự phòng ---
adb exec-out screencap -p > shot.png
adb shell screenrecord --time-limit 60 /sdcard/demo.mp4 && adb pull /sdcard/demo.mp4
```

URL ảnh để so sánh (thay bằng ảnh món thật của bạn; chèn tham số sau `/upload/`):
```
Gốc:    https://res.cloudinary.com/<cloud>/image/upload/<đường dẫn ảnh>
Resize: https://res.cloudinary.com/<cloud>/image/upload/w_220,h_220,c_fill,q_auto,f_auto/<đường dẫn ảnh>
```

---

## 4. Chuẩn bị trước buổi demo
- [ ] Máy sạc đầy, bản **release** đã cài, đã đăng nhập.
- [ ] Backend đang chạy, cùng mạng Wi-Fi với máy.
- [ ] Đã seed dữ liệu **trước** buổi trình bày (`seedFoods.js`, `seedOrders.js`); nhớ `--clean` sau khi xong.
- [ ] Đã duyệt qua các màn hình để cache sẵn sàng cho demo offline.
- [ ] Máy tính đã kết nối `adb` (`adb devices` thấy thiết bị).
- [ ] Đã mở sẵn các tab: URL ảnh gốc và resize, file này, các đoạn mã cần giải thích.
- [ ] Ảnh chụp Overdraw Before và After, video fling Before, ảnh Profiler đã sẵn sàng.
- [ ] **Dự phòng:** ảnh chụp và video của mọi demo, phòng mạng hoặc thiết bị gặp sự cố.
- [ ] Đã chạy thử toàn bộ kịch bản ít nhất một lần.

---

## 5. Gợi ý bố cục 10–12 phút
1. 1 phút: nêu vấn đề (màn hình đỏ, danh sách giật).
2. 3 phút: demo 1 và 2 (Overdraw, lướt danh sách).
3. 2 phút: demo 3 (ảnh gốc và ảnh resize).
4. 2 phút: demo 4 và 5 (cache offline, tìm kiếm).
5. 2 phút: giải thích mã nguồn (`getItemLayout`, nền trong suốt).
6. 1–2 phút: số liệu Before/After, hạn chế, hướng phát triển.

---

## 6. Câu hỏi có thể gặp
- **Vì sao đo bằng release?** Bản development chạy JavaScript ở chế độ dev (React kiểm tra thêm ở mỗi lần render, mã không tối ưu) nên chậm hơn rõ rệt.
- **Bỏ bóng đổ có đánh đổi gì?** Thẻ phẳng hơn, dùng viền mảnh thay bóng; đổi lại giảm một lớp vẽ mỗi thẻ.
- **Hermes liên quan gì?** Hermes chạy JavaScript và cải thiện khởi động; không giải quyết layout, Overdraw hay Bitmap.
- **Vì sao `force-cache` không đủ?** Thuộc tính `cache` của `<Image>` gốc chỉ có hiệu lực trên iOS; vì vậy dùng `expo-image`.
- **Vì sao `getItemLayout` ban đầu bị giật?** Với `numColumns=2`, `index` là chỉ số dòng; code cũ tính theo chỉ số món nên sai vị trí khi danh sách dài.
- **Số liệu có đáng tin không?** Cùng máy, cùng dữ liệu, 3 lần lặp, có file minh chứng trong `docs/evidence/`.
- **Hạn chế?** Chưa có phân trang; `getItemLayout` giả định mọi thẻ cao bằng nhau; Reanimated đã cài nhưng chưa dùng.
