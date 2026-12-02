# HƯỚNG DẪN KIỂM THỬ HIỆU NĂNG DELIVERYFOOD (BEFORE / AFTER)

Mục đích: đo cùng một thao tác ở **bản trước tối ưu (Before)** và **bản sau tối ưu (After)** để có số liệu và hình ảnh điền vào các ô `[[...]]` trong báo cáo (`CHUYEN_DE_TOI_UU_GIAO_DIEN_DO_HOA.md`, `Tieu_Luan_Toi_Uu_Hieu_Nang_DeliveryFood.docx`). Chỉ đo ứng dụng **Khách hàng** (`frontend`).

> Nguyên tắc: **chỉ một thứ thay đổi giữa hai lần đo là phiên bản mã nguồn.** Cùng máy, cùng dữ liệu, cùng thao tác, cùng mạng.

---

## 1. Chuẩn bị

### 1.1. Thiết bị và môi trường
- **Dùng máy Android thật** (emulator chỉ để thử nhanh, không dùng số liệu của emulator trong báo cáo). Máy tầm trung càng tốt vì khác biệt lộ rõ.
- Ghi lại: tên máy, chip, RAM, phiên bản Android, tần số quét (điền vào mục 4.1.1 của báo cáo):
  ```bash
  adb shell getprop ro.product.model
  adb shell getprop ro.build.version.release
  adb shell wm size
  adb shell dumpsys display | grep -i "fps"
  adb shell cat /proc/meminfo | head -1
  ```
- Điều kiện giống nhau mọi lần đo: pin > 50%, tắt chế độ tiết kiệm pin, độ sáng cố định, cùng mạng Wi-Fi, đóng các ứng dụng khác, để máy nguội giữa các lần đo.
- Giữ nguyên cài đặt animation mặc định của Android.

### 1.2. Dữ liệu thử nghiệm
Danh sách ngắn không bộc lộ hiệu quả của windowing và `getItemLayout`, nên cần đủ dữ liệu (đăng nhập bằng tài khoản trong `README.md`):
- **≥ 200 món ăn** (nên 300–500 để thấy rõ), có ảnh Cloudinary độ phân giải lớn.
- **≥ 100 đơn hàng** cho tài khoản dùng để đo (`OrderHistoryScreen`).
- Ít nhất 1 sự kiện đang diễn ra (banner `PromoSwiper`), và nếu có thể một sự kiện có ≥ 100 món (cho `TC-14`).

Nếu thiếu dữ liệu, dùng hai script trong `backend/scripts/` (chạy từ thư mục `backend`; lần đầu cần `npm ci`):
```bash
# Nhân bản món từ món có sẵn (ảnh có URL riêng để Before không bị cache gộp); xem trước bằng --dry
node scripts/seedFoods.js --count 300 --dry
node scripts/seedFoods.js --count 300

# Đơn hàng giả (đã giao / đã hủy) cho tài khoản đo
node scripts/seedOrders.js --email <email-tài-khoản-đo> --count 200 --dry
node scripts/seedOrders.js --email <email-tài-khoản-đo> --count 200

# Sau khi đo xong: xóa sạch dữ liệu seed (đánh dấu bằng tiền tố "[SEED]")
node scripts/seedOrders.js --clean
node scripts/seedFoods.js --clean
```
Món seed hiện với **mọi người dùng** trong lúc còn tồn tại, nên chỉ seed ngay trước khi đo và xóa ngay sau đó. Hãy sao lưu DB trước khi chạy.

Cả hai lần đo (Before và After) phải dùng **cùng backend, cùng tài khoản, cùng bộ dữ liệu**. Kiểm tra `frontend/api/config.js` trỏ đúng địa chỉ backend.

### 1.3. Hai bản build
Build bằng **release** cho các số đo hiệu năng (khung hình, RAM, mạng), vì bản development chậm hơn và làm sai lệch số liệu.

```bash
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
```

**Bản After** (mã nguồn hiện tại): nên commit trước và gắn tag để sau này tái lập được.
```bash
cd ~/Desktop/DeliveryFood
git add -A && git commit -m "after: optimization"
git tag after-optimize
cd frontend && npx expo run:android --variant release
```

