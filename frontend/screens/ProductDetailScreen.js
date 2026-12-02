import React, { useState, useEffect, useCallback } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  View, Text, StyleSheet, Image, TouchableOpacity, ScrollView,
  Dimensions, StatusBar, TextInput, ActivityIndicator, Alert,
  KeyboardAvoidingView, Keyboard, Platform,
} from "react-native";
import { Icon, Rating } from "react-native-elements";
import { useTranslation } from "react-i18next";
import { colors } from "../global/styles";
import { API_BASE_URL } from "../api/config";
import { useCartDispatch } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { color } from "react-native-elements/dist/helpers";
import { Image as ExpoImage } from "expo-image";
import { getOptimizedImageUrl } from "../utils/imageOptimizer";

const SCREEN_WIDTH = Dimensions.get("window").width;

const REVIEWS_PAGE_SIZE = 5;

// Một đánh giá: React.memo để "Xem thêm"/nhập bình luận không render lại các đánh giá đã hiển thị
const ReviewItem = React.memo(({ item }) => {
  const { t } = useTranslation();
  // Do dùng .populate('user_id'), item.user_id là object chứa { name, image_url }
  const userObj = item.user_id || {};
  const displayName = userObj.name || t("product.anonymous_user", "Người dùng ẩn danh");

  let avatarSource = null;
  if (userObj.image_url) {
    const cleanPath = userObj.image_url.replace(/\\/g, '/');
    const uri = cleanPath.startsWith('http')
      ? cleanPath
      : `${API_BASE_URL.replace(/\/$/, '')}/${cleanPath.replace(/^\//, '')}`;
    avatarSource = { uri };
  }

  return (
    <View style={styles.reviewItem}>
      <View style={styles.reviewHeader}>
        <View style={styles.reviewUser}>
          {avatarSource ? (
            <Image source={avatarSource} style={styles.avatarImage} resizeMode="cover" />
          ) : (
            <Icon name="account-circle" type="material-community" color={colors.grey3} size={30} />
          )}
          <Text style={styles.reviewUserName}>{displayName}</Text>
        </View>
        <Rating imageSize={12} readonly startingValue={item.rating} />
      </View>
      <Text style={styles.reviewComment}>{item.comment}</Text>
      <Text style={styles.reviewDate}>{new Date(item.updatedAt).toLocaleDateString()}</Text>
    </View>
  );
});

