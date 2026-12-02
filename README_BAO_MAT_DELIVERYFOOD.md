# ĐỒ ÁN AN TOÀN VÀ BẢO MẬT ỨNG DỤNG DI ĐỘNG (ANDROID)
## HỆ THỐNG ĐẶT VÀ GIAO ĐỒ ĂN TRỰC TUYẾN - DELIVERYFOOD
**Học phần:** An toàn và Bảo mật trong Phát triển Ứng dụng Di động  
**Kiến trúc:** React Native (Client/Shipper/Admin) + Node.js/Express Backend + MongoDB + Socket.io  

---

## MỤC LỤC
1. [Tổng quan Kiến trúc Hệ thống](#1-tổng-quan-kiến-trúc-hệ-thống)
2. [Những gì Dự án HIỆN TẠI ĐÃ CÓ về Bảo mật (Đã rà soát Code)](#2-những-gì-dự-án-hiện-tại-đã-có-về-bảo-mật)
3. [Các Lỗ hổng & Điểm yếu Bảo mật đang tồn tại (Vấn đề cần khắc phục)](#3-các-lỗ-hổng--điểm-yếu-bảo-mật-đang-tồn-tại)
4. [Những việc CẦN LÀM THÊM (Kế hoạch hành động theo từng File)](#4-những-việc-cần-làm-thêm-kế-hoạch-hành-động-theo-từng-file)
5. [Kịch bản Kiểm thử & Demo Báo cáo (PoC Scenarios)](#5-kịch-bản-kiểm-thử--demo-báo-cáo-poc-scenarios)

---

## 1. TỔNG QUAN KIẾN TRÚC HỆ THỐNG

Dự án gồm 3 thành phần chính:
- **`frontend` (Mobile App Khách hàng):** React Native (Expo) - Cho phép duyệt món, thêm giỏ hàng, đặt hàng và theo dõi lộ trình shipper thời gian thực qua bản đồ Leaflet & Socket.io.
- **`fontend_admin` (Mobile App Quản trị & Shipper):** React Native (Expo) - 
  - *Shipper:* Nhận đơn, lấy tọa độ GPS từ chip thiết bị (`expo-location`), dẫn đường và bắn tọa độ di chuyển lên server.
  - *Admin:* Quản lý thực đơn, duyệt đơn, phân công shipper, thống kê doanh thu.
- **`BE/DeliveryFood-BE` (Backend Server):** Node.js / Express / MongoDB / Socket.io - Cung cấp toàn bộ RESTful API và kênh truyền thời gian thực.

---

## 2. NHỮNG GÌ DỰ ÁN HIỆN TẠI ĐÃ CÓ VỀ BẢO MẬT

Qua rà soát trực tiếp mã nguồn Frontend và Backend (`BE/DeliveryFood-BE`), hệ thống **ĐÃ CÓ** các nền tảng bảo mật sau:

### Phía Backend (`BE/DeliveryFood-BE`):
1. ✅ **Băm mật khẩu người dùng (Bcrypt):** Trong `controllers/authController.js`, mật khẩu đăng ký được băm một chiều bằng `bcrypt.hash(password, 10)` trước khi lưu vào MongoDB.
2. ✅ **Xác thực JWT Token kép:** Có cấp cặp mã `access_token` (ngắn hạn) và `refresh_token` khi đăng nhập.
3. ✅ **Middleware phân quyền cơ bản:** Trong `controllers/middlewareController.js`, đã có các hàm:
   - `verifiedToken`: Kiểm tra token hợp lệ.
   - `verifyAdminAuth`: Kiểm tra quyền `user.role === 'admin'`.
   - `verifyShipperAuth`: Kiểm tra quyền `user.role === 'shipper' || 'admin'`.
4. ✅ **Mã hóa đường truyền:** Toàn bộ API hoạt động trên giao thức HTTPS (khi deploy lên Render).

### Phía Mobile App Android (`frontend` & `fontend_admin`):
5. ✅ **Phân quyền giao diện (UI Routing):** Trong `fontend_admin/navigation/AppNavigator.js`, app tự động phân luồng: nếu role là `shipper` thì chỉ nạp tab Shipper, nếu role là `admin` thì nạp tab Quản trị.
6. ✅ **Quản lý quyền hạn Android (Runtime Permissions):** Đã xin cấp quyền `ACCESS_FINE_LOCATION` trước khi lấy vị trí thiết bị.
7. ✅ **Sẵn sàng biến định danh GPS:** Trong `ShipperMapScreen.js` đã có sẵn trường `isRealGps: isReal` khi phát dữ liệu qua Socket.io.
8. ✅ **Đã cài sẵn thư viện mã hóa phần cứng:** Trong `frontend/package.json` đã có sẵn thư viện `"react-native-keychain": "^10.0.0"`.

---

## 3. CÁC LỖ HỔNG & ĐIỂM YẾU BẢO MẬT ĐANG TỒN TẠI

Mặc dù có khung cơ bản, nhưng khi kiểm tra chi tiết logic nghiệp vụ, hệ thống đang tồn tại **6 lỗ hổng nghiêm trọng** (chuẩn theo OWASP Mobile & OWASP API Top 10):

### ❌ Lỗ hổng 1: Lỗ hổng BOLA / IDOR (Broken Object-Level Authorization - Nguy hiểm số 1)
* **Vị trí file:** `BE/DeliveryFood-BE/controllers/orderController.js` (dòng 286 và dòng 666).
* **Thực trạng:**
  - Hàm `getOrderDetail`: Truy vấn đơn hàng `Order.findOne({ _id: req.params.id })` **nhưng không hề kiểm tra xem đơn hàng đó có thuộc về `req.user.id` hay không!**
  - Hàm `getOrderTracking`: Truy vấn `Order.findById(orderId)` cũng **không kiểm tra quyền sở hữu**.
* **Nguy cơ:** Khách hàng A chỉ cần lấy Token của mình, dùng Postman gọi `GET /order/<ID_Đơn_Của_Khách_B>` hoặc `GET /order/track/<ID_Đơn_Của_Khách_B>` là đọc trọn vẹn Họ tên, SĐT, Địa chỉ nhà riêng, tọa độ GPS và món ăn của Khách hàng B.

### ❌ Lỗ hổng 2: Socket.io không phân quyền Room (Nghe lén tọa độ GPS)
* **Vị trí file:** `BE/DeliveryFood-BE/app.js` (dòng 35–38).
* **Thực trạng:**
  ```javascript
  socket.on("join_order", (orderId) => {
    socket.join(`order_${orderId}`);
  });
  ```
* **Nguy cơ:** Bất kỳ ai kết nối vào Socket.io chỉ cần gửi sự kiện `join_order` kèm theo một `orderId` là có thể nghe lén trực tiếp toàn bộ tọa độ GPS thời gian thực của Shipper và Khách hàng mà không bị kiểm tra quyền sở hữu.

### ❌ Lỗ hổng 3: Can thiệp giá tiền (Price Tampering) & Đặt trùng đơn (Double Spending)
* **Vị trí file:** `BE/DeliveryFood-BE/controllers/orderController.js` (dòng 199).
* **Thực trạng:**
  ```javascript
  order.total_amount = total_price + req.body.shippingFee;
  ```
  - Phí vận chuyển `shippingFee` lấy trực tiếp từ Client gửi lên. Kẻ xấu có thể gửi `shippingFee = 0` hoặc số âm bằng Burp Suite.
  - Chưa có cơ chế **Idempotency Key (UUIDv4)**. Nếu mạng lag khách bấm nút Đặt hàng 5 lần liên tiếp sẽ tạo ra 5 đơn hàng giống hệt nhau.

### ❌ Lỗ hổng 4: Lưu Token dạng chữ rõ (Insecure Data Storage)
* **Vị trí file:** `frontend/context/AuthContext.js` (dòng 110–111).
* **Thực trạng:** Token được lưu bằng `AsyncStorage.setItem('userToken', accessToken)`.
* **Nguy cơ:** Trên Android, `AsyncStorage` là file XML dạng plain-text tại `/data/data/...`. Thiết bị bị root hoặc cắm cáp ADB là hacker trích xuất được toàn bộ Token để chiếm tài khoản.

### ❌ Lỗ hổng 5: Shipper gian lận bằng Fake GPS (Anti-Mock Location)
* **Vị trí file:** `fontend_admin/screens/shipper/ShipperMapScreen.js` (dòng 171).
* **Thực trạng:** Hệ thống lấy vị trí qua `Location.getCurrentPositionAsync()` nhưng **chưa hề kiểm tra cờ `loc.mocked`**.
* **Nguy cơ:** Shipper bật ứng dụng "Fake GPS location" trên Android để đứng một chỗ mà vẫn nhận đơn khống từ xa và ăn gian tiền cước.

### ❌ Lỗ hổng 6: Chưa chống chụp/quay lén màn hình
* **Vị trí file:** `frontend/screens/CheckOutScreen.js`, `frontend/screens/OrderTrackingScreen.js`.
* **Thực trạng:** Chưa bật cờ `FLAG_SECURE` trên Android Window, cho phép chụp ảnh màn hình và lưu thông tin nhạy cảm (SĐT, địa chỉ nhà) vào thư viện ảnh máy.

---

## 4. NHỮNG VIỆC CẦN LÀM THÊM (KẾ HOẠCH HÀNH ĐỘNG THEO TỪNG FILE)

Dưới đây là các đầu việc cụ thể cần sửa và viết thêm vào mã nguồn:

### Nhóm việc 1: Nâng cấp Backend (`BE/DeliveryFood-BE`)
1. **Thêm Middleware kiểm tra quyền sở hữu đơn hàng (Chống BOLA/IDOR):**
   * *File cần sửa:* `BE/DeliveryFood-BE/controllers/middlewareController.js` & `BE/DeliveryFood-BE/routes/order.js`.
   * *Nội dung:* Tạo hàm `verifyOrderOwnership` kiểm tra `order.user_id == req.user.id || order.shipper_id == req.user.id || req.user.role == 'admin'`. Nếu sai trả về `403 Forbidden`.
2. **Bảo mật phân quyền Room Socket.io:**
   * *File cần sửa:* `BE/DeliveryFood-BE/app.js`.
   * *Nội dung:* Xác thực JWT khi kết nối Socket và chỉ cho phép `join_order` khi user thuộc về đơn hàng đó.
3. **Tích hợp Idempotency Key chống tạo đơn trùng lặp:**
   * *File cần sửa:* `BE/DeliveryFood-BE/controllers/orderController.js` (hàm `checkOut`).
   * *Nội dung:* Đọc header `X-Idempotency-Key` từ client, lưu cache để chặn các request trùng lặp trong 5 phút.
4. **Tính toán lại toàn bộ giá tiền và phí ship ở Server-side:**
   * *File cần sửa:* `BE/DeliveryFood-BE/controllers/orderController.js`.
   * *Nội dung:* Backend tự tính khoảng cách giữa quán và khách để tính phí ship, không nhận `shippingFee` từ client.

### Nhóm việc 2: Nâng cấp Android Client (`frontend` & `fontend_admin`)
5. **Chuyển lưu trữ Token sang Android Keystore:**
   * *File cần sửa:* `frontend/context/AuthContext.js`.
   * *Nội dung:* Thay các lệnh `AsyncStorage.setItem/getItem('userToken')` bằng `Keychain.setGenericPassword` và `Keychain.getGenericPassword`.
6. **Chặn Shipper dùng Fake GPS (Mock Location):**
   * *File cần sửa:* `fontend_admin/screens/shipper/ShipperMapScreen.js`.
   * *Nội dung:* Kiểm tra `loc.mocked === true` $\rightarrow$ Hiện `Alert` cảnh báo và từ chối cập nhật vị trí lên máy chủ.
7. **Bật cờ `FLAG_SECURE` chống chụp màn hình:**
   * *File cần sửa:* `frontend/screens/CheckOutScreen.js`.
   * *Nội dung:* Chặn chụp/quay màn hình tại giao diện thanh toán và chi tiết đơn hàng.
8. **Che giấu thông tin cá nhân (PII Masking):**
   * *File cần sửa:* `fontend_admin/screens/shipper/ShipperHomeScreen.js` và `ShipperMapScreen.js`.
   * *Nội dung:* Che bớt 4 số giữa của số điện thoại khách hàng (ví dụ: `098****321`).

---

## 5. KỊCH BẢN KIỂM THỬ & DEMO BÁO CÁO (PoC SCENARIOS)

Khi thuyết minh đề tài trước Hội đồng/Giảng viên, nhóm sẽ thực hiện 4 bài kiểm thử thực nghiệm:

| STT | Kịch bản Demo | Hành vi Tấn công | Kết quả Bảo mật Đạt được |
| :---: | :--- | :--- | :--- |
| **1** | **Chống BOLA / IDOR** | Dùng Postman với Token của Khách hàng A để xem đơn của Khách hàng B (`GET /order/:id_B`). | Server chặn lại ngay lập tức và trả về mã lỗi **`403 Forbidden: Bạn không có quyền truy cập đơn hàng này!`** |
| **2** | **Chống Fake GPS Shipper** | Bật phần mềm giả lập vị trí "Fake GPS" trên điện thoại Android của Shipper sang tọa độ khác. | App Shipper phát hiện cờ Mocked, lập tức **bật cảnh báo đỏ và khóa nút nhận đơn / gửi tọa độ**. |
| **3** | **Chống Đặt trùng đơn (Idempotency)** | Dùng công cụ Runner gửi 10 request đặt hàng cùng lúc với cùng 1 mã `X-Idempotency-Key` trong 1 giây. | Hệ thống **chỉ tạo đúng 1 đơn hàng duy nhất**, 9 request còn lại nhận phản hồi trùng mà không bị trừ tiền lặp. |
| **4** | **Chống Chụp màn hình (FLAG_SECURE)** | Mở màn hình thanh toán, nhấn tổ hợp phím Nguồn + Giảm âm lượng để chụp ảnh màn hình. | Hệ điều hành Android thông báo: **"Không thể chụp màn hình do chính sách bảo mật"** (ảnh ra màn hình đen). |