**Bản Before** (trước khi áp dụng tối ưu: commit `15a955e`). Dùng worktree để không đụng vào thư mục chính:
```bash
cd ~/Desktop/DeliveryFood
git worktree add ../DeliveryFood-before 15a955e
cd ../DeliveryFood-before/frontend
npm install
# chép lại frontend/api/config.js nếu địa chỉ backend khác
npx expo run:android --variant release
```
Hai bản có cùng `applicationId` (`com.deliveryfood.app`) nên **cài bản nào thì ghi đè bản kia**. Đo xong một bản rồi mới cài bản còn lại. Mỗi lần cài, đăng nhập lại.

> **Đo trên bản release.** Bản development chạy JavaScript ở chế độ dev (React kiểm tra thêm ở mỗi lần render, mã không tối ưu, `FlatList` bật thêm bộ theo dõi fill rate) nên chậm hơn rõ rệt và danh sách dài có thể giật dù bản release vẫn mượt. Đừng đánh giá hiệu năng trên bản dev.

> Lưu ý: số FPS của **JS Thread** chỉ đo được bằng React Native Performance Monitor, mà công cụ này chỉ có trên **bản development**. Vì vậy: FPS/Janky Frames (UI) đo trên bản release bằng `dumpsys gfxinfo`; JS FPS đo trên bản development (`npx expo run:android`) và ghi rõ trong báo cáo.

### 1.4. Thư mục lưu minh chứng
```bash
mkdir -p docs/evidence/{TC-01,TC-02,TC-03,TC-04,TC-05,TC-06,TC-07,TC-08,TC-09,TC-10,TC-11,TC-12}/{before,after}
```
Đặt tên file: `docs/evidence/TC-01/before/run1_gfxinfo.txt`, `run1_fling.mp4`, `run1_overdraw_home.png`...

---

## 2. Lệnh đo cơ bản

Gói ứng dụng: `com.deliveryfood.app`.

| Cần đo | Lệnh | Đọc kết quả |
|---|---|---|
| Janky Frames, FPS (UI) | `adb shell dumpsys gfxinfo com.deliveryfood.app reset` (trước), rồi `adb shell dumpsys gfxinfo com.deliveryfood.app > gfx.txt` (sau) | `Total frames rendered`, `Janky frames` (số và %), các `percentile` |
| RAM, Bitmap | `adb shell dumpsys meminfo com.deliveryfood.app > mem.txt` | `TOTAL PSS` (RAM), `Native Heap` và `Graphics` (phần ảnh) |
| Overdraw | `adb shell setprop debug.hwui.overdraw show` rồi mở lại app | Màu trên màn hình (chụp ảnh) |
| Tắt Overdraw | `adb shell setprop debug.hwui.overdraw false` | |
| Chụp màn hình | `adb exec-out screencap -p > shot.png` | |
| Quay màn hình | `adb shell screenrecord --time-limit 60 /sdcard/x.mp4` rồi `adb pull /sdcard/x.mp4` | Video (tối đa 180 giây mỗi lần) |
| Dừng app giữa các lần đo | `adb shell am force-stop com.deliveryfood.app` | |

Cách tính từ `gfxinfo`:
- **Janky Frames mỗi phút** = `Janky frames` ÷ (thời gian đo tính bằng phút).
- **FPS trung bình** ≈ `Total frames rendered` ÷ thời gian đo (giây). Chỉ đúng khi màn hình cuộn liên tục suốt lúc đo.

Cách đo bằng giao diện:
- **Overdraw:** *Cài đặt → Tùy chọn nhà phát triển → Debug GPU overdraw → Show overdraw areas*. Có thể dùng thay cho lệnh `setprop`.
- **Perf Monitor (bản development):** `adb shell input keyevent 82` → *Show Perf Monitor* (đọc UI FPS, JS FPS).
- **Bộ nhớ và mạng:** Android Studio → *View → Tool Windows → Profiler*, chọn thiết bị và tiến trình, xem *Memory* và *Network*.
- **Đếm re-render:** `npx react-devtools` (bản development), tab *Profiler* hoặc bật *Highlight updates when components render*.

### Cuộn tự động cho kết quả lặp lại được
Dùng thao tác vuốt bằng `adb` để mỗi lần đo giống hệt nhau (kích thước màn hình lấy bằng `adb shell wm size`; ví dụ 1080×2400):
```bash
# 60 giây fling liên tục (mỗi lần vuốt khoảng 0.4 giây)
for i in $(seq 1 150); do adb shell input swipe 540 1800 540 600 150; done
```
Vuốt lên và vuốt xuống xen kẽ nếu danh sách hết: đổi chiều toạ độ ở lần lặp chẵn.

---

