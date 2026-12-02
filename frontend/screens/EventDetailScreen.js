import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  Dimensions,
  StatusBar,
  Platform,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Icon } from "react-native-elements";
import { colors } from "../global/styles";
import { API_BASE_URL } from "../api/config";
import { useCartState, useCartDispatch } from "../context/CartContext";
import { useFavourite } from "../context/FavouriteContext";
import { Image } from "expo-image";
import { getOptimizedImageUrl } from "../utils/imageOptimizer";

const { width } = Dimensions.get("window");
const CARD_WIDTH = (width - 48) / 2;

// Chuyển món của sự kiện thành object dùng cho giỏ hàng / yêu thích / điều hướng
const toContextItem = (item) => {
  const product = item.product_id || {};
  const origPrice = product.price || 0;
  const discountPercent = item.event_discount_percent || product.discount_percent || 0;
  return {
    ...product,
    price: origPrice,
    original_price: origPrice,
    discount_percent: discountPercent,
    event_discount_percent: discountPercent,
  };
};

// Thẻ món trong sự kiện: React.memo + callback ổn định
const EventProductCard = React.memo(({ item, isLiked, onPress, onLike, onAdd }) => {
  const { t } = useTranslation();
  const product = item.product_id || {};
  const contextItem = useMemo(() => toContextItem(item), [item]);
  const origPrice = contextItem.price;
  const discountPercent = contextItem.discount_percent;
  const salePrice = Math.round(origPrice * (1 - discountPercent / 100));

  const formatPrice = (price) =>
    price ? `${price.toLocaleString()} ${t("common.currency", "đ")}` : `0 ${t("common.currency", "đ")}`;

  const imageSource = useMemo(() => {
    if (!product.image_url) return { uri: "https://via.placeholder.com/150" };
    const raw = product.image_url.startsWith("http") ? product.image_url : `${API_BASE_URL}/${product.image_url}`;
    return { uri: getOptimizedImageUrl(raw, 320, 290) };
  }, [product.image_url]);

  const handlePress = useCallback(() => onPress(contextItem), [contextItem, onPress]);
  const handleLike = useCallback(() => onLike(contextItem), [contextItem, onLike]);
  const handleAdd = useCallback(() => onAdd(contextItem), [contextItem, onAdd]);

  return (
    <TouchableOpacity style={styles.productCard} activeOpacity={0.9} onPress={handlePress}>
      {/* Thumbnail */}
      <View style={styles.imageWrapper}>
        <Image
          source={imageSource}
          style={styles.foodImage}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={150}
        />

        {/* Discount Badge */}
        {discountPercent > 0 && (
          <View style={styles.discountBadge}>
            <Text style={styles.discountBadgeText}>-{discountPercent}%</Text>
          </View>
        )}

        {/* Heart Button */}
        <TouchableOpacity style={styles.heartBtn} onPress={handleLike}>
          <Icon
            name={isLiked ? "heart" : "heart-outline"}
            type="material-community"
            color={isLiked ? "#ff4757" : "#64748b"}
            size={18}
          />
        </TouchableOpacity>
      </View>

      {/* Product Details */}
      <View style={styles.productInfo}>
        <Text style={styles.foodName} numberOfLines={2}>
          {product.name || t("common.dish_default", "Món ăn")}
        </Text>

        {/* Pricing */}
        <View style={styles.priceRow}>
          <View>
            <Text style={styles.salePriceText}>{formatPrice(salePrice)}</Text>
            {origPrice > salePrice && (
              <Text style={styles.origPriceText}>{formatPrice(origPrice)}</Text>
            )}
          </View>

          {/* Add to Cart Button */}
          <TouchableOpacity style={styles.addCartBtn} activeOpacity={0.8} onPress={handleAdd}>
            <Icon name="plus" type="material-community" color="#fff" size={20} />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
});

export default function EventDetailScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute();
  const { event: passedEvent, eventId } = route.params || {};

  const [event, setEvent] = useState(passedEvent || null);
  const [loading, setLoading] = useState(!passedEvent);

  const { itemCount } = useCartState();
  const { addToCart } = useCartDispatch();
  const { isFavourite, toggleItem } = useFavourite();

  const idToFetch = eventId || passedEvent?._id;

  const fetchEventDetail = useCallback(async () => {
    if (!idToFetch) return;
    try {
      const response = await fetch(`${API_BASE_URL}/events/detail/${idToFetch}`);
      if (!response.ok) throw new Error(t("events.detail_load_error", "Không thể tải thông tin sự kiện"));
      const result = await response.json();
      setEvent(result.data);
    } catch (error) {
      console.error("Lỗi fetchEventDetail:", error);
    } finally {
      setLoading(false);
    }
  }, [idToFetch, t]);

  useEffect(() => {
    fetchEventDetail();
  }, [fetchEventDetail]);

  // Format countdown hoặc ngày kết thúc
  const getRemainingText = (endDateStr) => {
    if (!endDateStr) return "";
    const end = new Date(endDateStr).getTime();
    const now = new Date().getTime();
    const diff = end - now;

    if (diff <= 0) return t("event.ended", "Đã kết thúc");

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    if (days > 0) return t("event.remaining_days", { days, hours, defaultValue: `Còn ${days} ngày ${hours} giờ` });
    if (hours > 0) return t("event.remaining_hours_minutes", { hours, minutes, defaultValue: `Còn ${hours} giờ ${minutes} phút` });
    return t("event.remaining_minutes", { minutes, defaultValue: `Còn ${minutes} phút` });
  };

  const handleProductPress = useCallback((product) => {
    navigation.navigate("ProductDetail", { product });
  }, [navigation]);
  const handleLike = useCallback((product) => toggleItem(product), [toggleItem]);
  const handleAdd = useCallback((product) => addToCart(product), [addToCart]);

  const renderProduct = useCallback(({ item }) => (
    <EventProductCard
      item={item}
      isLiked={isFavourite(toContextItem(item))}
      onPress={handleProductPress}
      onLike={handleLike}
      onAdd={handleAdd}
    />
  ), [isFavourite, handleProductPress, handleLike, handleAdd]);

  const keyExtractor = useCallback((item, index) => String(item.product_id?._id || index), []);

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.buttons} />
        <Text style={{ marginTop: 12, color: colors.grey3 }}>{t("event.loading", "Đang tải sự kiện ưu đãi...")}</Text>
      </View>
    );
  }

  if (!event) {
    return (
      <View style={styles.centerContainer}>
        <Icon name="alert-circle-outline" type="material-community" size={48} color={colors.grey3} />
        <Text style={{ marginTop: 12, fontSize: 16, color: colors.grey2 }}>
          {t("event.event_not_found", "Không tìm thấy sự kiện")}
        </Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={{ color: "#fff", fontWeight: "600" }}>{t("event.go_back", "Quay lại")}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const remainingText = getRemainingText(event.end_date);
  const productsList = event.products || [];

  // Banner + mô tả + tiêu đề mục (phần đầu của FlatList)
  const listHeader = (
    <>
        {/* Hero Banner */}
        <View style={styles.heroBannerWrapper}>
          <Image
            source={{
              uri: getOptimizedImageUrl(
                event.banner_image_url ||
                  "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1000&q=80",
                800,
                560
              ),
            }}
            style={styles.heroBannerImage}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={150}
          />
          <View style={styles.heroOverlay} />

          <View style={styles.heroInfo}>
            {/* Tag Đang diễn ra & đếm ngược */}
            <View style={styles.tagRow}>
              <View style={styles.activeTag}>
                <View style={styles.pulseDot} />
                <Text style={styles.activeTagText}>{t("event.special_offer", "ƯU ĐÃI ĐẶC BIỆT")}</Text>
              </View>

              {remainingText ? (
                <View style={styles.countdownTag}>
                  <Icon name="clock-outline" type="material-community" color="#ffd54f" size={14} />
                  <Text style={styles.countdownText}>{remainingText}</Text>
                </View>
              ) : null}
            </View>

            <Text style={styles.eventTitle}>{event.title}</Text>
          </View>
        </View>

        {/* Event Description Card */}
        {event.description ? (
          <View style={styles.descCard}>
            <View style={styles.descTitleRow}>
              <Icon name="information-outline" type="material-community" color={colors.buttons} size={20} />
              <Text style={styles.descTitle}>{t("event.event_info", "Thông tin chương trình")}</Text>
            </View>
            <Text style={styles.descText}>{event.description}</Text>
          </View>
        ) : null}

        {/* Section Header: Danh Sách Món Ăn */}
        <View style={styles.sectionHeader}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={styles.sectionTitle}>{t("event.event_foods", "Món ăn khuyến mãi")}</Text>
            <View style={styles.itemsBadge}>
              <Text style={styles.itemsBadgeText}>{t("event.items_count", { count: productsList.length, defaultValue: `${productsList.length} món` })}</Text>
            </View>
          </View>
          <Text style={styles.sectionSubtitle}>{t("event.event_subtitle", "Giá ưu đãi áp dụng trong thời gian diễn ra")}</Text>
        </View>

    </>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Floating Back Button & Cart Icon */}
      <View style={[styles.topBar, { top: insets.top + 8 }]}>
        <TouchableOpacity style={styles.iconCircleBtn} onPress={() => navigation.goBack()}>
          <Icon name="arrow-left" type="material-community" color="#fff" size={22} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.iconCircleBtn}
          onPress={() => navigation.navigate("MyOrder")}
        >
          <Icon name="cart-outline" type="material-community" color="#fff" size={22} />
          {itemCount > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{itemCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <FlatList
        data={productsList}
        renderItem={renderProduct}
        keyExtractor={keyExtractor}
        numColumns={2}
        columnWrapperStyle={styles.gridRow}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <View style={styles.emptyProducts}>
            <Icon name="food-off" type="material-community" size={40} color={colors.grey4} />
            <Text style={{ marginTop: 8, color: colors.grey3 }}>{t("event.no_foods", "Chưa có món ăn nào trong sự kiện này")}</Text>
          </View>
        }
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS === "android"}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA",
  },
  centerContainer: {
    flex: 1,
    backgroundColor: "#F8F9FA",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  topBar: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  iconCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    justifyContent: "center",
    alignItems: "center",
  },
  cartBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: "#ff4757",
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: "center",
    alignItems: "center",
  },
  cartBadgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "bold",
  },
  scrollContent: {
    paddingBottom: 60,
  },
  heroBannerWrapper: {
    width: "100%",
    height: width * 0.7,
    position: "relative",
  },
  heroBannerImage: {
    width: "100%",
    height: "100%",
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  heroInfo: {
    position: "absolute",
    bottom: 20,
    left: 20,
    right: 20,
  },
  tagRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  activeTag: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ff4757",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#fff",
    marginRight: 5,
  },
  activeTagText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  countdownTag: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 4,
  },
  countdownText: {
    color: "#ffd54f",
    fontSize: 11,
    fontWeight: "600",
  },
  eventTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800",
    lineHeight: 28,
  },
  descCard: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 16,
    marginTop: -16,
    borderRadius: 14,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  descTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  descTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.grey1,
  },
  descText: {
    fontSize: 13,
    color: colors.grey2,
    lineHeight: 19,
  },
  sectionHeader: {
    paddingHorizontal: 16,
    marginTop: 24,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.grey1,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: colors.grey3,
    marginTop: 2,
  },
  itemsBadge: {
    backgroundColor: "#E6F7F8",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  itemsBadgeText: {
    color: colors.buttons,
    fontSize: 12,
    fontWeight: "700",
  },
  gridRow: {
    paddingHorizontal: 16,
    gap: 16,
    marginBottom: 16,
  },
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 16,
    gap: 16,
  },
  productCard: {
    width: CARD_WIDTH,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    overflow: "hidden",
    // Không dùng shadow/elevation (giảm GPU Overdraw)
    borderWidth: 1,
    borderColor: "#eceff3",
  },
  imageWrapper: {
    width: "100%",
    height: CARD_WIDTH * 0.9,
    position: "relative",
  },
  foodImage: {
    width: "100%",
    height: "100%",
  },
  discountBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: "#ff4757",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  discountBadgeText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
  heartBtn: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  productInfo: {
    padding: 10,
  },
  foodName: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.grey1,
    height: 36,
  },
  priceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 6,
  },
  salePriceText: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.buttons,
  },
  origPriceText: {
    fontSize: 11,
    color: colors.grey3,
    textDecorationLine: "line-through",
    marginTop: 1,
  },
  addCartBtn: {
    backgroundColor: colors.buttons,
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyProducts: {
    paddingVertical: 40,
    alignItems: "center",
  },
  backBtn: {
    marginTop: 14,
    backgroundColor: colors.buttons,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
});
