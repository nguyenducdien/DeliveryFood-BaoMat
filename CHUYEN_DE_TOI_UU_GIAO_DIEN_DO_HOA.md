# BÁO CÁO CHUYÊN ĐỀ MÔN HỌC: TỐI ƯU PHẦN MỀM ỨNG DỤNG

**TÊN CHUYÊN ĐỀ:**
> **"TỐI ƯU HÓA GIAO DIỆN, ĐỒ HỌA VÀ QUẢN LÝ BỘ NHỚ (MEMORY FOOTPRINT) TRÊN HỆ SINH THÁI ỨNG DỤNG DI ĐỘNG ĐẶT ĐỒ ĂN (DELIVERYFOOD)"**  
> *(Optimization of UI/Graphics Rendering, Layout Pipeline and Memory Footprint across Mobile Client Ecosystem in Food Delivery Platform)*

---

## MỤC LỤC TỔNG QUAN

1. [CHƯƠNG 1: TỔNG QUAN VÀ BỐI CẢNH DỰ ÁN DELIVERYFOOD](#chương-1-tổng-quan-và-bối-cảnh-dự-án-deliveryfood)
   - [1.1. Bối cảnh bài toán trên hệ sinh thái ứng dụng](#11-bối-cảnh-bài-toán-trên-hệ-sinh-thái-ứng-dụng)
   - [1.2. Mục tiêu kỹ thuật và phạm vi chuyên đề](#12-mục-tiêu-kỹ-thuật-và-phạm-vi-chuyên-đề)
2. [CHƯƠNG 2: CÁC KỸ THUẬT TỐI ƯU GIAO DIỆN – ĐỒ HỌA VÀ TRIỂN KHAI TRỰC TIẾP TRÊN DỰ ÁN](#chương-2-các-kỹ-thuật-tối-ưu-giao-diện--đồ-họa-và-triển-khai-trực-tiếp-trên-dự-án)
   - [2.1. Nền tảng luồng thực thi và Ngân sách khung hình 16.6ms](#21-nền-tảng-luồng-thực-thi-và-ngân-sách-khung-hình-166ms)
   - [2.2. Cơ chế phân bổ bộ nhớ Bitmap và Chu kỳ Garbage Collection (GC)](#22-cơ-chế-phân-bổ-bộ-nhớ-bitmap-và-chu-kỳ-garbage-collection-gc)
   - [2.3. Triển khai chi tiết 5 kỹ thuật tối ưu trên mã nguồn dự án](#23-triển-khai-chi-tiết-5-kỹ-thuật-tối-ưu-trên-mã-nguồn-dự-án)
     - [2.3.1. Tối ưu cấu trúc Layout (Làm phẳng View & Bypass đo layout động)](#231-tối-ưu-cấu-trúc-layout-làm-phẳng-view--bypass-đo-layout-động)
     - [2.3.2. Giảm Overdraw và tối ưu lớp đồ họa (GPU Overdraw Optimization)](#232-giảm-overdraw-và-tối-ưu-lớp-đồ-họa-gpu-overdraw-optimization)
     - [2.3.3. Tối ưu hóa hình ảnh (Module Image Pipeline & Cloudinary CDN Resizing)](#233-tối-ưu-hóa-hình-ảnh-module-image-pipeline--cloudinary-cdn-resizing)
     - [2.3.4. Giảm tải cho UI Thread (List Virtualization, Memoization & Context Splitting)](#234-giảm-tải-cho-ui-thread-list-virtualization-memoization--context-splitting)
     - [2.3.5. Sử dụng Caching và Prefetching (Chính sách Cache đệm & Nạp trước)](#235-sử-dụng-caching-và-prefetching-chính-sách-cache-đệm--nạp-trước)
3. [CHƯƠNG 3: ĐO LƯỜNG THỰC NGHIỆM VÀ KẾT QUẢ ĐẠT ĐƯỢC](#chương-3-đo-lường-thực-nghiệm-và-kết-quả-đạt-được)
   - [3.1. Thiết lập môi trường và công cụ đo đạc chuẩn](#31-thiết-lập-môi-trường-và-công-cụ-đo-đạc-chuẩn)
   - [3.2. Kịch bản kiểm thử hiệu năng thực tế](#32-kịch-bản-kiểm-thử-hiệu-năng-thực-tế)
   - [3.3. Bảng số liệu định lượng Trước và Sau tối ưu (Before vs After)](#33-bảng-số-liệu-định-lượng-trước-và-sau-tối-ưu-before-vs-after)
   - [3.4. Kết luận và Hướng phát triển trong tương lai](#34-kết-luận-và-hướng-phát-triển-trong-tương-lai)

---

## CHƯƠNG 1: TỔNG QUAN VÀ BỐI CẢNH DỰ ÁN DELIVERYFOOD

### 1.1. Bối cảnh bài toán trên hệ sinh thái ứng dụng
Hệ thống **DeliveryFood** gồm hai ứng dụng di động độc lập được xây dựng trên React Native 0.81 (Expo SDK 54) với Hermes và New Architecture (`newArchEnabled=true`), chạy trên Android:
1. **Ứng dụng Khách hàng (`frontend`):** Phục vụ tìm kiếm, lướt thực đơn hàng trăm món ăn kèm hình ảnh độ phân giải cao tải từ Cloudinary, các banner sự kiện cuộn ngang (`PromoSwiper.js`) và tương tác giỏ hàng thời gian thực.
2. **Ứng dụng Quản trị viên & Tài xế (`fontend_admin`):** Quản lý thực đơn nhà hàng bằng `SwipeListView` (`FoodListScreen.js`), danh sách đơn hàng (`OrderListScreen.js`, `ShipperHomeScreen.js`, `ShipperHistoryScreen.js`) và sự kiện (`EventListScreen.js`, `EventDetailScreen.js`). Bản đồ tài xế (`ShipperMapScreen.js`) dùng Leaflet trong WebView.

**Các điểm nghẽn hiệu năng cốt lõi trước tối ưu:**
* **Sụt giảm khung hình nghiêm trọng (Jank/Frame Drops):** Tốc độ khung hình giảm từ 60 FPS xuống còn [[FPS_UI_TRUOC]] FPS khi cuộn nhanh danh mục món ăn hoặc chuyển tab đơn hàng, thao tác cảm ứng bị giật và phản hồi chậm trễ.
* **Bộ nhớ Heap phình to (Memory Bloat) & Nguy cơ Out-Of-Memory (OOM):** Hình ảnh nạp từ Cloudinary ở độ phân giải gốc nguyên bản. Bộ nhớ RAM tăng lên mức [[RAM_TRUOC_MB]] MB, có nguy cơ khiến Android kích hoạt cơ chế Low Memory Killer làm văng ứng dụng đột ngột.
* **Xung đột tài nguyên trên UI Thread:** Sự kiện cảm ứng, cuộn lướt, re-render diện rộng và giải mã Bitmap lớn diễn ra dồn dập, làm giao diện không kịp dựng hình trong ngân sách của mỗi frame.

### 1.2. Mục tiêu kỹ thuật và phạm vi chuyên đề
* **Mục tiêu khung hình:** Duy trì ổn định **[[FPS_MUC_TIEU]] FPS** cho cả UI Thread và JS Thread trong mọi điều kiện cuộn lướt danh sách và tương tác giỏ hàng.
* **Mục tiêu bộ nhớ & tài nguyên:** Cắt giảm **[[RAM_GIAM_PCT]]% RAM Heap** (từ [[RAM_TRUOC_MB]] MB xuống [[RAM_SAU_MB]] MB), giảm **[[BITMAP_GIAM_PCT]]% Bitmap Memory** và tiết kiệm **[[BANDWIDTH_GIAM_PCT]]% băng thông tải ảnh**.
* **Phạm vi triển khai:** Áp dụng trên các màn hình duyệt danh sách, thẻ hiển thị, giỏ hàng, tìm kiếm, sự kiện và lịch sử đơn hàng của ứng dụng Khách hàng `frontend`; và trên các màn hình danh sách món, đơn hàng, sự kiện của ứng dụng `fontend_admin`.

---

## CHƯƠNG 2: CÁC KỸ THUẬT TỐI ƯU GIAO DIỆN – ĐỒ HỌA VÀ TRIỂN KHAI TRỰC TIẾP TRÊN DỰ ÁN

### 2.1. Nền tảng luồng thực thi và Ngân sách khung hình 16.6ms
Giao diện di động được điều phối bởi 3 nhóm tác vụ chính (thường gọi là thread):
- **UI Thread (Main Thread):** Tiếp nhận sự kiện cảm ứng, thực hiện lệnh vẽ đồ họa và hiển thị pixel theo tần số quét phần cứng (60Hz / 120Hz).
- **JS Thread:** Chạy logic nghiệp vụ, gọi API, cập nhật State và tạo Virtual DOM.
- **Layout Thread (Yoga Engine):** Tính toán toạ độ và kích thước từ thuộc tính Flexbox.

Để đảm bảo mắt người cảm nhận chuyển động hoàn toàn mượt mà ở tần số 60 FPS, tổng thời gian xử lý cho mỗi khung hình không được vượt quá ngân sách:
$$\Delta t_{\text{frame}} \le \frac{1000\text{ ms}}{60\text{ FPS}} \approx 16.67\text{ ms}$$
Trong kiến trúc cũ, JS Thread giao tiếp với native qua Bridge bất đồng bộ; với New Architecture (đã bật ở cả hai app), JavaScript gọi trực tiếp vào native qua JSI nên không còn Bridge. Tuy vậy các nhóm tác vụ trên vẫn dùng chung một frame budget.

Nếu JS Thread bị block bởi logic nặng hoặc UI Thread bận giải mã đồ họa quá 16.67ms, khung hình tiếp theo sẽ bị bỏ qua (Drop Frame), gây hiện tượng giật cục (Jank).

### 2.2. Cơ chế phân bổ bộ nhớ Bitmap và Chu kỳ Garbage Collection (GC)
Hình ảnh hiển thị trên thiết bị bắt buộc phải giải mã sang mảng điểm ảnh thô (Bitmap Buffer) ở định dạng tiêu chuẩn `ARGB_8888` (4 byte/pixel):
$$\text{Memory}_{\text{Bitmap}} = \text{Width} \times \text{Height} \times 4\text{ bytes}$$
*Minh chứng:* Một bức ảnh món ăn chụp độ phân giải $3000 \times 2000\text{ px}$ tải từ CDN sẽ tiêu tốn:
$$3000 \times 2000 \times 4\text{ bytes} \approx 24\text{ MB RAM}$$
Chỉ cần hiển thị 15 món ăn trong danh sách, ứng dụng chiếm dụng ngay $\approx 360\text{ MB RAM}$. Việc liên tục cấp phát và huỷ các vùng nhớ Bitmap khổng lồ làm tăng áp lực lên bộ nhớ và tần suất **Garbage Collector (GC)**, có thể gây các khoảng khựng ngắn (micro-freezes) và nguy cơ bị Low Memory Killer chấm dứt tiến trình. (Từ Android 8.0, dữ liệu pixel của Bitmap nằm ở native heap.)

---

### 2.3. Triển khai chi tiết 5 kỹ thuật tối ưu trên mã nguồn dự án

Dưới đây là việc áp dụng thực tế 5 kỹ thuật chuẩn giáo trình vào các file mã nguồn của hệ sinh thái DeliveryFood:

#### 2.3.1. Tối ưu cấu trúc Layout (Làm phẳng View & Bypass đo layout động)
* **Vấn đề trước tối ưu:** Thẻ món ăn và danh sách bị lồng quá nhiều lớp `<View>` thừa, đồng thời FlatList không định nghĩa trước chiều cao item, buộc Yoga Engine phải đo đạc kích thước động bất đồng bộ (dynamic layout measurement) liên tục khi cuộn.
* **Triển khai trong mã nguồn:**
  - **Làm phẳng View:** Trong [`FoodCard.js`](frontend/components/FoodCard.js), gộp View bọc ảnh (`imageContainer`) vào thẳng `<Image>` (margin chuyển sang style của ảnh) → mỗi thẻ bớt 1 View; với danh sách 200 món là bớt 200 node trong cây View. Lớp `cardInternal` được giữ lại vì cần `overflow: 'hidden'` để bo góc.
  - **Bypass Layout Measurement với `getItemLayout`:** Trong [`FoodListScreen.js`](frontend/screens/authScreens/FoodListScreen.js) (cũng áp dụng ở danh sách ngang của `HomeScreen.js`), khai báo chiều cao một **dòng** (2 thẻ). Với `numColumns={2}`, `FlatList` coi mỗi dòng là một item, nên `index` truyền vào `getItemLayout` là chỉ số dòng chứ không phải chỉ số món. Chiều cao dòng được đo thật từ thẻ đầu tiên bằng `onLayout` (thẻ + lề dọc) thay vì dùng hằng số ước lượng:
    ```javascript
    const [rowHeight, setRowHeight] = useState(ESTIMATED_ROW_HEIGHT); // cập nhật từ onLayout của thẻ đầu tiên
    const getItemLayout = useCallback((data, index) => ({
      length: rowHeight,
      offset: rowHeight * index, // index là chỉ số DÒNG (mỗi dòng 2 món)
      index,
    }), [rowHeight]);
    ```
  - **Lưu ý:** Khi `getItemLayout` sai (ví dụ tính `offset` theo chỉ số món thay vì chỉ số dòng, hoặc dùng chiều cao lệch với thực tế), `FlatList` ước lượng sai cửa sổ cần dựng, và với danh sách vài trăm món thì lướt nhanh bị giật hình hoặc nhảy vị trí. `MyFavouriteScreen` không dùng `getItemLayout` vì chiều cao hàng phụ thuộc nội dung.
  - **Hiệu quả:** FlatList không cần đo kích thước từng hàng khi cuộn nhanh (fling). Mức cải thiện FPS: [[FPS_FLING_CAI_THIEN]] (xem mục 3.3).

#### 2.3.2. Giảm Overdraw và tối ưu lớp đồ họa (GPU Overdraw Optimization)
* **Vấn đề trước tối ưu:** Khi bật *Debug GPU Overdraw*, gần như toàn bộ màn hình ngả đỏ (vẽ đè từ 4 lần trở lên: [[OVERDRAW_TRUOC]]). Nguyên nhân chính nằm ở các lớp nền toàn màn hình chồng nhau của khung ứng dụng, chưa tính đến nội dung từng màn hình:
  1. Nền window của Android.
  2. `View` gốc trong `App.js` (`backgroundColor: '#fff'`).
  3. Nền scene của `native-stack`: React Navigation gán `backgroundColor: colors.background` (mặc định `rgb(242,242,242)`) cho mỗi scene.
  4. Nền scene của `bottom-tabs` (cùng màu theme).
  5. Nền container của chính màn hình (`#f8f9fa`, `#fcfdfd`...).
  6. Nền thẻ, ảnh và overlay bên trên.

  Chỉ riêng 5 lớp đầu đã vượt mức 4x, nên màn hình đỏ ngay cả khi thẻ chỉ có một lớp nền.
* **Triển khai trong mã nguồn:**
  - [`App.js`](frontend/App.js): đặt theme của `NavigationContainer` với `colors.background = 'transparent'` và bỏ `backgroundColor` của `View` gốc. Số lớp nền toàn màn hình giảm từ 5 xuống 2 (window và container của màn hình).
  - [`styles.xml`](frontend/android/app/src/main/res/values/styles.xml): giữ nền window màu trắng (`@color/splashscreen_background`) thay vì bỏ hẳn (`@null`). Thử bỏ nền window thì màn hình khởi động và mọi trạng thái loading chưa có nền riêng bị lộ nền đen (giữa lúc mở app và khung hình đầu tiên của React Native), nên lớp này được giữ lại. Mỗi màn hình vì vậy còn hai lớp nền toàn màn hình (window và container của màn hình).
  - Mỗi màn hình tự có nền đặc ở container gốc (đã rà soát toàn bộ màn hình điều hướng); riêng trạng thái loading/lỗi của `EventDetailScreen` được thêm nền để không lộ nền window.
  - Bỏ các nền thừa nằm dưới nội dung đã phủ kín: nền placeholder của `bannerWrapper` (`EventListScreen`), nền `itemImage` (`MyOrderScreen`, `MyFavouriteScreen`), nền `header` trùng màu container (`FoodListScreen`), nền `historyChipWrapper` trùng màu container (`SearchScreen`), nền `heroBannerWrapper` và `imageWrapper` nằm dưới ảnh phủ kín (`EventDetailScreen`).
  - Trong [`FoodCard.js`](frontend/components/FoodCard.js): bỏ lớp bọc ảnh có `backgroundColor` riêng (xem 2.3.1) và bỏ `backgroundColor: '#fff'` thừa của `<Image>`. Bỏ toàn bộ `shadow`/`elevation` của thẻ, ảnh và nút thêm (mỗi bóng đổ là thêm một lớp vẽ), thay bóng của thẻ bằng viền mảnh `#eceff3` để thẻ vẫn tách khỏi nền. Các `backgroundColor` còn lại đều có chức năng (nền thẻ `externalContainer`, badge giảm giá, nút tim, nút thêm).
  - Bỏ `shadow`/`elevation` của header (`HomeHeader.js`, `OrderHistoryScreen.js`) và thanh điều hướng dưới (`BottomNavigation.js`), cùng item của danh sách đơn hàng, yêu thích và giỏ hàng (`OrderHistoryScreen.js`, `MyFavouriteScreen.js`, `MyOrderScreen.js`) thanh chọn danh mục của `HomeScreen.js` và các khối của `ProfileScreen.js`: bóng của chúng (`shadowRadius` lớn) lan lên cả vùng nội dung danh sách bên dưới nên thêm một lớp vẽ đè; được thay bằng viền mảnh.
  - Giảm diện tích Texture Bitmap mà GPU phải buffer bằng cách nạp ảnh vừa vặn khung hình thay vì ảnh thô (xem 2.3.3).
* **Lưu ý:** Màn hình mới (kể cả màn hình loading) phải có nền đặc ở container gốc, nếu không sẽ lộ nền window (màu trắng). Cờ `isLoading` của đăng nhập/đăng ký/đăng xuất không được dùng để gỡ cả navigator; app tách riêng `isInitializing` (khôi phục phiên khi mở app) để màn hình đăng nhập không bị gỡ và dựng lại giữa chừng.
* **Hiệu quả:** Giảm số lớp vẽ đè trên toàn màn hình. Mức Overdraw sau tối ưu: [[OVERDRAW_SAU]] (xác nhận bằng Debug GPU Overdraw trên thiết bị, xem mục 3.3).

#### 2.3.3. Tối ưu hóa hình ảnh (Module Image Pipeline & Cloudinary CDN Resizing)
* **Vấn đề trước tối ưu:** Thẻ `<Image source={{ uri: item.image }} />` tải trực tiếp ảnh dung lượng [[DUNG_LUONG_ANH_GOC_MB]] MB từ Cloudinary vào khung ảnh nhỏ $110\text{ dp}$, gây lãng phí Bitmap RAM nghiêm trọng.
* **Triển khai trong mã nguồn:**
  - Xây dựng module dùng chung: [`frontend/utils/imageOptimizer.js`](frontend/utils/imageOptimizer.js) và [`fontend_admin/utils/imageOptimizer.js`](fontend_admin/utils/imageOptimizer.js):
    ```javascript
    export function getOptimizedImageUrl(originalUrl, targetWidth = 300, targetHeight = 300) {
      if (!originalUrl || typeof originalUrl !== "string") return "https://via.placeholder.com/150";
      const trimmed = originalUrl.trim();
      if (trimmed.includes("cloudinary.com") && trimmed.includes("/upload/")) {
        const transformParams = `w_${targetWidth},h_${targetHeight},c_fill,q_auto,f_auto`;
        if (/\/upload\/[a-zA-Z0-9_,.-]+\//.test(trimmed) && !trimmed.includes("/upload/v")) {
          return trimmed.replace(/\/upload\/[a-zA-Z0-9_,.-]+\//, `/upload/${transformParams}/`);
        }
        return trimmed.replace("/upload/", `/upload/${transformParams}/`);
      }
      return trimmed;
    }
    ```
  - **Tích hợp:**
    - `FoodCard.js`: Tự động resize ảnh về $220 \times 220\text{ px}$ (Retina x2 cho khung $110\text{ dp}$).
    - `PromoSwiper.js`: Tự động resize banner về $800 \times 416\text{ px}$.
    - `EventListScreen.js`: Resize banner sự kiện về $800 \times 320\text{ px}$.
    - `MyFavouriteScreen.js` ($180 \times 180$), `MyOrderScreen.js` ($160 \times 160$), `ProductDetailScreen.js` ($600 \times 600$).
    - Admin: `FoodListScreen.js` ($120 \times 120$ cho khung $60\text{ dp}$), `EventListScreen.js` ($800 \times 300$), `EventDetailScreen.js` (banner $800 \times 400$, sản phẩm $120 \times 120$), `OrderListScreen.js` (ảnh xác nhận $600 \times 288$), `ShipperHistoryScreen.js` ($80 \times 80$).
  - **Lưu ý:** hàm chỉ biến đổi URL Cloudinary; ảnh từ nguồn khác được giữ nguyên. Việc đã `resize` ở CDN khiến Android không phải giải mã ảnh lớn rồi mới thu nhỏ.
  - **Hiệu quả:** Định dạng tự động chuyển sang **WebP** (`f_auto`), nén chất lượng thông minh (`q_auto`). File ảnh giảm từ [[ANH_TRUOC_KB]] KB xuống [[ANH_SAU_KB]] KB (giảm [[ANH_GIAM_PCT]]%). RAM Bitmap lý thuyết cho ảnh 220×220 là $220 \times 220 \times 4 \approx 0.19\text{ MB}$ (tính theo công thức mục 2.2); số đo thực tế: [[BITMAP_MOI_ANH_MB]] MB/ảnh.

#### 2.3.4. Giảm tải cho UI Thread (List Virtualization, Memoization & Context Splitting)
* **Vấn đề trước tối ưu:** Khi người dùng bấm thêm món ăn vào giỏ, toàn bộ danh sách 200 món ăn và Header bị kích hoạt re-render đồng loạt (Cascading Re-render). Danh sách FlatList chưa có cấu hình Windowing nên nạp quá nhiều View vào bộ nhớ.
* **Triển khai trong mã nguồn:**
  - **Bọc `React.memo` với custom comparator cho `FoodCard.js`:**
    ```javascript
    function arePropsEqual(prevProps, nextProps) {
      const prevImageUri = typeof prevProps.image === 'object' ? prevProps.image?.uri : prevProps.image;
      const nextImageUri = typeof nextProps.image === 'object' ? nextProps.image?.uri : nextProps.image;
      return prevProps.dishName === nextProps.dishName &&
             prevProps.price === nextProps.price &&
             prevProps.discountPercent === nextProps.discountPercent &&
             prevProps.liked === nextProps.liked &&
             prevImageUri === nextImageUri &&
             prevProps.onPress === nextProps.onPress &&
             prevProps.onLike === nextProps.onLike &&
             prevProps.onAdd === nextProps.onAdd;
    }
    export default memo(FoodCard, arePropsEqual);
    ```
  - **Context Splitting trong [`frontend/context/CartContext.js`](frontend/context/CartContext.js):**
    Tách thành `CartStateContext` và `CartDispatchContext`. Các màn hình `FoodListScreen`, `ProductDetailScreen`, `SearchScreen`, `HomeScreen`, `MyFavouriteScreen`, `EventDetailScreen`, `MyOrderScreen`, `CheckOutScreen`, `CheckOutSuccess` dùng `useCartState()` (chỉ khi cần `cartItems`/`itemCount`) và `useCartDispatch()` (action ổn định) thay cho hook gộp `useCart()`. Màn hình chỉ cần action như `FoodListScreen` sẽ không re-render khi giỏ hàng đổi. Hook `useCart()` vẫn được giữ trong `CartContext.js` để tương thích ngược.
  - **List Virtualization (Windowing):** Chuẩn hóa cấu hình `FlatList` trên `FoodListScreen`, `HomeScreen`, `MyFavouriteScreen`, `MyOrderScreen`, `SearchScreen`, `OrderHistoryScreen`, `EventListScreen` (khách hàng) và `FoodListScreen` (`SwipeListView`), `OrderListScreen`, `ShipperHomeScreen`, `ShipperHistoryScreen`, `ShipperManageScreen`, `EventListScreen` (admin):
    ```javascript
    initialNumToRender={8}
    maxToRenderPerBatch={8}
    windowSize={5}
    removeClippedSubviews={Platform.OS === 'android'}
    ```
    (giá trị `initialNumToRender`/`maxToRenderPerBatch` hơi khác nhau theo kích thước item của từng màn hình; riêng `FoodListScreen` dùng `initialNumToRender={6}`, `maxToRenderPerBatch={4}`, `windowSize={7}`, `updateCellsBatchingPeriod={30}`, tính theo dòng 2 thẻ, để mỗi đợt dựng không vượt quá một frame khi lướt nhanh). Danh sách admin **không dùng `getItemLayout`** vì chiều cao item thay đổi (card đơn hàng mở rộng được, hàng món ăn phụ thuộc nội dung).
  - **Tối ưu từng danh sách (khách hàng):**
    - Mọi item được tách thành component `React.memo` với callback ổn định (`useCallback`): `SearchFoodItem` (`SearchScreen`), `FavouriteRow` (`MyFavouriteScreen`), `OrderCard` (`OrderHistoryScreen`), `EventCard` (`EventListScreen`), `EventProductCard` (`EventDetailScreen`), cùng `FoodListItem` và `CartItemRow` đã có. Dữ liệu hiển thị (ngày, chuỗi tên món, đếm ngược) tính một lần bằng `useMemo` thay vì mỗi lần render.
    - `SearchScreen`: debounce 300 ms cho ô tìm kiếm và dùng `AbortController` để hủy yêu cầu cũ (trước đây gọi API cho từng phím gõ, và gọi hai lần khi mở màn hình).
    - `FavouriteContext`: `isFavourite` tra cứu bằng `Set` (O(1)) thay vì `.some()` (O(n)) cho từng thẻ.
    - `MyFavouriteScreen`: tạo `Intl.NumberFormat` một lần thay vì mỗi hàng; bỏ import màn hình không dùng.
    - `OrderHistoryScreen`: sắp xếp theo chuỗi ISO-8601 thay vì tạo đối tượng `Date` trong mỗi lần so sánh.
    - `EventDetailScreen`: chuyển lưới món từ `ScrollView` + `.map` (dựng toàn bộ cùng lúc) sang `FlatList` hai cột có windowing, và dùng `expo-image` kèm URL Cloudinary đã resize cho banner và ảnh món.
    - `ProductDetailScreen`: danh sách đánh giá chỉ dựng 5 mục đầu, bấm "Xem thêm" để hiện tiếp.
  - **Hiệu quả:** Giảm số lần render dư thừa của danh sách khi giỏ hàng thay đổi. *Số liệu cụ thể xem mục 3.3, cần đối chiếu với bản đo thực tế.*

#### 2.3.5. Sử dụng Caching và Prefetching (Chính sách Cache đệm & Nạp trước)
* **Vấn đề trước tối ưu:** Cuộn qua lại giữa các danh mục phải tải lại ảnh từ đầu qua kết nối mạng; ảnh banner chỉ bắt đầu tải khi đã hiển thị nên có độ trễ khi carousel chuyển trang.
* **Triển khai trong mã nguồn:**
  - **Active Image Caching với `expo-image`:** Thuộc tính `cache: "force-cache"` của `<Image>` gốc React Native chỉ có hiệu lực trên iOS, nên ảnh remote được chuyển sang `expo-image` (`cachePolicy="memory-disk"`, `contentFit="cover"`, `transition={150}`) tại `FoodCard.js`, `PromoSwiper.js`, `EventListScreen.js`, `MyFavouriteScreen.js`, `MyOrderScreen.js`, `ProductDetailScreen.js` (khách hàng) và `FoodListScreen.js`, `OrderListScreen.js`, `EventListScreen.js`, `EventDetailScreen.js`, `ShipperHistoryScreen.js` (admin). Cache RAM + đĩa được kiểm soát tường minh trên cả Android và iOS. Ảnh local `require(...)` vẫn dùng `Image` của React Native.
  - **Prefetching Banner & Dữ liệu:**
    Trong [`frontend/components/PromoSwiper.js`](frontend/components/PromoSwiper.js), kích hoạt `Image.prefetch(optimizedUri, "memory-disk")` (của `expo-image`) để tải trước toàn bộ ảnh banner vào bộ nhớ đệm trước khi carousel chuyển trang:
    ```javascript
    const optimizedUri = getOptimizedImageUrl(rawUrl, 800, 416);
    Image.prefetch(optimizedUri, "memory-disk"); // Tải trước vào cache RAM + đĩa
    imageSource = { uri: optimizedUri };
    ```
  - API hiện trả toàn bộ danh sách món (không phân trang), nên chưa dùng `onEndReached`/`onEndReachedThreshold`; phân trang là hướng phát triển.
  - **Hiệu quả:** Banner được tải sẵn trước khi carousel chuyển trang; ảnh đã resize nhỏ nên tải lại nhanh hơn rõ rệt.

---

## CHƯƠNG 3: ĐO LƯỜNG THỰC NGHIỆM VÀ KẾT QUẢ ĐẠT ĐƯỢC

### 3.1. Thiết lập môi trường và công cụ đo đạc chuẩn
- **Môi trường kiểm thử:** Thiết bị Android thật (kết nối USB Debugging qua ADB), build **release** cho FPS, RAM và Janky Frames. Bản development chạy JavaScript ở chế độ dev (React kiểm tra thêm ở mỗi lần render, mã không tối ưu, `FlatList` bật thêm bộ theo dõi fill rate) nên chậm hơn rõ rệt và danh sách dài có thể giật dù bản release vẫn mượt. Riêng JS FPS chỉ đo được bằng Performance Monitor trên bản development và cần ghi rõ điều này.
- **Công cụ đo lường chuyên sâu:**
  1. **React Native Performance Monitor:** Bật qua Dev Menu (`adb shell input keyevent 82`) để đo chỉ số tức thời của **UI FPS**, **JS FPS** và **RAM** (chỉ có trên bản development). Với bản release, đếm Janky Frames bằng `adb shell dumpsys gfxinfo <package>`. Before và After phải dùng cùng loại build.
  2. **Android Studio Profiler:** Đo lường biểu đồ thời gian thực của **Memory Allocation (Heap Dump)**, **CPU Usage (%)**, và **Network Payload (KB)**.
  3. **Debug GPU Overdraw (Android Developer Options):** Phân tích trực quan mức độ vẽ đè pixel của GPU thông qua mã màu (Xanh dương, Xanh lá, Đỏ).
  4. **React DevTools Profiler (`npx react-devtools`):** Ghi lại biểu đồ **Flamegraph** đo lường số lần re-render và thời gian thực thi của từng component con.

**Công cụ nào cho chỉ số nào:** Android Studio Profiler cho những gì ở **tầng hệ thống** (bộ nhớ, mạng, CPU, luồng chính); React DevTools Profiler cho những gì **trong React** (component nào render lại, bao nhiêu lần, mất bao lâu). Hai công cụ trả lời hai câu hỏi khác nhau, không thay thế nhau. Các công cụ cần app ở chế độ debug (Performance Monitor, React DevTools, Layout Inspector, Profiler của Android Studio) chỉ dùng được ở bản development; với số đo ở development chỉ ghi **số đếm** (số lần render, số View mount), không ghi thời gian tuyệt đối.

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

### 3.2. Kịch bản kiểm thử hiệu năng thực tế
- **Kịch bản 1 (Scroll Stress Test - Ứng dụng Khách hàng):** Cuộn nhanh liên tục danh sách 200 món ăn trong 60 giây (Fling Scroll liên tục) và thực hiện thêm liên tiếp 20 món vào giỏ hàng.
- **Kịch bản 2 (Order History & Search - Ứng dụng Khách hàng):** Mở `OrderHistoryScreen.js` với 100 đơn hàng và cuộn liên tục; nhập tìm kiếm liên tục trong `SearchScreen.js`.

Thực nghiệm chỉ đo trên ứng dụng Khách hàng.

**Dữ liệu thử nghiệm:** danh sách ngắn không bộc lộ hiệu quả của windowing và `getItemLayout`, nên dữ liệu được nhân bản bằng hai script trong `backend/scripts/`: `seedFoods.js` (nhân bản món từ món có sẵn, ảnh có URL riêng) và `seedOrders.js` (đơn hàng đã giao/đã hủy cho tài khoản đo). Dữ liệu seed có tiền tố `[SEED]` nên xóa sạch bằng `--clean` sau khi đo, và `seedOrders.js` chỉ dùng món thật để xóa món seed không làm đơn bị mất món.

#### Danh sách test case (ứng dụng Khách hàng)

Mỗi test case chạy ở cả hai phiên bản (trước và sau tối ưu), cùng thiết bị và cùng dữ liệu.

| ID | Kỹ thuật | Màn hình và thao tác | Công cụ và chỉ số | Kết quả mong đợi |
| :--- | :--- | :--- | :--- | :--- |
| TC-01 | Layout | `FoodListScreen`: fling liên tục 200 món trong 60 giây | Perf Monitor (UI/JS FPS), quan sát khoảng trắng | Không có khoảng trắng khi cuộn; FPS đạt [[FPS_MUC_TIEU]] |
| TC-02 | Overdraw | Mở lần lượt `HomeScreen`, `SearchScreen`, `FoodListScreen`, `MyFavouriteScreen`, `OrderHistoryScreen`, `MyOrderScreen`, `EventListScreen`; bật Debug GPU Overdraw, chụp màn hình | Ảnh chụp màu Overdraw từng màn hình | Vùng nền không còn đỏ; vùng thẻ không quá xanh lá |
| TC-03 | Overdraw | Chuyển màn hình (push/pop) và chuyển tab khi bật Debug GPU Overdraw | Quan sát, ảnh chụp | Không lộ nền sai, không nhấp nháy khi chuyển cảnh |
| TC-04 | Image Pipeline | `FoodListScreen`: cuộn hết 200 món | Memory Profiler (RAM, Bitmap) | RAM và Bitmap giảm ([[RAM_SAU_MB]] MB) |
| TC-05 | Image Pipeline | Một phiên lướt từ `HomeScreen` qua `FoodListScreen` | Network Profiler (payload ảnh) | Payload ảnh giảm ([[NET_SAU_MB]] MB) |
| TC-06 | Memoization | `FoodListScreen`: bấm thêm 20 món vào giỏ | React DevTools Profiler (số lần render `FoodCard`) | Các `FoodCard` không liên quan không re-render |
| TC-07 | Context Splitting | `FoodListScreen`: thêm món vào giỏ; xem badge giỏ ở `HomeScreen` | React DevTools Profiler | `FoodListScreen` không re-render; badge ở `HomeScreen` cập nhật đúng |
| TC-08 | Windowing | `OrderHistoryScreen` với 100 đơn: cuộn liên tục | Layout Inspector (số View mount), Memory Profiler | Số item mount giới hạn theo `windowSize`; RAM ổn định |
| TC-09 | Cache | `FoodListScreen` → `HomeScreen` → `FoodListScreen` (lần 2) | Network Profiler (số request ảnh lần 2) | Lần 2 không phát sinh request ảnh (cache hit) |
| TC-10 | Cache (offline) | Duyệt xong rồi bật chế độ máy bay, mở lại màn hình đã duyệt | Quan sát | Ảnh đã duyệt vẫn hiển thị |
| TC-11 | Hồi quy giỏ hàng | Thêm món, tăng/giảm số lượng, xóa món, thanh toán | Quan sát chức năng | Badge và nội dung giỏ đúng sau mỗi thao tác |
| TC-12 | Hồi quy ảnh | Món không có ảnh, URL tương đối, URL không phải Cloudinary | Quan sát | Ảnh hiển thị hoặc dùng ảnh thay thế, không lỗi |
| TC-13 | Tìm kiếm | `SearchScreen`: gõ nhanh một từ khóa dài, rồi xóa và gõ từ khóa khác | Network Profiler (số request API) | Số request giảm nhờ debounce; kết quả hiển thị luôn khớp từ khóa cuối cùng |
| TC-14 | Windowing | `EventDetailScreen` của sự kiện có từ 100 món: cuộn liên tục | Layout Inspector (số View mount); Memory Profiler | Số item mount giới hạn theo `windowSize`; RAM ổn định |

### 3.3. Bảng số liệu định lượng Trước và Sau tối ưu (Before vs After)

> **Lưu ý về nguồn số liệu:** các số liệu dưới đây phải được thay bằng kết quả đo thực tế trên thiết bị (Perf Monitor, Android Studio Profiler, Debug GPU Overdraw) và minh chứng (ảnh chụp, log) lưu trong `docs/evidence/`. Số nào chưa đo thì ghi rõ "ước lượng". Cách lấy mẫu: cùng thiết bị, cùng build release, cùng kịch bản 3.2, lặp 3 lần lấy trung bình; "Before" đo bằng `git stash`/checkout về commit trước tối ưu.

| Tiêu chí kỹ thuật (Metrics) | Trước tối ưu (Baseline) | Sau tối ưu (Optimized) | Mức cải thiện (%) |
| :--- | :---: | :---: | :---: |
| **UI Frame Rate (FPS trung bình)** | [[UI_FPS_TRUOC]] | [[UI_FPS_SAU]] | [[UI_FPS_CAI_THIEN]] |
| **JS Frame Rate (FPS trung bình)** | [[JS_FPS_TRUOC]] | [[JS_FPS_SAU]] | [[JS_FPS_CAI_THIEN]] |
| **Số khung hình bị rớt (Janky Frames)** | [[JANK_TRUOC]] frames / phút | [[JANK_SAU]] frames / phút | [[JANK_CAI_THIEN]] |
| **GPU Overdraw (Đo trực quan)** | [[OVERDRAW_TRUOC]] | [[OVERDRAW_SAU]] | [[OVERDRAW_NHAN_XET]] |
| **Bộ nhớ RAM sử dụng (Memory Heap RSS)** | [[RAM_TRUOC_MB]] MB | [[RAM_SAU_MB]] MB | [[RAM_CAI_THIEN]] |
| **Kích thước Bitmap trong RAM** | [[BITMAP_TRUOC_MB]] MB | [[BITMAP_SAU_MB]] MB | [[BITMAP_CAI_THIEN]] |
| **Băng thông mạng tải ảnh (Network Payload)** | [[NET_TRUOC_MB]] MB / phiên lướt | [[NET_SAU_MB]] MB / phiên lướt | [[NET_CAI_THIEN]] |
| **Thời gian phản hồi tương tác (TTI)** | [[TTI_TRUOC_MS]] ms | [[TTI_SAU_MS]] ms | [[TTI_CAI_THIEN]] |

> Thay toàn bộ `[[...]]` bằng số đo thực tế. Kiểm tra bằng `grep -n "\[\[" CHUYEN_DE_TOI_UU_GIAO_DIEN_DO_HOA.md`: không còn kết quả nào mới được nộp.

---

### 3.4. Kết luận và Hướng phát triển trong tương lai
* **Kết luận đạt được:**
  - Chuyên đề áp dụng 5 kỹ thuật tối ưu để cải thiện tốc độ khung hình (từ [[UI_FPS_TRUOC]] lên [[UI_FPS_SAU]] FPS) và giảm [[RAM_CAI_THIEN]] dung lượng RAM, qua đó giảm nguy cơ Out-Of-Memory.
  - Các kỹ thuật dùng API chuẩn của React Native/Expo và dịch vụ CDN sẵn có, không cần thay đổi backend, và có thể tái sử dụng cho cả hai ứng dụng.
* **Hạn chế đã biết:**
  - Chưa có cache cho ảnh avatar, ảnh trang chào (`SignInWelcomeScreen`) và `HomeHeader`; các ảnh này nhỏ hoặc local nên chưa chuyển sang `expo-image`.
  - `getItemLayout` của `FoodListScreen` dùng chiều cao dòng đo từ thẻ đầu tiên; giả định mọi thẻ cao bằng nhau (`FoodCard` có `minHeight` cố định cho phần chân thẻ). Nếu đổi style thẻ làm chiều cao thẻ thay đổi theo nội dung thì giả định này không còn đúng.
  - `FoodDetailScreen.js` (khách hàng) không nằm trong navigation (mã không dùng).
  - Admin dùng NativeWind (`className`), mà `expo-image` không nhận `className`, nên style ảnh được chuyển sang prop `style`.
  - Ảnh chụp cục bộ của tài xế (`ShipperHomeScreen`) là file local nên không qua CDN.
* **Hướng phát triển trong tương lai:**
  - Thêm phân trang cho API món ăn (`onEndReached`).
  - Thiết kế lại item danh sách admin có chiều cao cố định để áp dụng `getItemLayout`.
  - Nghiên cứu tối ưu hóa luồng dữ liệu GPS và WebSocket của tài xế thông qua thuật toán lọc không gian - thời gian (Spatial-Temporal Throttling).

---
*Tài liệu chuyên đề chuẩn hóa dành cho môn học **Tối ưu phần mềm ứng dụng** - Hệ thống DeliveryFood.*
