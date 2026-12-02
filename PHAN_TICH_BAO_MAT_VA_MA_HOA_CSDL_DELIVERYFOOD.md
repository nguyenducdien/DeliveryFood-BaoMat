# PHÂN TÍCH MÃ HÓA CƠ SỞ DỮ LIỆU & TỔNG QUAN BẢO MẬT DELIVERYFOOD
**Học phần:** An toàn và Bảo mật trong Phát triển Ứng dụng Di động (KMA)  
**Cơ sở lý thuyết:** Chương 3 (Mục 3.1 & Mục 3.2 - Mã hóa dữ liệu) + OWASP Mobile Top 10 & OWASP API Top 10  
**Phạm vi phân tích:** `frontend` (App Khách) · `fontend_admin` (App Shipper/Admin) · `BE/DeliveryFood-BE` (Backend & MongoDB)

---

## PHẦN 1: PHÂN TÍCH PHÂN LOẠI & MÃ HÓA DỮ LIỆU TRONG CƠ SỞ DỮ LIỆU (MỤC 3.2 KMA)

**Nguyên tắc cốt lõi (Slide 43, 53, 68, 69):**  
**KHÔNG được mã hóa bừa bãi tất cả mọi cột/trường trong CSDL.** Nếu mã hóa cả khóa chính, khóa ngoại, trạng thái hay đơn giá, hệ quản trị CSDL (MongoDB/PostgreSQL) sẽ không thể đánh chỉ mục (`Index`), tìm kiếm (`WHERE/find`), sắp xếp (`SORT`), nối bảng (`populate/JOIN`) hay thống kê doanh thu (`RevenueReport`).

Dựa trên cấu trúc thực tế trong `BE/DeliveryFood-BE/models/`, toàn bộ dữ liệu được chia thành **4 nhóm xử lý** như sau:

### 1.1. Bảng Phân hoạch Dữ liệu theo Từng Collection Thực tế

#### A. Collection `Users` (`models/User.js`)
| Trường dữ liệu | Độ nhạy | Chiến lược Lưu trữ | Lý do Kỹ thuật (Theo Slide KMA) |
| :--- | :---: | :--- | :--- |
| `_id`, `role`, `created_at` | Thấp (Metadata) | **Giữ bản rõ (Plaintext)** | Dùng để định danh, phân quyền RBAC, lọc danh sách user/shipper và đánh Index. |
| `password` | Tối mật | **Băm một chiều (Bcrypt / Argon2id)** | **Slide 8 & 68:** Tuyệt đối không mã hóa 2 chiều; chỉ lưu giá trị băm kèm salt để kiểm chứng khi đăng nhập. |
| `email` | Trung bình | **Plaintext (hoặc Blind Index HMAC)** | **Slide 53 & 68:** Dùng để tra cứu duy nhất (`unique: true`) khi đăng nhập. Hạn chế xuất hiện trong log. |
| `phone`, `address` | **Cao (PII)** | **NÊN MÃ HÓA AEAD (AES-256-GCM)** | Thông tin định danh cá nhân (PII) nhạy cảm, không dùng để query tìm kiếm thường xuyên. Mã hóa với DEK/KEK để chống lộ khi bị dump DB. |
| `latitude`, `longitude` | Cao (Vị trí) | **Giữ rõ khi đang hoạt động / Xóa hoặc làm tròn khi nghỉ** | Shipper cần server tính khoảng cách tìm đơn gần nhất. Chỉ lưu vị trí hiện tại trong phiên làm việc, không lưu lịch sử di chuyển dài hạn. |
| `fcmToken` | Trung bình | **Giữ rõ (hoặc mã hóa) + Hạn chế quyền đọc** | Dùng để Backend bắn Push Notification; tuyệt đối không trả ra API cho user khác xem. |
| `vehicle`, `vehicle_number`, `rating` | Công khai nghiệp vụ | **Giữ bản rõ** | Hiển thị cho khách hàng nhận diện Shipper khi giao đơn. |