### 2.1. Chọn công cụ nào cho chỉ số nào
Android Studio Profiler cho những gì ở **tầng hệ thống** (bộ nhớ, mạng, CPU, luồng chính); React DevTools Profiler cho những gì **trong React** (component nào render lại, bao nhiêu lần, mất bao lâu). Hai công cụ trả lời hai câu hỏi khác nhau, không thay thế nhau. Các công cụ cần app ở chế độ debug (Performance Monitor, React DevTools, Layout Inspector, Profiler của Android Studio) chỉ dùng được ở bản development; với số đo ở development chỉ ghi **số đếm** (số lần render, số View mount), không ghi thời gian tuyệt đối.

| Cần đo | Công cụ | Loại build | Test case |
| :--- | :--- | :--- | :--- |
| UI FPS, Janky Frames | `adb shell dumpsys gfxinfo` | Release | TC-01 |
| JS FPS | Performance Monitor | Development | TC-01 |
| RAM tổng của tiến trình | `adb shell dumpsys meminfo` (hoặc Android Studio Profiler → Memory) | Release (`meminfo`) | TC-04, TC-08, TC-14 |
| Bitmap trong RAM | Android Studio Profiler → Memory (heap dump) | Development | TC-04 |
| Lưu lượng mạng, số request ảnh | Proxy (Charles/mitmproxy) hoặc Android Studio Profiler → Network | Release (proxy) hoặc Development (Profiler) | TC-05, TC-09, TC-13 |
| Mức Overdraw | Debug GPU Overdraw | Release | TC-02, TC-03 |
| Số lần re-render | React DevTools Profiler | Development | TC-06, TC-07 |
| Số View đang mount | Layout Inspector | Development | TC-08, TC-14 |
| Thời gian phản hồi (TTI) | Quay video chậm rồi đếm khung hình | Release | Bảng đối sánh |

Cách chọn nhanh khi gặp vấn đề:
1. Danh sách giật và nghi dựng quá nhiều → React DevTools (đếm render) và Layout Inspector (đếm View).
2. RAM cao, nghi ảnh lớn → Android Studio Profiler → Memory.
3. Tải lại ảnh khi quay về màn hình → Network (Profiler hoặc proxy).
4. JS FPS thấp còn UI FPS ổn → vấn đề ở JavaScript, dùng React DevTools.
5. UI FPS thấp còn JS FPS ổn → vấn đề ở vẽ hoặc ảnh, dùng Android Studio Profiler (CPU) và Debug GPU Overdraw.

## 3. Quy trình từng test case

Quy tắc chung cho **mỗi test case**:
1. Cài bản cần đo, đăng nhập, `force-stop` rồi mở lại app (khởi động nguội).
2. Làm theo các bước, đo, lưu minh chứng.
3. **Lặp 3 lần** rồi lấy trung bình. Ghi từng lần vào `docs/evidence/results.csv`.
4. Làm cho cả **Before** và **After**.

### TC-01 · Layout, fling `FoodListScreen`
1. `gfxinfo reset`, bắt đầu quay màn hình.
2. Vào danh mục món ăn (`FoodListScreen`), fling liên tục 60 giây (dùng script ở trên).
3. Lưu `gfxinfo` (Janky frames, frames rendered). Quan sát có khoảng trắng khi cuộn không.
4. Với bản development: ghi lại UI FPS và JS FPS đọc từ Perf Monitor.

→ Điền: `UI_FPS_*`, `JS_FPS_*`, `JANK_*`, `FPS_FLING_CAI_THIEN`.

### TC-02 · Overdraw các màn hình
1. Bật Overdraw (mục 2), mở lại app.
2. Chụp màn hình lần lượt: `HomeScreen`, `SearchScreen`, `FoodListScreen`, `MyFavouriteScreen`, `OrderHistoryScreen`, `MyOrderScreen`, `EventListScreen`.
3. Ghép ảnh Before và After cạnh nhau cho từng màn hình để đưa vào báo cáo.

→ Điền: `OVERDRAW_TRUOC`, `OVERDRAW_SAU`, `OVERDRAW_NHAN_XET` (ví dụ "nền hết đỏ, thẻ xanh lá").
Đây là minh chứng trực quan mạnh nhất, nên chụp cẩn thận.

### TC-03 · Overdraw khi chuyển màn hình
1. Bật Overdraw. Quay video khi chuyển qua lại giữa các tab và vào/ra màn hình chi tiết.
2. Quan sát: có lộ nền sai hoặc nhấp nháy không (kiểm tra thay đổi nền trong suốt).

→ Kết quả đạt/không đạt kèm video.