export default function ProductDetailScreen({ navigation, route }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // Ẩn footer cố định khi bàn phím hiện (tránh footer chồng lên ô nhập đánh giá)
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  useEffect(() => {
    const showEvt = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvt, () => setKeyboardVisible(true));
    const hide = Keyboard.addListener(hideEvt, () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const { product } = route.params;
  const { userInfo, userToken, rfToken } = useAuth();
  const { addToCart } = useCartDispatch();

  const [quantity, setQuantity] = useState(1);
  const [reviews, setReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(true);
  // Chỉ dựng một phần đánh giá, bấm "Xem thêm" để hiện tiếp (tránh dựng hàng trăm View trong ScrollView)
  const [visibleReviews, setVisibleReviews] = useState(REVIEWS_PAGE_SIZE);
  const showMoreReviews = useCallback(() => setVisibleReviews((n) => n + 10), []);

  // Tính toán giá chuẩn xác, tránh bị trừ giảm giá 2 lần
  const basePrice = product.original_price || product.price || 0;
  const rawDiscount = Number(product.discount_percent || product.event_discount_percent) || 0;
  const discountRate = rawDiscount > 1 ? rawDiscount / 100 : rawDiscount;
  const displayDiscountPercent = Math.round(discountRate * 100);
  const finalPrice = displayDiscountPercent > 0 ? Math.round(basePrice * (1 - discountRate)) : basePrice;

  const [userRating, setUserRating] = useState(5);
  const [userComment, setUserComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  // --- 1. LOAD REVIEW (Code đơn giản vì BE đã lo hết) ---
  useEffect(() => {
    fetchReviews();
  }, []);

  const fetchReviews = async () => {
    try {
      setLoadingReviews(true);
      const response = await fetch(`${API_BASE_URL}/review/${product._id || product.id}`);
      const data = await response.json();
      if (Array.isArray(data)) {
        setReviews(data);
      }
    } catch (error) {
      console.error("Lỗi lấy review:", error);
    } finally {
      setLoadingReviews(false);
    }
  };

  // --- 2. GỬI REVIEW ---
  const handleSubmitReview = async () => {
    if (!userToken) { Alert.alert(t("common.required", "Yêu cầu"), t("common.please_login", "Vui lòng đăng nhập.")); return; }
    if (!userComment.trim()) { Alert.alert(t("common.error", "Lỗi"), t("product.enter_comment_error", "Vui lòng nhập bình luận.")); return; }

    try {
      setSubmittingReview(true);
      const response = await fetch(`${API_BASE_URL}/review/${product._id || product.id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userToken || rfToken}`
        },
        body: JSON.stringify({ rating: userRating, comment: userComment })
      });

      const responseText = await response.text();
      let data = {};
      try { data = JSON.parse(responseText); } catch(e){}

      if (response.ok) {
        Alert.alert(t("common.success", "Thành công"), t("product.review_submitted", "Đánh giá đã được gửi!"));
        setUserComment("");
        fetchReviews(); // Load lại để thấy review mới
      } else {
        if (response.status === 403 && data.message?.includes("chưa mua")) {
             Alert.alert(t("common.notice", "Thông báo"), t("product.must_purchase_to_review", "Bạn cần mua món này trước khi đánh giá."));
        } else {
             Alert.alert(t("common.error", "Lỗi"), data.message || t("common.something_wrong", "Có lỗi xảy ra."));
        }
      }
    } catch (error) {
      console.error(error);
      Alert.alert(t("common.network_error", "Lỗi mạng"), t("common.check_internet", "Kiểm tra kết nối internet."));
    } finally {
      setSubmittingReview(false);
    }
  };

  // --- HELPERS ---
  const handleAddToCart = () => {
    addToCart(product, quantity);
  };
  // Xử lý ảnh sản phẩm
  const getProductImage = () => {
      if(!product.image_url) return "https://via.placeholder.com/300";
      return product.image_url.startsWith("http") 
        ? product.image_url 
        : `${API_BASE_URL}/${product.image_url}`;
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior="padding">
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 100 + insets.bottom }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        
        {/* HEADER ẢNH */}
        <View style={styles.imageContainer}>
          <ExpoImage source={{ uri: getOptimizedImageUrl(getProductImage(), 600, 600) }} style={styles.image} contentFit="cover" cachePolicy="memory-disk" transition={150} />
          <View style={[styles.headerButtons, { top: insets.top + 8 }]}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconCircle}>
              <Icon name="arrow-left" type="material-community" color={colors.grey1} size={24} />
            </TouchableOpacity>
            {/* <TouchableOpacity onPress={() => navigation.navigate("MyOrder")} style={styles.iconCircle}>
              <Icon name="cart-outline" type="material-community" color={colors.grey1} size={24} />
            </TouchableOpacity> */}
          </View>
        </View>

        {/* BODY */}
        <View style={styles.contentBox}>
          <Text style={styles.title}>{product.name}</Text>
          <View style={styles.priceRow}>
            {displayDiscountPercent > 0 ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", flex: 1 }}>
                <Text style={styles.price}>
                  {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(finalPrice)}
                </Text>
                <Text style={styles.originalPriceText}>
                  {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(basePrice)}
                </Text>
                <View style={styles.discountBadgeDetail}>
                  <Text style={styles.discountBadgeDetailText}>
                    -{displayDiscountPercent}%
                  </Text>
                </View>
              </View>
            ) : (
              <Text style={styles.price}>
                {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(basePrice)}
              </Text>
            )}
            <View style={styles.ratingBox}>
              <Icon name="star" type="material" color="#FFD700" size={18} />
              <Text style={styles.ratingText}>
                {reviews.length > 0 ? (reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(1) : "N/A"}
              </Text>
            </View>
          </View>
          <Text style={styles.sectionTitle}>{t("product.description", "Mô tả")}</Text>
          <Text style={styles.description}>{product.description || t("product.no_description", "Chưa có mô tả.")}</Text>

          {/* REVIEW SECTION */}
          <View style={styles.reviewSection}>
            <Text style={styles.sectionTitle}>{t("product.reviews", { count: reviews.length, defaultValue: `Đánh giá (${reviews.length})` })}</Text>

            {/* FORM VIẾT REVIEW */}
            <View style={styles.writeReviewBox}>
                <Text style={styles.subTitle}>{t("product.write_review", "Viết đánh giá của bạn:")}</Text>
                <Rating type='custom' showRating={false} tintColor="#f9fafb" ratingBackgroundColor='#8c8888ff' onFinishRating={setUserRating} style={{ paddingVertical:10, alignItems:"flex-start"}} imageSize={25} startingValue={5} />
                <TextInput style={styles.inputReview} placeholder={t("product.comment_placeholder", "Nhập bình luận...")} multiline value={userComment} onChangeText={setUserComment} />
                <TouchableOpacity style={styles.submitReviewBtn} onPress={handleSubmitReview} disabled={submittingReview}>
                    {submittingReview ? <ActivityIndicator color="#fff"/> : <Text style={styles.submitReviewText}>{t("product.send_review", "Gửi đánh giá")}</Text>}
                </TouchableOpacity>
            </View>

            {/* LIST REVIEW */}
            {loadingReviews ? (
              <ActivityIndicator color={colors.buttons} style={{ marginTop: 20 }} />
            ) : reviews.length === 0 ? (
              <Text style={styles.emptyReviewText}>{t("product.no_reviews", "Chưa có đánh giá nào.")}</Text>
            ) : (
              <>
                {reviews.slice(0, visibleReviews).map((item, index) => (
                  <ReviewItem key={item._id || index} item={item} />
                ))}
                {reviews.length > visibleReviews && (
                  <TouchableOpacity style={styles.showMoreBtn} onPress={showMoreReviews} activeOpacity={0.7}>
                    <Text style={styles.showMoreText}>
                      {t("product.show_more_reviews", { count: reviews.length - visibleReviews, defaultValue: `Xem thêm đánh giá (${reviews.length - visibleReviews})` })}
                    </Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        </View>
      </ScrollView>

      {/* FOOTER */}
      {!keyboardVisible && (
      <View style={[styles.footer, { paddingBottom: 20 + insets.bottom }]}>
        <View style={styles.quantityContainer}>
          <TouchableOpacity onPress={() => quantity > 1 && setQuantity(q => q - 1)} style={styles.qtyBtn}>
            <Icon name="minus" type="material-community" size={20} />
          </TouchableOpacity>
          <Text style={styles.qtyText}>{quantity}</Text>
          <TouchableOpacity onPress={() => setQuantity(q => q + 1)} style={styles.qtyBtn}>
            <Icon name="plus" type="material-community" size={20} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={styles.addToCartBtn} onPress={handleAddToCart}>
          <Text style={styles.addToCartText}>{t("product.add_to_cart", "Thêm vào giỏ")}</Text>
        </TouchableOpacity>
      </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  imageContainer: { height: 300, position: "relative" },
  image: { width: "100%", height: "100%" },
  headerButtons: { position: "absolute", left: 20, right: 20, flexDirection: "row", justifyContent: "space-between", zIndex: 10 },
  iconCircle: { width: 40, height: 40, backgroundColor: "#fff", borderRadius: 20, alignItems: "center", justifyContent: "center", elevation: 5 },
  contentBox: { flex: 1, backgroundColor: "#fff", borderTopLeftRadius: 30, borderTopRightRadius: 30, marginTop: -30, padding: 25, minHeight: 600 },
  title: { fontSize: 24, fontWeight: "bold", color: "#333", marginBottom: 10 },
  priceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  price: { fontSize: 22, fontWeight: "bold", color: colors.buttons },
  originalPriceText: { fontSize: 15, color: "#94a3b8", textDecorationLine: "line-through" },
  discountBadgeDetail: { backgroundColor: "#ff4757", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  discountBadgeDetailText: { color: "#ffffff", fontSize: 12, fontWeight: "800" },
  ratingBox: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFF9E5", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  ratingText: { marginLeft: 5, fontWeight: "bold", color: "#FFD700" },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: "#333", marginBottom: 10, marginTop: 20 },
  description: { fontSize: 14, color: colors.grey2, lineHeight: 22, textAlign: "justify" },
  
  reviewSection: { marginTop: 20, borderTopWidth: 1, borderTopColor: "#f0f0f0", paddingTop: 10 },
  writeReviewBox: { backgroundColor: "#f9fafb", padding: 15, borderRadius: 10, marginBottom: 15 },
  subTitle: { fontSize: 14, fontWeight: "600", color: "#333" },
  inputReview: { backgroundColor: "#fff", borderRadius: 8, padding: 10, height: 60, textAlignVertical: "top", borderWidth: 1, borderColor: "#e5e7eb", marginBottom: 10 },
  submitReviewBtn: { backgroundColor: colors.buttons, padding: 10, borderRadius: 8, alignItems: "center" },
  submitReviewText: { color: "#fff", fontWeight: "bold" },
  
  reviewItem: { backgroundColor: "#fff", padding: 15, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: "#f0f0f0" },
  reviewHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 5 },
  reviewUser: { flexDirection: "row", alignItems: "center" },
  reviewUserName: { marginLeft: 8, fontWeight: "600", color: "#333", fontSize: 14 },
  reviewComment: { fontSize: 14, color: "#555", marginBottom: 5 },
  reviewDate: { fontSize: 12, color: "#999", textAlign: "right" },
  showMoreBtn: { alignItems: "center", paddingVertical: 12 },
  showMoreText: { fontSize: 14, fontWeight: "600", color: colors.buttons },
  emptyReviewText: { textAlign: "center", color: "#999", marginTop: 10, fontStyle: "italic" },
  avatarImage: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: '#eee' },

  footer: { flexDirection: "row", alignItems: "center", padding: 20, borderTopWidth: 1, borderTopColor: "#f0f0f0", backgroundColor: "#fff", position: "absolute", bottom: 0, left: 0, right: 0 },
  quantityContainer: { flexDirection: "row", alignItems: "center", backgroundColor: "#f3f4f6", borderRadius: 25, paddingHorizontal: 10, height: 50, marginRight: 20 },
  qtyBtn: { width: 30, alignItems: "center" },
  qtyText: { fontSize: 18, fontWeight: "bold", marginHorizontal: 10 },
  addToCartBtn: { flex: 1, backgroundColor: colors.buttons, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", elevation: 3 },
  addToCartText: { color: "#fff", fontSize: 18, fontWeight: "bold" },
});