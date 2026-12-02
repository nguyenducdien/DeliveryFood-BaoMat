# TÀI LIỆU GIẢI THÍCH CHI TIẾT CÁC KỸ THUẬT TỐI ƯU TRONG DỰ ÁN DELIVERYFOOD

> **Mục đích tài liệu:** Giải thích cơ chế hoạt động ở tầng sâu (under-the-hood), nguyên nhân gây nghẽn trước tối ưu và cách khắc phục trong code thực tế cho từng kỹ thuật. Số liệu đo Before/After nằm ở `CHUYEN_DE_TOI_UU_GIAO_DIEN_DO_HOA.md` (các ô `[[...]]` được điền từ kết quả đo thực tế).
>
> Phạm vi: ứng dụng Khách hàng (`frontend`) là trọng tâm; ứng dụng admin (`fontend_admin`) chỉ áp dụng các kỹ thuật về ảnh và windowing.

---

## MỤC LỤC CHI TIẾT

1. [Kỹ thuật 1: Tối ưu cấu trúc Layout và `getItemLayout`](#kỹ-thuật-1-tối-ưu-cấu-trúc-layout-và-getitemlayout)
2. [Kỹ thuật 2: Giảm GPU Overdraw](#kỹ-thuật-2-giảm-gpu-overdraw)
3. [Kỹ thuật 3: Image Pipeline và Cloudinary CDN Resizing](#kỹ-thuật-3-image-pipeline-và-cloudinary-cdn-resizing)
4. [Kỹ thuật 4: Giảm tải UI Thread (Virtualization, Memoization, Context Splitting)](#kỹ-thuật-4-giảm-tải-ui-thread-virtualization-memoization-context-splitting)
5. [Kỹ thuật 5: Caching và Prefetching](#kỹ-thuật-5-caching-và-prefetching)
6. [Lưu ý khi đánh giá hiệu năng: bản development và bản release](#lưu-ý-khi-đánh-giá-hiệu-năng-bản-development-và-bản-release)
7. [Bảng tóm tắt đối chiếu](#bảng-tóm-tắt-đối-chiếu-vấn-đề---giải-pháp---file-áp-dụng---hiệu-quả)

---

## KỸ THUẬT 1: TỐI ƯU CẤU TRÚC LAYOUT VÀ `getItemLayout`

### 1.1. Bản chất vấn đề
Trong React Native, bố cục (Flexbox) được tính bởi **Yoga Layout** (C++). Mặc định, `FlatList` **không biết trước** chiều cao của từng item, nên phải mount item, đo kích thước thật (`onLayout`), rồi mới tính được vị trí cuộn và quyết định dựng item tiếp theo.

Khi người dùng vuốt nhanh (fling), việc đo này không theo kịp, nên danh sách xuất hiện khoảng trắng hoặc bị giật.

### 1.2. Giải pháp
**Làm phẳng View** trong [`FoodCard.js`](frontend/components/FoodCard.js): View bọc ảnh (`imageContainer`) được gộp vào thẳng `<Image>`, mỗi thẻ bớt một View. Lớp `cardInternal` được giữ lại vì cần `overflow: 'hidden'` để bo góc.

**Cung cấp `getItemLayout`** để `FlatList` tính vị trí mà không cần đo. Có một điểm rất dễ sai:

> Với `numColumns={2}`, `FlatList` gộp các món thành từng **dòng** (mỗi dòng 2 món) và coi mỗi dòng là một item. Vì vậy `index` truyền vào `getItemLayout` là **chỉ số dòng**, không phải chỉ số món.

```javascript
// FoodListScreen.js
const [rowHeight, setRowHeight] = useState(ESTIMATED_ROW_HEIGHT); // đo thật từ thẻ đầu tiên (onLayout)

const getItemLayout = useCallback((data, index) => ({
    length: rowHeight,
    offset: rowHeight * index,   // index là chỉ số DÒNG (mỗi dòng 2 món)
    index,
}), [rowHeight]);
```
Chiều cao dòng được đo từ `onLayout` của thẻ đầu tiên (chiều cao thẻ cộng lề dọc `FOOD_CARD_VERTICAL_MARGIN * 2`). Để mọi thẻ cao bằng nhau, phần chân thẻ có `minHeight` cố định (thẻ có hoặc không có giá gốc gạch ngang vẫn cao như nhau).

### 1.3. Bài học: `getItemLayout` sai còn tệ hơn không có
Phiên bản đầu dùng `offset = ROW_HEIGHT * Math.floor(index / 2)` với `ROW_HEIGHT = 280`. Cách này sai hai chỗ: coi `index` là chỉ số món (nên mọi vị trí bị tính bằng một nửa thực tế), và hằng số 280px lệch so với chiều cao dòng thật. Với vài chục món lỗi ít lộ, nhưng với hàng trăm món (sau khi seed dữ liệu) `FlatList` ước lượng sai cửa sổ cần dựng và lướt nhanh bị giật hình.

Vì vậy `MyFavouriteScreen` **không** dùng `getItemLayout` (chiều cao hàng phụ thuộc nội dung: tên 1–2 dòng, nhãn giảm giá). `HomeScreen` (danh sách ngang) dùng `CARD_WIDTH + CARD_SPACING`, khớp đúng nên giữ.

---

## KỸ THUẬT 2: GIẢM GPU OVERDRAW

### 2.1. Bản chất vấn đề
**GPU Overdraw** là việc GPU vẽ lên cùng một điểm ảnh **nhiều hơn một lần** trong một frame. Công cụ *Debug GPU Overdraw* của Android tô màu theo **số lần vẽ**: 1 lần là màu gốc, 2 lần xanh dương, 3 lần xanh lá, 4 lần hồng, từ 5 lần đỏ.

Màn hình của DeliveryFood gần như toàn đỏ vì các lớp nền toàn màn hình chồng lên nhau, trước khi tính đến thẻ và ảnh:
```
[1] Nền window của Android
 └─ [2] View gốc trong App.js (backgroundColor: '#fff')
     └─ [3] Nền scene của native-stack (React Navigation gán colors.background, mặc định rgb(242,242,242))
         └─ [4] Nền scene của bottom-tabs (cùng màu theme)
             └─ [5] Nền container của màn hình (#f8f9fa, ...)
                 └─ [6] Nền thẻ, ảnh, overlay, bóng đổ (shadow/elevation)
```

### 2.2. Giải pháp
- **`App.js`:** đặt theme của `NavigationContainer` với `colors.background = 'transparent'` và bỏ `backgroundColor` của `View` gốc (bỏ lớp 2, 3, 4).
- **`android/app/src/main/res/values/styles.xml`:** giữ nền window màu trắng (`@color/splashscreen_background`) thay vì bỏ hẳn (`@null`). Đã thử `@null` nhưng màn hình khởi động và các trạng thái loading chưa có nền riêng bị lộ nền đen (giữa lúc mở app và khung hình đầu tiên của React Native), nên lớp này được giữ lại; mỗi màn hình còn hai lớp nền toàn màn hình (window và container). Muốn bỏ nốt lớp window cần xử lý ở `MainActivity` (gỡ nền sau khung hình đầu tiên), nằm ngoài phạm vi.
- **Bỏ nền thừa** nằm dưới nội dung đã phủ kín: nền placeholder dưới banner/ảnh (`EventListScreen`, `MyOrderScreen`, `MyFavouriteScreen`, `EventDetailScreen`), nền `header` hoặc chip trùng màu container (`FoodListScreen`, `SearchScreen`).
- **Bỏ `shadow`/`elevation`** của thẻ (`FoodCard`), header (`HomeHeader`, `OrderHistoryScreen`), thanh điều hướng dưới (`BottomNavigation`), item danh sách (`OrderHistoryScreen`, `MyFavouriteScreen`, `MyOrderScreen`), thanh danh mục (`HomeScreen`) và các khối của `ProfileScreen`. Bóng đổ là thêm một lớp vẽ (và bóng lớn lan lên cả vùng nội dung bên dưới); được thay bằng viền mảnh để thẻ vẫn tách khỏi nền.
- **Ảnh vừa khung** (Kỹ thuật 3) giảm diện tích texture mà GPU phải xử lý.

**Lưu ý:** màn hình mới phải có nền đặc ở container gốc, nếu không sẽ lộ nền window. `MainActivity` đặt `AppTheme` trước `onCreate` và manifest dùng `adjustResize`, nên bỏ nền window không làm lộ vùng đen khi hiện bàn phím.

### 2.3. Kết quả
Số lớp nền toàn màn hình giảm từ 5 xuống 2. Mức Overdraw: [[OVERDRAW_TRUOC]] trước tối ưu, [[OVERDRAW_SAU]] sau tối ưu (xác nhận bằng Debug GPU Overdraw). Mức giảm tải GPU: [[GPU_GIAM]].

---

## KỸ THUẬT 3: IMAGE PIPELINE VÀ CLOUDINARY CDN RESIZING

### 3.1. Bản chất vấn đề
Ảnh nén 2 MB trên server **không** chỉ tốn 2 MB RAM. Để hiển thị, Android phải giải mã ảnh thành Bitmap `ARGB_8888` (4 byte mỗi điểm ảnh):
$$\text{RAM Bitmap} = \text{Width} \times \text{Height} \times 4\text{ bytes}$$

Ảnh gốc $3000 \times 2000\text{ px}$ tốn $3000 \times 2000 \times 4 = 24.000.000\text{ bytes} \approx 24\text{ MB}$ RAM. Hiển thị 15 món là $15 \times 24 = 360\text{ MB}$, nguyên nhân hàng đầu gây Out-Of-Memory trên Android.

### 3.2. Giải pháp
Module [`frontend/utils/imageOptimizer.js`](frontend/utils/imageOptimizer.js) (và bản của admin) chèn tham số biến đổi vào URL Cloudinary:

```javascript
export function getOptimizedImageUrl(originalUrl, targetWidth = 300, targetHeight = 300) {
  if (!originalUrl || typeof originalUrl !== "string") return "https://via.placeholder.com/150";
  const trimmed = originalUrl.trim();
  if (trimmed.includes("cloudinary.com") && trimmed.includes("/upload/")) {
    const transformParams = `w_${targetWidth},h_${targetHeight},c_fill,q_auto,f_auto`;
    return trimmed.replace("/upload/", `/upload/${transformParams}/`);
  }
  return trimmed; // nguồn khác Cloudinary: giữ nguyên
}
```
- `w_`, `h_`, `c_fill`: CDN cắt và thu nhỏ ảnh về đúng kích thước đích (ví dụ $220 \times 220\text{ px}$, gấp đôi khung $110\text{ dp}$).
- `f_auto`: tự chọn định dạng tối ưu (thường là WebP).
- `q_auto`: nén chất lượng tự động.

Hàm chỉ biến đổi URL Cloudinary; ảnh nguồn khác được giữ nguyên. Việc resize ở CDN khiến Android không phải giải mã ảnh lớn rồi mới thu nhỏ.

### 3.3. Kết quả
- Bitmap lý thuyết của ảnh $220 \times 220$: $220 \times 220 \times 4 = 193.600\text{ bytes} \approx 0.19\text{ MB}$ (so với 24 MB). Số đo thực tế: [[BITMAP_MOI_ANH_MB]] MB mỗi ảnh.
- Dung lượng file giảm từ [[ANH_TRUOC_KB]] KB xuống [[ANH_SAU_KB]] KB ([[ANH_GIAM_PCT]]%).

---

## KỸ THUẬT 4: GIẢM TẢI UI THREAD (VIRTUALIZATION, MEMOIZATION, CONTEXT SPLITTING)

### 4.1. Mắt xích 1: List Virtualization (windowing)
**Vấn đề:** danh sách hàng trăm món mà dựng hết cùng lúc sẽ quá tải bộ nhớ và treo UI Thread.

**Triển khai:** chuẩn hóa tham số `FlatList` trên các danh sách:
```javascript
initialNumToRender={8}   // số item dựng ban đầu
maxToRenderPerBatch={8}  // số item tối đa mỗi đợt dựng khi cuộn
windowSize={5}           // vùng đệm giữ trong RAM (mặc định 21 màn hình)
removeClippedSubviews={Platform.OS === 'android'}
```
Giá trị điều chỉnh theo kích thước item của từng màn hình. Với `FoodListScreen` đơn vị là **dòng 2 thẻ**, nên dùng `initialNumToRender={6}`, `maxToRenderPerBatch={4}`, `windowSize={7}`, `updateCellsBatchingPeriod={30}`: mỗi đợt dựng khoảng 8 thẻ thay vì 16 để không vượt quá một frame khi lướt nhanh.

### 4.2. Mắt xích 2: Memoization
**Vấn đề:** component cha re-render thì toàn bộ thẻ con cũng re-render dù dữ liệu không đổi. Một cạm bẫy phổ biến: truyền hàm mới (`() => ...`) cho mỗi item sẽ làm `React.memo` vô tác dụng vì Props luôn khác tham chiếu.

**Triển khai:**
- `FoodCard` bọc `React.memo` kèm hàm so sánh tùy biến:
  ```javascript
  function arePropsEqual(prevProps, nextProps) {
    const prevImageUri = typeof prevProps.image === 'object' ? prevProps.image?.uri : prevProps.image;
    const nextImageUri = typeof nextProps.image === 'object' ? nextProps.image?.uri : nextProps.image;
    return (
      prevProps.dishName === nextProps.dishName &&
      prevProps.price === nextProps.price &&
      prevProps.discountPercent === nextProps.discountPercent &&
      prevProps.liked === nextProps.liked &&
      prevImageUri === nextImageUri &&
      prevProps.onPress === nextProps.onPress &&
      prevProps.onLike === nextProps.onLike &&
      prevProps.onAdd === nextProps.onAdd &&
      prevProps.onLayout === nextProps.onLayout
    );
  }
  export default memo(FoodCard, arePropsEqual);
  ```
- Item của mọi danh sách được tách thành component `React.memo` với callback ổn định (`useCallback`): `FoodListItem`, `SearchFoodItem`, `FavouriteRow`, `OrderCard`, `EventCard`, `EventProductCard`, `CartItemRow`. Dữ liệu hiển thị (ngày, chuỗi tên món, đếm ngược) tính một lần bằng `useMemo`.
- `FoodCard` dùng `@expo/vector-icons` trực tiếp thay cho `Icon` của `react-native-elements` để bớt View bọc.

### 4.3. Mắt xích 3: Context Splitting
**Vấn đề:** `cartItems` (đổi liên tục) và các hàm `addToCart`... (tĩnh) cùng nằm trong một Context; thêm một món làm mọi component gọi `useCart()` re-render.

**Triển khai** trong [`CartContext.js`](frontend/context/CartContext.js): tách thành `CartStateContext` (`cartItems`, `itemCount`) và `CartDispatchContext` (các action, tham chiếu ổn định nhờ `useCallback`/`useMemo`), kèm hook `useCartState()` và `useCartDispatch()`. Màn hình chỉ cần action (ví dụ `FoodListScreen`) không còn re-render khi giỏ đổi. `useCart()` được giữ lại để tương thích ngược.

### 4.4. Mắt xích 4: Tối ưu từng danh sách
- **`SearchScreen`:** debounce 300 ms cho ô tìm kiếm, và `AbortController` hủy yêu cầu cũ để kết quả cũ không ghi đè kết quả mới (trước đây gọi API cho từng phím gõ và gọi hai lần khi mở màn hình).
- **`FavouriteContext`:** `isFavourite` tra cứu bằng `Set` (O(1)) thay vì `.some()` (O(n)) cho từng thẻ.
- **`MyFavouriteScreen`:** tạo `Intl.NumberFormat` một lần thay vì mỗi hàng.
- **`OrderHistoryScreen`:** sắp xếp theo chuỗi ISO-8601 thay vì tạo `Date` trong mỗi lần so sánh.
- **`EventDetailScreen`:** chuyển lưới món từ `ScrollView` + `.map` (dựng hết cùng lúc) sang `FlatList` hai cột có windowing.
- **`ProductDetailScreen`:** danh sách đánh giá chỉ dựng 5 mục đầu, bấm "Xem thêm" để hiện tiếp.

### 4.5. Kết quả
Giảm số lần render dư thừa khi giỏ hàng, tìm kiếm hoặc yêu thích thay đổi. Mức giảm thời gian JS Thread đo bằng React DevTools Profiler.

---

## KỸ THUẬT 5: CACHING VÀ PREFETCHING

### 5.1. Bản chất vấn đề
Người dùng hay quay lại các màn hình đã duyệt. Nếu không có cache, mỗi lần quay lại ứng dụng phải tải lại ảnh qua mạng.

### 5.2. Giải pháp
1. **Cache bằng `expo-image`** (`cachePolicy="memory-disk"`, `contentFit="cover"`, `transition={150}`): `<Image>` gốc của React Native chỉ áp dụng `cache: 'force-cache'` trên **iOS**, nên ảnh remote được chuyển sang `expo-image` để cache RAM và đĩa hoạt động cả trên Android. Áp dụng ở `FoodCard`, `PromoSwiper`, `EventListScreen`, `EventDetailScreen`, `MyFavouriteScreen`, `MyOrderScreen`, `ProductDetailScreen` (khách hàng) và `FoodListScreen`, `OrderListScreen`, `EventListScreen`, `EventDetailScreen`, `ShipperHistoryScreen` (admin). `expo-image` là native module nên cần build lại ứng dụng.
2. **Prefetch banner** trong [`PromoSwiper.js`](frontend/components/PromoSwiper.js):
   ```javascript
   const optimizedUri = getOptimizedImageUrl(rawUrl, 800, 416);
   Image.prefetch(optimizedUri, "memory-disk"); // Image của expo-image
   imageSource = { uri: optimizedUri };
   ```
3. **Phân trang:** chưa áp dụng vì API trả toàn bộ danh sách; đưa vào hướng phát triển.

### 5.3. Kết quả
Ảnh đã duyệt hiển thị lại nhanh hơn do kích thước nhỏ và có bộ đệm (mức cải thiện đo thực tế: [[THOI_GIAN_HIEN_ANH_MS]] ms).

---

## LƯU Ý KHI ĐÁNH GIÁ HIỆU NĂNG: BẢN DEVELOPMENT VÀ BẢN RELEASE
Bản **development** chạy JavaScript ở chế độ dev (`__DEV__`): React kiểm tra và cảnh báo thêm ở mỗi lần render, mã không được tối ưu, `FlatList` bật thêm bộ theo dõi fill rate, và mã được nạp qua Metro. Vì vậy bản dev **chậm hơn rõ rệt** và danh sách hàng trăm món có thể giật dù bản release vẫn mượt. Mọi số liệu FPS, RAM, Janky Frames đưa vào báo cáo phải đo trên bản **release** (`npx expo run:android --variant release`). Riêng JS FPS chỉ đo được bằng Performance Monitor trên bản development.

---

## BẢNG TÓM TẮT ĐỐI CHIẾU: VẤN ĐỀ -> GIẢI PHÁP -> FILE ÁP DỤNG -> HIỆU QUẢ

| Kỹ thuật | Điểm nghẽn trước tối ưu | Giải pháp áp dụng | File triển khai | Kết quả |
| :--- | :--- | :--- | :--- | :--- |
| **1. Layout** | Nhiều lớp View; `FlatList` đo item khi cuộn | Gộp View bọc ảnh; `getItemLayout` đúng theo chỉ số dòng, chiều cao dòng đo từ `onLayout` | `FoodCard.js`, `FoodListScreen.js` | Không còn khoảng trắng và giật khi lướt nhanh ([[FPS_FLING_CAI_THIEN]]) |
| **2. Overdraw** | 5 lớp nền toàn màn hình chồng nhau, cộng bóng đổ (màn hình đỏ) | Theme nền trong suốt; bỏ nền thừa; bỏ shadow/elevation | `App.js`, `styles.xml`, `FoodCard.js`, `HomeHeader.js`, `BottomNavigation.js` | Giảm số lớp vẽ đè ([[OVERDRAW_TRUOC]] → [[OVERDRAW_SAU]]) |
| **3. Hình ảnh** | Nạp ảnh gốc ~24 MB Bitmap, gây nguy cơ OOM | Resize qua Cloudinary về 220px, `f_auto`, `q_auto` | `imageOptimizer.js`, `FoodCard.js`, `MyFavouriteScreen.js` | Bitmap lý thuyết 24 MB → 0.19 MB; data giảm [[ANH_GIAM_PCT]]% |
| **4. Giảm tải UI Thread** | Cascading re-render; mount quá nhiều View; gọi API mỗi phím gõ | Windowing; `React.memo` cho item; Context Splitting; debounce tìm kiếm; `Set` cho yêu thích | `CartContext.js`, `FoodCard.js`, mọi màn hình danh sách | Giảm re-render thừa (số liệu cần đo thực tế) |
| **5. Cache và Prefetch** | Tải lại ảnh khi quay lại màn hình | `expo-image` (`memory-disk`), `Image.prefetch` | `PromoSwiper.js`, `FoodCard.js` | Ảnh đã duyệt hiển thị lại nhanh hơn ([[THOI_GIAN_HIEN_ANH_MS]] ms) |

---
*Tài liệu kỹ thuật nội bộ giải thích chi tiết cơ chế tối ưu - Dự án DeliveryFood.*