### TC-04 · Bộ nhớ khi cuộn danh sách
1. Khởi động nguội app, mở `FoodListScreen`.
2. Cuộn từ đầu đến hết 200 món (script fling).
3. Ngay sau đó lưu `dumpsys meminfo` và chụp biểu đồ Memory trong Profiler.

→ Điền: `RAM_*` (từ `TOTAL PSS`), `BITMAP_*` (từ `Native Heap` + `Graphics`, hoặc heap dump trong Profiler), `BITMAP_MOI_ANH_MB` (Bitmap ÷ số ảnh đã tải).

### TC-05 · Lưu lượng mạng một phiên lướt
1. Mở Profiler → Network (hoặc dùng proxy như Charles/mitmproxy để cộng tổng).
2. Khởi động nguội, đi từ `HomeScreen` vào `FoodListScreen`, cuộn hết danh sách.
3. Ghi tổng dữ liệu nhận được.

→ Điền: `NET_*`.
Để lấy `ANH_TRUOC_KB`, `ANH_SAU_KB`, `DUNG_LUONG_ANH_GOC_MB`: tải thử một ảnh gốc và cùng ảnh đã thêm tham số `w_220,h_220,c_fill,q_auto,f_auto` vào URL Cloudinary, xem dung lượng file (lấy trung bình trên khoảng 10 ảnh).

### TC-06 · Re-render khi thêm giỏ (Memoization)
1. Bản development, mở React DevTools Profiler.
2. Ở `FoodListScreen`, bấm *Record*, thêm 20 món vào giỏ, dừng ghi.
3. Đếm số `FoodCard` được render lại, chụp flamegraph.

→ Điền mục 4.4 (phân tích re-render).

### TC-07 · Context Splitting
1. Bản development. Ở `FoodListScreen`, ghi Profiler khi thêm món vào giỏ.
2. Kiểm tra `FoodListScreen` không re-render, và badge giỏ ở `HomeScreen` vẫn cập nhật đúng khi quay lại.

→ Đạt/không đạt kèm ảnh Profiler.

### TC-08 · Windowing
1. Mở `OrderHistoryScreen` với 100 đơn hàng, cuộn liên tục 30 giây.
2. Dùng *Layout Inspector* (Android Studio) để đếm View đang mount tại vài thời điểm, và chụp RAM.

→ So sánh số View mount và RAM giữa hai bản.

### TC-09 · Cache khi quay lại danh mục
1. Bật Network Profiler. Mở `FoodListScreen` (lần 1), thoát ra `HomeScreen`, vào lại `FoodListScreen` (lần 2).
2. Đếm số request ảnh ở lần 2.

→ After: gần như không có request ảnh. Before: tải lại.

### TC-10 · Cache offline
1. Duyệt qua các màn hình có ảnh khi có mạng.
2. Bật chế độ máy bay, mở lại các màn hình đã duyệt.
3. Quay video xem ảnh còn hiển thị không.

### TC-11 · Hồi quy giỏ hàng
Thêm món, tăng/giảm số lượng, xóa món, thanh toán. Kiểm tra badge và nội dung giỏ đúng sau từng bước. Chỉ cần đạt/không đạt kèm ghi chú.

### TC-12 · Hồi quy ảnh
Kiểm tra món không có ảnh, ảnh URL tương đối (không bắt đầu bằng `http`) và ảnh không phải Cloudinary. Ảnh phải hiển thị hoặc hiện ảnh thay thế, không lỗi.

### TC-13 · Tìm kiếm (debounce)
1. Bật Network Profiler, mở `SearchScreen`.
2. Gõ nhanh một từ khóa dài (ví dụ 8 ký tự liên tiếp), rồi xóa hết và gõ từ khóa khác.
3. Đếm số request tới `/search` hoặc `/foods`, và kiểm tra kết quả cuối cùng khớp từ khóa cuối.

→ After: số request giảm rõ rệt (mỗi lần gõ xong mới gọi), kết quả không bị ghi đè sai thứ tự. Before: một request cho mỗi phím gõ.

### TC-14 · Windowing ở `EventDetailScreen`
1. Mở một sự kiện có từ 100 món, cuộn liên tục 30 giây.
2. Dùng *Layout Inspector* đếm View đang mount tại vài thời điểm, và chụp RAM.

→ So sánh số View mount và RAM giữa hai bản (Before dựng toàn bộ món cùng lúc bằng `ScrollView`).

---

## 4. Ghi và tính kết quả