#### B. Collection `Orders` (`models/Order.js`)
| Trường dữ liệu | Độ nhạy | Chiến lược Lưu trữ | Lý do Kỹ thuật (Theo Slide KMA) |
| :--- | :---: | :--- | :--- |
| `_id`, `user_id`, `shipper_id`, `status`, `createdAt`, `timeline` | Thấp (Metadata) | **Giữ bản rõ (Plaintext)** | Dùng để kiểm tra quyền sở hữu (BOLA), lọc đơn theo khách/shipper, lọc theo trạng thái (`pending`, `delivering`...) và thống kê. |
| `total_amount`, `payment_method` | Nghiệp vụ | **Giữ bản rõ** | Dùng cho hook `RevenueReport` (`$inc: { total_revenue }`) và đối soát thanh toán. |
| `shipping_address`, `note` | **Cao (PII)** | **NÊN MÃ HÓA AEAD (AES-256-GCM + AAD)** | Chứa địa chỉ nhà riêng cụ thể và ghi chú riêng tư của khách hàng. Mã hóa theo phong bì (DEK + KEK), gắn AAD `"DeliveryFood/v1/<user_id>/<order_id>"` để chống tráo đổi ngữ cảnh. |
| `customer_location` (`lat`, `lng`) | **Cao (PII)** | **NÊN MÃ HÓA AEAD (hoặc chỉ giữ đến khi giao xong)** | Tọa độ nhà riêng khách hàng. Sau khi đơn `deliveried`, có thể mã hóa lưu trữ hoặc ẩn khỏi shipper. |
| `store_location` | Công khai | **Giữ bản rõ** | Địa chỉ cửa hàng là thông tin công khai để tính phí ship và chỉ đường. |
| `delivery_proof_image` | Trung bình - Cao | **Kiểm soát quyền truy cập URL / Object** | Ảnh giao hàng (có thể dính mặt khách/cửa nhà); chỉ chủ đơn, shipper và admin được xem. |

#### C. Collection `Products`, `Categories`, `Events` (`models/Product.js`, `Category.js`)
| Trường dữ liệu | Độ nhạy | Chiến lược Lưu trữ | Lý do Kỹ thuật |
| :--- | :---: | :--- | :--- |
| `name`, `description`, `price`, `discount_percent`, `image_url`, `is_available` | Công khai (Public) | **KHÔNG MÃ HÓA (Giữ bản rõ)** | Dữ liệu thực đơn công khai phục vụ tìm kiếm toàn văn (Search), sắp xếp giá và hiển thị cho mọi người dùng. |

---

### 1.2. Kiến trúc Gói Mã hóa Chuẩn Mục 3.2 (Áp dụng cho `Orders` / `Users`)
Khi mã hóa các trường nhạy cảm (`shipping_address`, `phone`, `note`) bằng **Envelope Encryption (AES-256-GCM)**:
- **Mỗi bản ghi lưu thêm các trường (Slide 48):**
  - `crypto_version`: `1` (chọn phiên bản bộ đọc)
  - `kek_ref`: `"kma-kek-v1"` (tham chiếu khóa chủ trong KMS/`.env`)
  - `wrapped_dek`: Chuỗi byte/base64 của DEK đã được bọc bởi KEK
  - `nonce`: **12 byte (96 bit)** ngẫu nhiên duy nhất cho mỗi lần mã hóa
  - `ciphertext_with_tag`: Bản mã + Auth Tag **16 byte (128 bit)**
- **AAD (Additional Authenticated Data):** Dựng từ ngữ cảnh đã xác minh:
  `AAD = "DeliveryFood/backend/v1/" + user_id + "/" + order_id`
- **Hiệu quả (Slide 61):** Ai có quyền đọc trực tiếp MongoDB (`find()`) hoặc lấy được file backup/dump DB sẽ chỉ thấy chuỗi mã hóa, **không đọc được địa chỉ nhà và SĐT** nếu không có KEK ở tầng Backend/KMS.

---

## PHẦN 2: ĐỐI CHIẾU SLIDE MỤC 3.2 & NHỮNG GÌ CẦN BẢO MẬT THÊM NGOÀI SLIDE

