import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  Dimensions,
  Platform,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Icon } from "react-native-elements";
import { colors } from "../global/styles";
import { API_BASE_URL } from "../api/config";
import { Image } from "expo-image";
import { getOptimizedImageUrl } from "../utils/imageOptimizer";

const { width } = Dimensions.get("window");

// Thẻ sự kiện: React.memo + giá trị hiển thị tính một lần (useMemo)
const EventCard = React.memo(({ item, onPress }) => {
  const { t } = useTranslation();

  const { remaining, maxDiscount, productCount } = useMemo(() => {
    const getRemainingText = (endDateStr) => {
      if (!endDateStr) return "";
      const diff = new Date(endDateStr).getTime() - Date.now();
      if (diff <= 0) return t("event.ended", "Đã kết thúc");
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      if (days > 0) return t("event.remaining_days", { days, hours, defaultValue: `Còn ${days} ngày ${hours} giờ` });
      return t("event.remaining_hours", { hours, defaultValue: `Còn ${hours} giờ` });
    };
    const products = item.products || [];
    return {
      remaining: getRemainingText(item.end_date),
      maxDiscount: products.length ? Math.max(...products.map((p) => p.event_discount_percent || 0)) : 0,
      productCount: products.length,
    };
  }, [item, t]);

  const handlePress = useCallback(() => onPress(item), [item, onPress]);

  return (
      <TouchableOpacity
        style={styles.eventCard}
        activeOpacity={0.9}
        onPress={handlePress}
      >
        {/* Banner */}
        <View style={styles.bannerWrapper}>
          <Image
            source={{
              uri: getOptimizedImageUrl(
                item.banner_image_url ||
                  "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1000&q=80",
                800,
                320
              ),
            }}
            style={styles.bannerImage}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={150}
          />
          <View style={styles.bannerOverlay} />

          {/* Tag Hot / Discount */}
          {maxDiscount > 0 && (
            <View style={styles.discountBadge}>
              <Text style={styles.discountBadgeText}>{t("event.discount_up_to", { percent: maxDiscount, defaultValue: `GIẢM ĐẾN ${maxDiscount}%` })}</Text>
            </View>
          )}

          {/* Tag Countdown */}
          {remaining && (
            <View style={styles.countdownBadge}>
              <Icon name="clock-outline" type="material-community" color="#ffd54f" size={13} />
              <Text style={styles.countdownText}>{remaining}</Text>
            </View>
          )}
        </View>

        {/* Content */}
        <View style={styles.cardContent}>
          <Text style={styles.eventTitle} numberOfLines={1}>
            {item.title}
          </Text>

          {item.description ? (
            <Text style={styles.eventDesc} numberOfLines={2}>
              {item.description}
            </Text>
          ) : null}

          {/* Footer Info */}
          <View style={styles.cardFooter}>
            <View style={styles.foodCountBadge}>
              <Icon name="tag-outline" type="material-community" size={14} color={colors.buttons} />
              <Text style={styles.foodCountText}>{t("event.promo_dishes", { count: productCount, defaultValue: `${productCount} món ưu đãi` })}</Text>
            </View>

            <View style={styles.ctaButton}>
              <Text style={styles.ctaText}>{t("event.explore_now", "Khám phá ngay")}</Text>
              <Icon name="chevron-right" type="material-community" size={16} color={colors.buttons} />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
});

export default function EventListScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchActiveEvents = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/events/active`);
      if (!response.ok) throw new Error(t("events.list_load_error", "Không thể tải danh sách sự kiện"));
      const result = await response.json();
      setEvents(result.data || []);
    } catch (error) {
      console.error("Lỗi fetchActiveEvents:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    fetchActiveEvents();
  }, [fetchActiveEvents]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchActiveEvents();
  };

  const handleOpenEvent = useCallback((item) => {
    navigation.navigate("EventDetail", { event: item, eventId: item._id });
  }, [navigation]);

  const renderItem = useCallback(({ item }) => (
    <EventCard item={item} onPress={handleOpenEvent} />
  ), [handleOpenEvent]);

  const keyExtractor = useCallback((item) => item._id, []);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity style={styles.headerBackBtn} onPress={() => navigation.goBack()}>
          <Icon name="arrow-left" type="material-community" size={24} color={colors.grey1} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("event.title", "Sự kiện & Khuyến mãi")}</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.buttons} />
          <Text style={{ marginTop: 12, color: colors.grey3 }}>{t("event.loading", "Đang tải danh sách sự kiện...")}</Text>
        </View>
      ) : (
        <FlatList
          data={events}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          initialNumToRender={4}
          maxToRenderPerBatch={4}
          windowSize={5}
          removeClippedSubviews={Platform.OS === "android"}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Icon name="gift-outline" type="material-community" size={56} color={colors.grey4} />
              <Text style={styles.emptyTitle}>{t("event.empty_title", "Chưa có sự kiện nào đang diễn ra")}</Text>
              <Text style={styles.emptySubtitle}>
                {t("event.empty_subtitle", "Các chương trình ưu đãi hấp dẫn sẽ sớm được cập nhật tại đây!")}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  headerBackBtn: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "flex-start",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.grey1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  eventCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginBottom: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  bannerWrapper: {
    width: "100%",
    height: 160,
    position: "relative",
  },
  bannerImage: {
    width: "100%",
    height: "100%",
  },
  bannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.25)",
  },
  discountBadge: {
    position: "absolute",
    top: 12,
    left: 12,
    backgroundColor: "#ff4757",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  discountBadgeText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  countdownBadge: {
    position: "absolute",
    bottom: 10,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  countdownText: {
    color: "#ffd54f",
    fontSize: 11,
    fontWeight: "600",
  },
  cardContent: {
    padding: 14,
  },
  eventTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.grey1,
    marginBottom: 4,
  },
  eventDesc: {
    fontSize: 13,
    color: colors.grey2,
    lineHeight: 18,
    marginBottom: 10,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 10,
    marginTop: 2,
  },
  foodCountBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  foodCountText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.buttons,
  },
  ctaButton: {
    flexDirection: "row",
    alignItems: "center",
  },
  ctaText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.buttons,
  },
  emptyContainer: {
    paddingVertical: 80,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.grey2,
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: colors.grey3,
    marginTop: 4,
    textAlign: "center",
    paddingHorizontal: 32,
  },
});