File `docs/evidence/results.csv` (mỗi dòng một lần đo):
```csv
tc,version,run,metric,value,unit,note
TC-01,before,1,janky_frames,1520,frames,60s fling
TC-01,before,1,total_frames,2400,frames,60s fling
TC-04,after,1,total_pss,180,MB,
```

Công thức điền bảng 4.3:
- **Mức cải thiện FPS** = (Sau − Trước) ÷ Trước × 100%.
- **Giảm RAM / Bitmap / băng thông / Janky Frames** = (Trước − Sau) ÷ Trước × 100%.
- **TTI nhanh gấp** = Trước ÷ Sau.
- Mỗi số trong bảng là **trung bình của 3 lần đo**. Nếu một lần lệch bất thường, đo lại và ghi chú.

---

## 5. Điền vào báo cáo

| Placeholder | Lấy từ |
|---|---|
| `UI_FPS_*`, `JANK_*` | `gfxinfo` (TC-01) |
| `JS_FPS_*` | Perf Monitor bản development (TC-01) |
| `RAM_*`, `BITMAP_*` | `meminfo` / Profiler (TC-04) |
| `NET_*`, `ANH_*`, `DUNG_LUONG_ANH_GOC_MB` | Profiler Network, so ảnh gốc và ảnh resize (TC-05) |
| `OVERDRAW_*` | Ảnh chụp TC-02 |
| `TTI_*` | Thời gian từ lúc bấm "thêm" đến lúc badge giỏ cập nhật, đo bằng video quay chậm (đếm khung hình) |
| `FPS_MUC_TIEU` | Mục tiêu tự đặt (ví dụ 58–60) |
| `TEN_THIET_BI`, `SOC_GPU`, `RAM_THIET_BI`, `ANDROID_VERSION`, `REFRESH_RATE`, `SO_LAN_DO` | Mục 1.1 (và số lần lặp = 3) |
| `PHAN_TICH_*` | Tự viết 2–3 câu dựa trên số vừa đo |

Sau khi điền xong, kiểm tra không còn placeholder:
```bash
grep -n "\[\[" CHUYEN_DE_TOI_UU_GIAO_DIEN_DO_HOA.md
```
Trong file `.docx`: dùng *Find* tìm `[[`, và bỏ tô vàng.

---

## 6. Mẹo để kết quả rõ ràng và thuyết phục
- **Ghép ảnh cạnh nhau** (Before | After) cho Overdraw và biểu đồ RAM. Hai ảnh cùng kích thước, cùng trục.
- **Video fling hai bản**, mỗi bản khoảng 30 giây, có overlay Perf Monitor (bản development) để thấy FPS tụt.
- Mỗi số trong bảng nên có **một file minh chứng** tương ứng trong `docs/evidence/`.
- Ghi rõ điều kiện đo (máy, bản build, số lần lặp) ngay dưới bảng kết quả.
- Nếu một chỉ số **không cải thiện** hoặc cải thiện ít, vẫn ghi đúng và giải thích nguyên nhân. Trung thực có giá trị hơn con số đẹp.

## 7. Lỗi thường gặp
| Hiện tượng | Cách xử lý |
|---|---|
| `gradlew: Permission denied` / `EACCES` | `chmod +x frontend/android/gradlew` |
| `Cannot run program "node"` trong Android Studio | Studio không thấy `node` trong `PATH`; build bằng terminal (`npx expo run:android`) hoặc xem hướng dẫn đặt `PATH` cho Studio |
| Build dùng sai JDK | `export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"` |
| `gfxinfo` ra 0 frame | App chưa vẽ gì sau `reset`; thực hiện thao tác rồi đọc lại |
| Overdraw không hiện sau `setprop` | `force-stop` rồi mở lại app, hoặc bật trong Tùy chọn nhà phát triển |
| Số liệu dao động lớn giữa các lần | Để máy nguội, đóng ứng dụng khác, đo lại và dùng trung bình |

## 8. Checklist trước khi nộp
- [ ] Có đủ ảnh/video minh chứng cho từng test case ở cả Before và After.
- [ ] Mỗi số trong bảng 4.3 là trung bình của 3 lần đo.
- [ ] Đã điền thông tin thiết bị (mục 4.1.1).
- [ ] Không còn `[[` trong báo cáo, đã bỏ tô vàng.
- [ ] Đã mở file `.docx` bằng Word để kiểm tra bố cục.
- [ ] Đã kiểm tra các URL ở mục Tài liệu tham khảo.