Slide Mục 3.2 tập trung vào **Bảo vệ Dữ liệu khi Lưu trữ (Data at Rest)** thông qua mật mã học. Tuy nhiên, một hệ thống giao đồ ăn thực tế còn đối mặt với các tấn công ở **Tầng Nghiệp vụ, API, Kênh truyền và Thiết bị**.

| Nguồn gốc Yêu cầu | Cơ chế Bảo mật | Mục tiêu Bảo vệ |
| :--- | :--- | :--- |
| **TRONG SLIDE MỤC 3.2 (KMA)** | **1. AEAD AES-256-GCM + AAD (Mobile & Backend)** | Mã hóa trường nhạy cảm khi lưu DB/Room/AsyncStorage, phát hiện sửa tag hoặc tráo ngữ cảnh (`AAD`). |
| | **2. Envelope Encryption (DEK + KEK)** | Tách khóa dữ liệu (DEK) và khóa chủ (KEK), kiểm soát quyền giải mã theo vai trò nghiệp vụ. |
| | **3. Hardware Keystore / Keychain** | Sinh và bảo vệ khóa/token trong phần cứng TEE/StrongBox, chống trích xuất qua ADB/Root. |
| | **4. Băm mật khẩu chuẩn (Bcrypt / Argon2id)** | Lưu mật khẩu không thể dịch ngược, kèm salt riêng. |
| | **5. Kiểm soát Backup (`allowBackup="false"`) & Dọn Cache** | Chống sao lưu tự động qua Google Drive/ADB backup và dọn dữ liệu khi đổi tài khoản. |
| **NGOÀI SLIDE (THỰC TẾ APP & OWASP)** | **6. Phân quyền đa vai trò (RBAC Least Privilege)** | Tách biệt chặt chẽ quyền của `user` (Khách), `shipper` (Tài xế), `admin`. |
| | **7. Chống lỗ hổng BOLA / IDOR (OWASP API #1)** | Kiểm tra `order.user_id == req.user._id` trước khi cho xem/theo dõi đơn, chặn xem trộm PII người khác. |
| | **8. Idempotency Key (UUIDv4)** | Chống Race Condition / Double Spending (bấm đặt hàng liên tục tạo nhiều đơn/trừ tiền lặp). |
| | **9. Server-side Price Integrity** | Backend tự lấy giá món từ DB và tự tính phí ship Haversine, chặn sửa giá qua Burp Suite. |
| | **10. Anti-Mock Location (Chống Fake GPS)** | Chặn Shipper bật ứng dụng giả lập tọa độ (`loc.mocked === true`) để gian lận nhận đơn/tiền cước. |
| | **11. Chống chụp/quay lén màn hình (`FLAG_SECURE`)** | Chặn chụp ảnh màn hình thanh toán, mã QR, địa chỉ nhà khách hàng. |
| | **12. PII Data Masking** | Che 4 số giữa SĐT khách hàng trên màn hình Shipper (`098****321`) chống quấy rối. |
| | **13. Chống Brute-force & NoSQL Injection** | Rate Limit (chặn thử sai mật khẩu quá 5 lần), `express-mongo-sanitize` chặn `$ne`/`$gt`, `helmet` ẩn thông tin server. |
| | **14. Network Security & SSL/TLS Pinning** | Cấm HTTP thường (`cleartextTrafficPermitted="false"`), ghim chứng chỉ chống MitM/Burp Suite. |
| | **15. Bảo mật Socket.io & Chống dịch ngược APK** | Xác thực JWT khi vào room `order_{id}` *(tạm hoãn code)*; bật Hermes Bytecode & ProGuard/R8. |

---

## PHẦN 3: KIỂM KÊ HIỆN TRẠNG MÃ NGUỒN DELIVERYFOOD (ĐANG CÓ VS CẦN THÊM)

Qua rà soát trực tiếp các file trong `frontend`, `fontend_admin` và `BE/DeliveryFood-BE`:

### 3.1. Những gì App HIỆN ĐANG CÓ (✅ Đã triển khai)
1. **Băm mật khẩu (Bcrypt):** `BE/DeliveryFood-BE/controllers/authController.js` đã dùng `bcrypt.hash(password, 10)`.
2. **Cơ chế JWT Kép & Silent Refresh:**
   - `authController.js` cấp `access_token` (15 phút) và `refresh_token` (30 ngày), có endpoint `/auth/refresh`.
   - `frontend/context/AuthContext.js` có `authFetch` tự động gia hạn token khi gặp lỗi `401`.
3. **Lưu trữ Token phần cứng (Keystore / Keychain):**
   - `frontend/utils/secureStorage.js` đã tích hợp `react-native-keychain` lưu `userToken` và `refreshToken` bằng phần cứng (AES-256).
4. **Phân quyền RBAC nền tảng:**
   - `middlewareController.js` có `verifyUserAuth`, `verifyShipperAuth`, `verifyAdminAuth`.
   - `fontend_admin/navigation/AppNavigator.js` tách luồng giao diện riêng cho `shipper` và `admin`.
5. **Quản lý bí mật môi trường:** `BE/DeliveryFood-BE/.gitignore` đã loại trừ `.env` và `firebase-service-account.json`.
6. **Sẵn sàng nền tảng Location:** `ShipperMapScreen.js` đã xin quyền `ACCESS_FINE_LOCATION` và có biến `isRealGps`.

### 3.2. Những gì App CẦN PHẢI THÊM (⏳ Cần triển khai tiếp)

#### A. Phía Backend (`BE/DeliveryFood-BE`)
1. **Chống BOLA / IDOR (`middlewareController.js`, `orderController.js`, `routes/order.js`):**
   - Hiện `getOrderDetail` và `getOrderTracking` chưa kiểm tra `order.user_id == req.user._id`. Cần thêm `verifyOrderOwnership`.
2. **Mã hóa CSDL Envelope Encryption (`utils/cryptoEnvelope.js`, `orderController.js`):**
   - Tạo bộ mã hóa **AES-256-GCM + DEK/KEK + AAD** để mã hóa `shipping_address`, `note`, `phone` trước khi lưu vào MongoDB.
3. **Server-side Price Integrity & Idempotency Key (`orderController.js`):**
   - Bỏ nhận `req.body.shippingFee` từ client; tự tính phí ship bằng khoảng cách GPS; kiểm tra header `X-Idempotency-Key`.
4. **Phòng thủ Gateway (`app.js`, `routes/auth.js`):**
   - Thêm `express-rate-limit`, `express-mongo-sanitize`, `helmet`, cấu hình CORS chặt chẽ và thu hồi token (`tokenVersion`) khi đổi mật khẩu/logout.

#### B. Phía Mobile Client (`frontend` & `fontend_admin`)
5. **Mã hóa dữ liệu cục bộ (`frontend/utils/secureStorage.js`, `AuthContext.js`):**
   - Không lưu `userInfo` (SĐT, địa chỉ) dạng plain-text ở `AsyncStorage`; mã hóa AEAD hoặc lưu vào vùng an toàn và xóa sạch khi Logout.
6. **Chống Fake GPS Shipper (`fontend_admin/screens/shipper/ShipperMapScreen.js`):**
   - Kiểm tra `loc.mocked === true` từ `expo-location` để khóa nhận đơn và phát cảnh báo.
7. **Chống chụp màn hình `FLAG_SECURE` (`frontend/screens/CheckOutScreen.js`, `OrderTrackingScreen.js`):**
   - Dùng `expo-screen-capture` chặn chụp/quay màn hình tại bước thanh toán và xem địa chỉ.
8. **Che giấu SĐT khách hàng - PII Masking (`fontend_admin/screens/shipper/`):**
   - Hiển thị dạng `098****321` trên màn hình Shipper.
9. **Cấu hình Android Manifest & Build (`AndroidManifest.xml`, `build.gradle`):**
   - Đặt `android:allowBackup="false"`, cấu hình `network_security_config.xml` (cấm HTTP, bật SSL Pinning), tắt `console.log` khi build release.
