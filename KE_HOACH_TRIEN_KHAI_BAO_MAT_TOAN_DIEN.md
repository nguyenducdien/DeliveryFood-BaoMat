# KẾ HOẠCH TRIỂN KHAI BẢO MẬT TOÀN DIỆN CHO HỆ THỐNG DELIVERYFOOD
**Học phần:** An toàn và Bảo mật trong Phát triển Ứng dụng Di động  
**Đơn vị:** Khoa An toàn Thông tin - Học viện Kỹ thuật Mật mã (KMA)  
**Hệ thống:** DeliveryFood (Mobile App Khách hàng + Mobile App Shipper/Admin + Node.js/Express Backend)  

---

## MỤC LỤC
1. [Tổng quan & Bảng Ma trận Kiểm soát Bảo mật (Security Matrix)](#1-tổng-quan--bảng-ma-trận-kiểm-soát-bảo-mật-security-matrix)
2. [Chi tiết 15 Hạng mục Bảo mật Cốt lõi (Mục tiêu - Giải pháp - Vị trí Code)](#2-chi-tiết-15-hạng-mục-bảo-mật-cốt-lõi)
   - [Nhóm A: Nhóm 5 Cơ chế Trọng tâm đã Xác định](#nhóm-a-nhóm-5-cơ-chế-trọng-tâm-đã-xác-định)
     - [01. Phân quyền Truy cập Đa vai trò (RBAC & Least Privilege)](#01-phân-quyền-truy-cập-đa-vai-trò-rbac--least-privilege)
     - [02. Lưu trữ An toàn Phần cứng (Hardware-backed Keystore/Keychain)](#02-lưu-trữ-an-toàn-phần-cứng-hardware-backed-keystorekeychain)
     - [03. Chống Lỗ hổng BOLA / IDOR (Broken Object-Level Authorization)](#03-chống-lỗ-hổng-bola--idor-broken-object-level-authorization)
     - [04. Idempotency Key (UUIDv4) - Chống Race Condition & Double Spending](#04-idempotency-key-uuidv4---chống-race-condition--double-spending)
     - [05. Đảm bảo Toàn vẹn Giá phía Server (Server-side Price Integrity)](#05-đảm-bảo-toàn-vẹn-giá-phía-server-server-side-price-integrity)
   - [Nhóm B: Nhóm 10 Cơ chế Thiết yếu Cần Bổ sung Hoàn thiện](#nhóm-b-nhóm-10-cơ-chế-thiết-yếu-cần-bổ-sung-hoàn-thiện)
     - [06. Chống Giả mạo Vị trí GPS (Anti-Mock Location / Fake GPS)](#06-chống-giả-mạo-vị-trí-gps-anti-mock-location--fake-gps)
     - [07. Bảo vệ Màn hình Chống Chụp & Quay lén (FLAG_SECURE)](#07-bảo-vệ-màn-hình-chống-chụp--quay-lén-flag_secure)
     - [08. Che giấu Thông tin Định danh Cá nhân (PII Data Masking)](#08-che-giấu-thông-tin-định-danh-cá-nhân-pii-data-masking)
     - [09. Chống Tấn công Brute-force & Rate Limiting](#09-chống-tấn-công-brute-force--rate-limiting)
     - [10. Chống Tấn công NoSQL Injection & Vệ sinh Dữ liệu Đầu vào](#10-chống-tấn-công-nosql-injection--vệ-sinh-dữ-liệu-đầu-vào)
     - [11. An toàn Mạng & SSL/TLS Certificate Pinning](#11-an-toàn-mạng--ssltls-certificate-pinning)
     - [12. Bảo mật Kênh truyền Thời gian thực (Socket.io Security)](#12-bảo-mật-kênh-truyền-thời-gian-thực-socketio-security)
     - [13. Bảo vệ Mã nguồn & Chống Dịch ngược (Obfuscation & Hermes Bytecode)](#13-bảo-vệ-mã-nguồn--chống-dịch-ngược-obfuscation--hermes-bytecode)
     - [14. Quản lý Bí mật & Triệt tiêu Rò rỉ Khóa (Zero Secret Leaks)](#14-quản-lý-bí-mật--triệt-tiêu-rò-rỉ-khóa-zero-secret-leaks)
     - [15. Mã hóa Dữ liệu (AEAD AES-256-GCM & Envelope Encryption - Mục 3.2 KMA)](#15-mã-hóa-dữ-liệu-aead-aes-256-gcm--envelope-encryption---mục-32-kma)
3. [Kịch bản Kiểm thử Thực nghiệm (PoC Demonstration Scenarios)](#3-kịch-bản-kiểm-thử-thực-nghiệm-poc-demonstration-scenarios)
4. [Kế hoạch Thực hiện Chi tiết theo Từng File (Action Plan)](#4-kế-hoạch-thực-hiện-chi-tiết-theo-từng-file-action-plan)

---

## 1. TỔNG QUAN & BẢNG MA TRẬN KIỂM SOÁT BẢO MẬT (SECURITY MATRIX)

Dưới đây là ma trận ánh xạ giữa các nguy cơ an toàn thông tin (theo chuẩn **Chương 3 - Giáo trình KMA**, **OWASP Mobile Top 10** và **OWASP API Security Top 10**) với các giải pháp kỹ thuật được triển khai trong dự án:

| STT | Cơ chế Bảo mật | Tầng Triển khai | Phân loại Chuẩn KMA / OWASP | Nguy cơ Ngăn chặn | Trạng thái Dự án |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **01** | **Phân quyền truy cập (RBAC)** | Mobile & Backend API | OWASP API5:2023 / KMA B04 | Leo thang đặc quyền giữa Khách, Tài xế và Admin | Đã có nền tảng, cần chuẩn hóa |
| **02** | **Lưu trữ Keystore phần cứng** | Mobile Client (Android/iOS) | OWASP M1:2024 / KMA A01 | Trích xuất Token khi máy bị Root/ADB dump | ✅ **Đã hoàn thành** |
| **03** | **Chống lỗ hổng BOLA / IDOR** | Backend Controller | OWASP API1:2023 / KMA B01 | Xem trộm PII, đơn hàng của người dùng khác | ⏳ Đang triển khai |
| **04** | **Idempotency Key (UUIDv4)** | Mobile & Backend API | OWASP API4:2023 / KMA B06 | Trừ tiền lặp, tạo đơn trùng (Race condition) | ⏳ Đang triển khai |
| **05** | **Server-side Price Integrity** | Backend Business Logic | OWASP API8:2023 / KMA B06 | Sửa đơn giá món, sửa phí ship thành 0đ qua Burp Suite | ⏳ Đang triển khai |
| **06** | **Chống Fake GPS (Anti-Mock)** | Mobile Shipper (Android) | OWASP M8:2024 / KMA A06 | Shipper đứng một chỗ dùng Fake GPS nhận đơn trục lợi | ⏳ Cần làm |
| **07** | **Bảo vệ màn hình (FLAG_SECURE)** | Mobile Client (Android) | OWASP M9:2024 / KMA A05 | Ứng dụng độc hại chụp lén OTP, QR ngân hàng, PII | ⏳ Cần làm |
| **08** | **PII Data Masking** | Mobile Shipper UI | KMA Data Classification (PII) | Shipper quấy rối khách, rò rỉ số điện thoại cá nhân | ⏳ Cần làm |
| **09** | **Chống Brute-force & Rate Limit** | Backend Gateway | OWASP API2:2023 / KMA B05 | Tấn công từ điển mò mật khẩu, Application DoS | ⏳ Cần làm |
| **10** | **Chống NoSQL Injection** | Backend Middleware | OWASP API3:2023 / KMA B02 | Vượt qua xác thực bằng toán tử `{"$ne": null}` | ⏳ Cần làm |
| **11** | **An toàn mạng & SSL Pinning** | Network & Mobile Manifest | OWASP M5:2024 / KMA A02 | Tấn công bắt gói tin Man-in-the-Middle (MitM) | ⏳ Cần làm |
| **12** | **Bảo mật Socket.io** | Backend & Mobile Socket | OWASP API9:2023 / KMA Real-time | Nghe lén tọa độ GPS qua kênh phát sóng trực tiếp | ⏳ Đã thiết kế (Tạm hoãn code) |
| **13** | **Chống dịch ngược (Obfuscation)**| Android Build (Gradle) | OWASP M10:2024 / KMA A03 | Giải nén APK đọc mã nguồn rõ, sửa đổi mã độc | ⏳ Cần cấu hình |
| **14** | **Zero Secret Leaks** | Source Repository & Env | OWASP API10:2023 / KMA B03 | Lộ JWT Secret, Mongo URI lên GitHub | ✅ **Đã hoàn thành** |
| **15** | **Mã hóa Dữ liệu (AEAD & Envelope)** | Mobile Storage & Backend DB | KMA Mục 3.2 (AEAD AES-256-GCM) | Lộ PII (SĐT, địa chỉ) khi bị dump CSDL/Backup hoặc đổi ngữ cảnh bản ghi | ⏳ Cần làm |

---

## 2. CHI TIẾT 15 HẠNG MỤC BẢO MẬT CỐT LÕI

### NHÓM A: NHÓM 5 CƠ CHẾ TRỌNG TÂM ĐÃ XÁC ĐỊNH

#### 01. Phân quyền Truy cập Đa vai trò (RBAC & Least Privilege)
* **Mục tiêu & Nguy cơ:** Ngăn chặn người dùng đóng vai trò Khách hàng (Customer) gọi được các API của Tài xế (Shipper) hoặc Quản trị viên (Admin), và ngược lại.
* **Cơ chế:**
  - Token JWT chứa trường `role` đã ký chữ ký điện tử bí mật (`JWT_ACCESS_KEY`).
  - Middleware Backend kiểm tra nghiêm ngặt:
    - Khách hàng: `verifyUserAuth`
    - Shipper: `verifyShipperAuth` (chỉ cho phép `role === 'shipper' || role === 'admin'`)
    - Admin: `verifyAdminAuth` (chỉ cho phép `role === 'admin'`)
  - Mobile App UI: Sử dụng Conditional Navigation, nếu role không phù hợp sẽ không render màn hình và chặn điều hướng.
* **Vị trí file:**
  - `BE/DeliveryFood-BE/controllers/middlewareController.js`
  - `fontend_admin/navigation/AppNavigator.js`

#### 02. Lưu trữ An toàn Phần cứng (Hardware-backed Keystore/Keychain)
* **Mục tiêu & Nguy cơ:** Ngăn chặn kẻ tấn công trích xuất Access Token và Refresh Token khi thiết bị Android bị Root, cài mã độc, hoặc bị kết nối qua cáp ADB (`adb backup` / trích xuất thư mục `/data/data/...`).
* **Cơ chế:**
  - Sử dụng thư viện `react-native-keychain` để tương tác trực tiếp với **Android KeyStore** (Keymaster / TEE - Trusted Execution Environment hoặc chip bảo mật StrongBox) và **iOS Keychain**.
  - Khóa mã hóa được sinh ngẫu nhiên bằng phần cứng chuyên dụng, dữ liệu Token được mã hóa AES-256 GCM trước khi lưu xuống đĩa. Không một ứng dụng nào khác (kể cả root) có thể giải mã được nếu không có khóa trong Keystore.
  - Tích hợp cơ chế **Silent Token Refresh**: Khi Access Token hết hạn (15 phút), Axios Interceptor tự động dùng Refresh Token (lưu trong Keystore) gọi `/auth/refresh` để nhận cặp Token mới mà người dùng không bị văng ra màn hình đăng nhập.
* **Vị trí file:**
  - `frontend/utils/secureStorage.js`
  - `frontend/context/AuthContext.js`

#### 03. Chống Lỗ hổng BOLA / IDOR (Broken Object-Level Authorization)
* **Mục tiêu & Nguy cơ:** Lỗ hổng số 1 trong OWASP API Security. Kẻ tấn công là Khách hàng A chỉ cần thay đổi mã đơn hàng trên URL (`GET /order/66fe...` hoặc `GET /order/track/66fe...`) để xem toàn bộ thông tin cá nhân PII (Họ tên, SĐT, Địa chỉ nhà riêng, thói quen ăn uống) của Khách hàng B.
* **Cơ chế:**
  - Triển khai **Object-Level Authorization Middleware**:
    Mọi truy vấn xem chi tiết đơn hoặc theo dõi đơn bắt buộc phải đối soát quyền sở hữu:
    $$\text{Được phép truy cập} \iff (\text{req.user.\_id} == \text{order.user\_id}) \lor (\text{req.user.\_id} == \text{order.shipper\_id}) \lor (\text{req.user.role} == \text{'admin'})$$
  - Nếu không thỏa mãn, trả về mã lỗi HTTP `403 Forbidden` ngay lập tức, tuyệt đối không trả về thông tin đơn hàng.
* **Vị trí file:**
  - `BE/DeliveryFood-BE/controllers/middlewareController.js` (Hàm `verifyOrderOwnership`)
  - `BE/DeliveryFood-BE/controllers/orderController.js` (Hàm `getOrderDetail`, `getOrderTracking`)
  - `BE/DeliveryFood-BE/routes/order.js`

#### 04. Idempotency Key (UUIDv4) - Chống Race Condition & Double Spending
* **Mục tiêu & Nguy cơ:** Khi người dùng ở vùng sóng yếu (3G/4G chập chờn) hoặc vô tình bấm liên tục vào nút "Đặt hàng", ứng dụng gửi nhiều request `POST /order/checkout` song song trong vài phần trăm giây. Backend chưa kịp commit giao dịch trước đó sẽ tạo ra nhiều đơn hàng trùng lặp và trừ tiền ví điện tử nhiều lần (Double Spending).
* **Cơ chế:**
  - Client Mobile: Trước khi gửi request tạo đơn, sinh một chuỗi ngẫu nhiên duy nhất chuẩn **UUIDv4** và đặt vào HTTP Header `X-Idempotency-Key`.
  - Backend Middleware:
    1. Kiểm tra xem `X-Idempotency-Key` đã tồn tại trong In-Memory Cache (TTL 2 phút) hay chưa.
    2. Nếu đang xử lý (`status: 'processing'`): Chặn ngay lập tức với mã HTTP `409 Conflict: Giao dịch đang được xử lý, vui lòng chờ`.
    3. Nếu đã hoàn tất (`status: 'completed'`): Trả lại ngay kết quả đơn hàng đã tạo trước đó từ Cache, không thực hiện trừ tiền hay ghi bản ghi mới vào MongoDB.
* **Vị trí file:**
  - `frontend/screens/CheckOutScreen.js`
  - `BE/DeliveryFood-BE/controllers/orderController.js` (Hàm `checkOut`)

#### 05. Đảm bảo Toàn vẹn Giá phía Server (Server-side Price Integrity)
* **Mục tiêu & Nguy cơ:** Kẻ xấu cài đặt proxy (Burp Suite, Proxyman) can thiệp vào request `POST /order/checkout`, sửa trường `shippingFee: 0` hoặc số âm, sửa `price: 1000` để mua món ăn đắt tiền với giá 0 đồng.
* **Cơ chế:**
  - Nguyên tắc "Zero Trust on Client Input": Backend loại bỏ hoàn toàn việc nhận đơn giá món ăn và phí vận chuyển từ Client.
  - Backend tự động:
    1. Lấy danh sách `product_id` từ cơ sở dữ liệu MongoDB để lấy đơn giá thực tế.
    2. Lấy tọa độ GPS của Quán ăn và tọa độ địa chỉ của Khách hàng, tính toán khoảng cách địa lý theo công thức **Haversine**:
       $$d = 2R \cdot \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta \varphi}{2}\right) + \cos(\varphi_1)\cos(\varphi_2)\sin^2\left(\frac{\Delta \lambda}{2}\right)}\right)$$
    3. Nhân khoảng cách $d$ (km) với định mức cước phí chuẩn của hệ thống (ví dụ: $15.000\text{đ}$ cho 2km đầu + $5.000\text{đ}$/km tiếp theo).
    4. Kiểm tra điều kiện áp dụng và hạn dùng của mã Voucher tại DB trước khi trừ tiền chiết khấu.
* **Vị trí file:**
  - `BE/DeliveryFood-BE/controllers/orderController.js` (Hàm `checkOut`)

---

### NHÓM B: NHÓM 10 CƠ CHẾ THIẾT YẾU CẦN BỔ SUNG HOÀN THIỆN

#### 06. Chống Giả mạo Vị trí GPS (Anti-Mock Location / Fake GPS)
* **Mục tiêu & Nguy cơ:** Tài xế Shipper sử dụng các ứng dụng giả lập vị trí ("Fake GPS location", "GPS JoyStick") trên Android để báo vị trí ảo đang ở gần quán ăn nhằm được hệ thống ưu tiên phân phối đơn hàng ngon, hoặc đứng một chỗ bấm nhận và giao đơn khống để ăn gian tiền thưởng.
* **Cơ chế:**
  - Trong Android Location Provider, mọi vị trí sinh ra từ ứng dụng giả lập (Mock Provider) đều bị hệ điều hành gắn cờ `isFromMockProvider()` (hoặc `isMock()` từ Android 12+).
  - Thư viện `expo-location` phản ánh thuộc tính này qua trường boolean `location.mocked`.
  - App Shipper: Trước khi phát tọa độ lên Socket.io hoặc gửi API nhận đơn, kiểm tra:
    ```javascript
    if (location.mocked) {
      Alert.alert("CẢNH BÁO BẢO MẬT", "Hệ thống phát hiện bạn đang sử dụng phần mềm giả lập vị trí (Fake GPS). Tính năng nhận đơn bị khóa!");
      return; // Không gửi tọa độ lên Server
    }
    ```
  - Backend Server: Giám sát vận tốc di chuyển giữa 2 lần cập nhật tọa độ liên tiếp:
    $$v = \frac{\Delta s}{\Delta t}$$
    Nếu $v > 120\text{ km/h}$ (vượt quá tốc độ xe máy trong đô thị - hiện tượng Teleportation), máy chủ ghi log cảnh báo tài xế gian lận.
* **Vị trí file:**
  - `fontend_admin/screens/shipper/ShipperMapScreen.js`
  - `fontend_admin/screens/shipper/ShipperHomeScreen.js`

#### 07. Bảo vệ Màn hình Chống Chụp & Quay lén (FLAG_SECURE)
* **Mục tiêu & Nguy cơ:** Phần mềm gián điệp chạy ngầm (Spyware), trojan hoặc người lạ đứng gần có thể chụp ảnh hoặc quay màn hình khi khách hàng đang xem mã QR chuyển khoản, thông tin thanh toán, hoặc theo dõi lộ trình thời gian thực. Ngoài ra, khi chuyển đổi app (Android Recent Tasks), ảnh chụp màn hình ứng dụng có thể bị lưu vào bộ nhớ cache của hệ điều hành.
* **Cơ chế:**
  - Kích hoạt cờ `WindowManager.LayoutParams.FLAG_SECURE` trên tầng Window của Android.
  - Sử dụng module `expo-screen-capture`:
    - Khi màn hình `CheckOutScreen` và `OrderTrackingScreen` được mount: Gọi `ScreenCapture.preventScreenCaptureAsync()`.
    - Khi rời khỏi màn hình: Gọi `ScreenCapture.allowScreenCaptureAsync()`.
  - Kết quả: Khi người dùng bấm tổ hợp phím chụp màn hình, Android hiển thị thông báo cấm chụp, ảnh lưu ra màu đen hoàn toàn, và thumbnail trên danh sách ứng dụng gần đây bị làm mờ.
* **Vị trí file:**
  - `frontend/screens/CheckOutScreen.js`
  - `frontend/screens/OrderTrackingScreen.js`

#### 08. Che giấu Thông tin Định danh Cá nhân (PII Data Masking)
* **Mục tiêu & Nguy cơ:** Tuân thủ nguyên tắc "Cần biết tối thiểu" (Data Minimization). Tài xế Shipper chỉ cần liên lạc khi giao hàng, không được phép lưu trữ số điện thoại cá nhân của khách hàng để gọi điện làm phiền, gạ gẫm hoặc bán dữ liệu PII ra bên ngoài.
* **Cơ chế:**
  - Mặt nạ hóa số điện thoại (Phone Masking): Tại màn hình danh sách đơn hàng và bản đồ của Shipper, số điện thoại khách hàng được làm mờ 4 số giữa:
    ```javascript
    export const maskPhoneNumber = (phone) => {
      if (!phone || phone.length < 9) return phone;
      return phone.replace(/(\d{3})\d{4}(\d{3,4})/, '$1****$2'); // Ví dụ: 098****321
    };
    ```
  - Ẩn địa chỉ nhà chi tiết: Chỉ hiển thị tên Phường/Quận khi tài xế đang ở trạng thái "Chờ nhận đơn". Chỉ khi tài xế bấm nút "Đã lấy món & Bắt đầu giao", số nhà và ngõ cụ thể mới được giải mã hiển thị.
* **Vị trí file:**
  - `fontend_admin/screens/shipper/ShipperHomeScreen.js`
  - `fontend_admin/screens/shipper/ShipperMapScreen.js`

#### 09. Chống Tấn công Brute-force & Rate Limiting
* **Mục tiêu & Nguy cơ:** Kẻ tấn công sử dụng các công cụ tự động hóa (Hydra, Burp Intruder) để thử hàng ngàn mật khẩu vào tài khoản người dùng hoặc shipper (Dictionary Attack / Credential Stuffing). Ngoài ra, kẻ xấu có thể spam hàng ngàn request lên server để làm nghẽn dịch vụ (Application-layer Denial of Service).
* **Cơ chế:**
  - Cài đặt và cấu hình thư viện `express-rate-limit` tại tầng Gateway của Backend:
    1. **Endpoint Đăng nhập (`/auth/login`):** Giới hạn tối đa **5 lần thử sai trong vòng 15 phút** cho mỗi địa chỉ IP hoặc tài khoản. Nếu vượt quá, trả về mã lỗi HTTP `429 Too Many Requests` kèm thời gian chờ mở khóa.
    2. **Endpoint Toàn cục (`/api/*`):** Giới hạn **100 requests/phút** cho mỗi IP để bảo vệ tài nguyên máy chủ.
* **Vị trí file:**
  - `BE/DeliveryFood-BE/middlewares/rateLimiter.js`
  - `BE/DeliveryFood-BE/routes/auth.js`
  - `BE/DeliveryFood-BE/app.js`

#### 10. Chống Tấn công NoSQL Injection & Vệ sinh Dữ liệu Đầu vào
* **Mục tiêu & Nguy cơ:** Trong cơ sở dữ liệu MongoDB/Mongoose, nếu dữ liệu JSON từ client không được kiểm tra, kẻ tấn công có thể gửi các toán tử truy vấn đặc biệt như:
  ```json
  { "username": "admin", "password": { "$ne": null } }
  ```
  Nếu controller viết dạng `User.findOne({ username, password })`, câu truy vấn sẽ tìm user có mật khẩu *khác null* (luôn đúng) $\rightarrow$ Đăng nhập trái phép tài khoản Admin mà không cần biết mật khẩu.
* **Cơ chế:**
  - Tích hợp middleware `express-mongo-sanitize`:
    Tự động quét đệ quy và loại bỏ bất kỳ khóa nào bắt đầu bằng ký tự `$` (toán tử NoSQL) hoặc dấu `.` (projections) trong toàn bộ `req.body`, `req.query`, và `req.params`.
* **Vị trí file:**
  - `BE/DeliveryFood-BE/app.js`

#### 11. An toàn Mạng & SSL/TLS Certificate Pinning
* **Mục tiêu & Nguy cơ:** Hacker trong cùng mạng Wi-Fi công cộng thực hiện tấn công Man-in-the-Middle (MitM) bằng cách cài đặt chứng chỉ Certificate Authority giả mạo vào điện thoại nạn nhân để giải mã toàn bộ lưu lượng HTTPS qua proxy.
* **Cơ chế:**
  - Cấu hình file `android/app/src/main/res/xml/network_security_config.xml`:
    1. Cấm hoàn toàn truyền thông văn bản rõ HTTP (`cleartextTrafficPermitted="false"`).
    2. Ghim mã băm khóa công khai (SPKI SHA-256 Public Key Pinning) của chứng chỉ máy chủ API.
    3. Ứng dụng sẽ từ chối bắt tay TLS nếu phát hiện chứng chỉ của proxy lạ, kể cả khi người dùng đã cài Root CA vào máy.
* **Vị trí file:**
  - `frontend/android/app/src/main/res/xml/network_security_config.xml`
  - `fontend_admin/android/app/src/main/res/xml/network_security_config.xml`

#### 12. Bảo mật Kênh truyền Thời gian thực (Socket.io Security)
*(Ghi chú: Đã xây dựng thiết kế kỹ thuật hoàn chỉnh; triển khai mã nguồn sẽ thực hiện theo tiến độ đồ án)*
* **Mục tiêu & Nguy cơ:** Trong mã nguồn hiện tại, sự kiện `socket.on("join_order", (orderId))` không hề kiểm tra người gọi là ai. Bất kỳ ai cũng có thể lắng nghe tọa độ di chuyển thời gian thực của Shipper và vị trí nhà khách hàng.
* **Cơ chế:**
  - **Socket Handshake Authentication:** Khi kết nối Socket.io, client bắt buộc phải gửi Access Token qua trường `auth: { token: '...' }`. Server dùng JWT verify trước khi cho phép kết nối.
  - **Room Join Authorization:** Khi nhận sự kiện `join_order`, server truy vấn đơn hàng từ MongoDB. Chỉ chấp nhận `socket.join("order_" + orderId)` nếu ID người dùng thuộc về đơn hàng đó.
* **Vị trí file:**
  - `BE/DeliveryFood-BE/app.js`

#### 13. Bảo vệ Mã nguồn & Chống Dịch ngược (Obfuscation & Hermes Bytecode)
* **Mục tiêu & Nguy cơ:** Kẻ tấn công dùng công cụ `apktool`, `jadx-gui` giải nén file `.apk` cài đặt để trích xuất file `index.android.bundle` (chứa toàn bộ mã nguồn JavaScript nguyên bản), từ đó tìm ra các lỗ hổng logic nghiệp vụ và endpoint ẩn.
* **Cơ chế:**
  - Kích hoạt **Hermes JavaScript Engine**: Biên dịch toàn bộ mã nguồn JS sang mã nhị phân Bytecode của Hermes trước khi đóng gói APK. Kẻ tấn công mở ra chỉ thấy bytecode nhị phân, không thể đọc được code JS gốc.
  - Bật **ProGuard / R8 Obfuscation** trong `android/app/build.gradle`:
    - Co cụm và loại bỏ mã dư thừa (Shrinking).
    - Đổi tên toàn bộ biến, hàm, class native thành các ký tự vô nghĩa (`a`, `b`, `c`).
* **Vị trí file:**
  - `frontend/android/app/build.gradle`
  - `fontend_admin/android/app/build.gradle`

#### 14. Quản lý Bí mật & Triệt tiêu Rò rỉ Khóa (Zero Secret Leaks)
* **Mục tiêu & Nguy cơ:** Khóa bí mật ký token (`JWT_ACCESS_KEY`), mật khẩu kết nối MongoDB (`MONGO_URI`), hoặc khóa dịch vụ Firebase (`firebase-service-account.json`) bị đẩy lên kho mã nguồn công khai (GitHub), dẫn đến việc toàn bộ hệ thống bị chiếm quyền kiểm soát.
* **Cơ chế:**
  - Tuyệt đối không hardcode bí mật trong mã nguồn.
  - Tách toàn bộ khóa vào file `.env` tại thư mục gốc backend.
  - Cấu hình file `.gitignore` loại trừ: `.env`, `firebase-service-account.json`, `*.pem`, `*.jks`.
  - Trên môi trường triển khai thực tế (Cloud/Render), khóa được cấu hình thông qua biến môi trường của hệ điều hành (Environment Variables).
* **Vị trí file:**
  - `BE/DeliveryFood-BE/.env`
  - `BE/DeliveryFood-BE/.gitignore`

#### 15. Mã hóa Dữ liệu (AEAD AES-256-GCM & Envelope Encryption - Mục 3.2 KMA)
* **Mục tiêu & Nguy cơ:** Ngay cả khi đã có xác thực và phân quyền (RBAC, BOLA), dữ liệu nhạy cảm khi lưu trữ (Data at Rest) vẫn có thể bị lộ nếu kẻ tấn công đọc được tệp lưu cục bộ trên Android hoặc lấy được bản dump / backup của cơ sở dữ liệu MongoDB (chỉ có quyền đọc DB nhưng thấy toàn bộ SĐT, địa chỉ nhà dạng plain-text).
* **Cơ chế (Chuẩn Giáo trình Chương 3 - Mục 3.2 KMA):**
  1. **Chuẩn mã hóa có xác thực (AEAD - AES-256-GCM):**
     - Sử dụng thuật toán **AES-256-GCM** với Nonce/IV **12 byte (96 bit)** duy nhất cho mỗi lần mã hóa và Auth Tag **16 byte (128 bit)**.
     - Định dạng gói lưu chuẩn: `[Version (1 byte)] + [IV/Nonce (12 byte)] + [Ciphertext (N byte)] + [Tag (16 byte)]` (phần tăng thêm Overhead = 29 byte).
     - **AAD (Additional Authenticated Data):** Ràng buộc bản mã với ngữ cảnh bản ghi (`"DeliveryFood/v1/<userId>/<orderId>"`). Nếu kẻ tấn công copy bản mã từ đơn hàng này dán sang đơn hàng khác, quá trình giải mã sẽ thất bại ngay lập tức (`InvalidTag` / `Unsupported state`).
  2. **Trên Mobile Client (Android):**
     - Mọi dữ liệu nhạy cảm lưu offline (thông tin hồ sơ `userInfo`, địa chỉ đã lưu, cache đơn hàng) phải được mã hóa bằng **AES-256-GCM** với khóa lấy từ Android Keystore (hoặc lớp bọc AEAD tại tầng Repository/Storage) trước khi ghi xuống `AsyncStorage`/SQLite.
  3. **Trên Backend & Cơ sở dữ liệu (Envelope Encryption - Mã hóa theo phong bì):**
     - **DEK (Data Encryption Key):** Sinh ngẫu nhiên khóa AES 256-bit cho từng bản ghi đơn hàng/người dùng để mã hóa các trường PII nhạy cảm (`phone`, `shippingAddress`).
     - **KEK (Key Encryption Key):** Khóa chủ (Master Key lưu trong `.env` / KMS, tách biệt hoàn toàn với CSDL) dùng để bọc (`wrap`) DEK thành `wrapped_dek`.
     - Trong MongoDB **chỉ lưu bản mã & metadata mã hóa** (`crypto_version`, `kek_ref`, `wrapped_dek`, `nonce`, `ciphertext_with_tag`). Người có quyền `find()` trực tiếp trong MongoDB hoặc lấy được file backup/dump DB sẽ **không thể đọc được SĐT hay địa chỉ nhà** nếu không có quyền dùng KEK ở lớp Backend/KMS.
* **Vị trí file:**
  - `BE/DeliveryFood-BE/utils/cryptoEnvelope.js` *(Tạo mới: AES-256-GCM + DEK/KEK + AAD)*
  - `BE/DeliveryFood-BE/controllers/orderController.js` & `authController.js`
  - `frontend/utils/secureStorage.js` *(Bổ sung mã hóa AEAD cho dữ liệu hồ sơ/cache cục bộ)*

---

## 3. KỊCH BẢN KIỂM THỬ THỰC NGHIỆM (POC DEMONSTRATION SCENARIOS)

Khi bảo vệ đề tài trước Hội đồng Chấm thi / Giảng viên hướng dẫn, nhóm sẽ thực hiện các bài kiểm thử thực chứng (Proof of Concept - PoC) sau:

| STT | Kịch bản Demo Bảo mật | Công cụ Thực hiện | Hành vi Tấn công Thực nghiệm | Kết quả Kỳ vọng (Phòng thủ Thành công) |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Tấn công BOLA / IDOR** | Postman / cURL | Dùng Token của Khách hàng A gọi API `GET /order/:id_B` để xem trộm đơn của Khách hàng B. | Máy chủ trả về mã lỗi **`403 Forbidden: Bạn không có quyền truy cập đơn hàng này!`** |
| **2** | **Can thiệp Giá & Phí Ship** | Burp Suite Proxy | Bắt gói tin `POST /order/checkout`, sửa trường `shippingFee: 0` và đơn giá món ăn. | Server tự động tính lại 100% theo DB và khoảng cách GPS, từ chối giá sửa đổi của Client. |
| **3** | **Spam Đặt hàng (Double Spending)** | Postman Collection Runner | Gửi đồng thời 10 request đặt hàng với cùng 1 mã `X-Idempotency-Key` trong 500ms. | Chỉ có **duy nhất 1 đơn hàng được tạo** trong CSDL, 9 request còn lại nhận phản hồi trùng an toàn. |
| **4** | **Gian lận Fake GPS Shipper** | App "Fake GPS Location" | Bật ứng dụng Fake GPS trên điện thoại Android Shipper để nhảy tọa độ sang vị trí khác. | App Shipper phát hiện cờ `mocked: true`, **khóa nút nhận đơn và hiện cảnh báo đỏ gian lận**. |
| **5** | **Chống Chụp Màn hình** | Phím cứng Android | Bấm đồng thời phím Nguồn + Giảm âm lượng tại màn hình Checkout và Tracking đơn. | Android hiện thông báo: **"Không thể chụp màn hình do chính sách bảo mật"**, ảnh ra màu đen. |
| **6** | **Trích xuất Token từ Thiết bị** | ADB Shell (`run-as`) | Cắm cáp ADB, truy cập thư mục `/data/data/...` để đọc file `AsyncStorage`. | Token không nằm trong file XML plain-text mà được mã hóa an toàn trong **Android Hardware KeyStore**. |
| **7** | **Tấn công NoSQL Injection** | Postman | Gửi payload `{"username": "admin", "password": {"$ne": null}}` vào `/auth/login`. | Middleware Sanitize tự động xóa toán tử `$ne`, câu lệnh đăng nhập thất bại an toàn. |
| **8** | **Tấn công Dò mật khẩu Brute-force** | Python Script Loop | Gửi liên tục 10 request đăng nhập sai mật khẩu vào endpoint `/auth/login`. | Đến lần thứ 6, Server trả về mã lỗi **`429 Too Many Requests: Vui lòng thử lại sau 15 phút`**. |
| **9** | **Kiểm chứng Mã hóa CSDL (Mục 3.2)** | MongoDB Compass / Mongosh | Truy vấn trực tiếp collection `orders` trong MongoDB để đọc SĐT và địa chỉ giao hàng. | Các trường PII đều hiển thị dưới dạng bản mã (`ciphertext_with_tag`, `wrapped_dek`, `nonce`), không đọc được bản rõ. |
| **10** | **Kiểm chứng Sai ngữ cảnh AAD (Mục 3.2)** | Script Test / Unit Test | Giữ nguyên bản mã hợp lệ của Đơn A nhưng đổi `orderId` / `userId` khi dựng AAD để giải mã. | Bộ giải mã AES-GCM phát hiện sai AAD/Tag và ném lỗi xác thực, từ chối trả về bản rõ. |

---

## 4. KẾ HOẠCH THỰC HIỆN CHI TIẾT THEO TỪNG FILE (ACTION PLAN)

### Giai đoạn 1: Hoàn thiện Tầng Dữ liệu & API Backend (`BE/DeliveryFood-BE`)
1. **Chống BOLA/IDOR:**
   - Viết middleware `verifyOrderOwnership` trong `controllers/middlewareController.js`.
   - Gắn middleware vào các route `GET /order/:id` và `GET /order/track/:id` trong `routes/order.js`.
2. **Idempotency Key & Server-side Price Integrity:**
   - Cập nhật hàm `checkOut` trong `controllers/orderController.js`:
     - Kiểm tra header `X-Idempotency-Key`.
     - Tính khoảng cách bằng công thức Haversine dựa trên tọa độ Quán và Khách.
     - Lấy đơn giá chuẩn từ model `Product` trong MongoDB.
3. **Chống NoSQL Injection & Rate Limiting:**
   - Cài đặt `express-mongo-sanitize` và `express-rate-limit`.
   - Đăng ký middleware trong `app.js` và `routes/auth.js`.
4. **Mã hóa Dữ liệu theo Phong bì (Envelope Encryption - Mục 3.2 KMA):**
   - Tạo module `BE/DeliveryFood-BE/utils/cryptoEnvelope.js` thực hiện **AES-256-GCM** (IV 12 byte, Tag 16 byte, AAD gắn `userId/orderId`) và cơ chế **DEK/KEK** (lưu KEK trong `.env`).
   - Áp dụng mã hóa PII (`phone`, `shippingAddress`) trước khi lưu vào MongoDB và giải mã khi trả dữ liệu cho đúng chủ sở hữu.

### Giai đoạn 2: Hoàn thiện Tầng Ứng dụng Di động (`frontend` & `fontend_admin`)
5. **Mã hóa Dữ liệu Cục bộ trên Mobile (AEAD):**
   - Cập nhật `frontend/utils/secureStorage.js` để mã hóa cả thông tin `userInfo` / dữ liệu nhạy cảm cục bộ thay vì lưu plain-text trên `AsyncStorage`.
6. **Idempotency Key trên Mobile Client:**
   - Cập nhật `frontend/screens/CheckOutScreen.js`: Sinh `uuidv4()` và truyền qua header `X-Idempotency-Key` khi bấm đặt hàng.
7. **Chống Gian lận Fake GPS Shipper:**
   - Cập nhật `fontend_admin/screens/shipper/ShipperMapScreen.js` và `ShipperHomeScreen.js`: Kiểm tra `loc.mocked` trước khi thao tác.
8. **Bật cờ FLAG_SECURE chống chụp màn hình:**
   - Cập nhật `frontend/screens/CheckOutScreen.js` và `OrderTrackingScreen.js`: Tích hợp `expo-screen-capture` để chặn chụp/quay lén.
9. **PII Masking (Che giấu số điện thoại):**
   - Viết hàm tiện ích `maskPhoneNumber` và áp dụng trên giao diện Shipper (`ShipperHomeScreen.js`, `ShipperMapScreen.js`).

---
*Tài liệu được lập theo chuẩn đặc tả an toàn thông tin phục vụ bảo vệ đồ án tốt nghiệp / học phần Chuyên sâu An toàn Ứng dụng Di động.*
