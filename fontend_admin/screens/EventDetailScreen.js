import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  StyleSheet,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { getOptimizedImageUrl } from "../utils/imageOptimizer";
import { useNavigation, useRoute, useIsFocused } from "@react-navigation/native";
import {
  CalendarDaysIcon,
  TagIcon,
  PencilSquareIcon,
  TrashIcon,
  SparklesIcon,
  ClockIcon,
  CheckCircleIcon,
  ArrowLeftIcon,
} from "react-native-heroicons/outline";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import { API_BASE_URL } from "../config/api";

export default function EventDetailScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const route = useRoute();
  const { eventId } = route.params || {};
  const { rfToken } = useAuth();
  const isFocused = useIsFocused();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchEventDetail = useCallback(async () => {
    if (!eventId) return;
    try {
      const response = await fetch(`${API_BASE_URL}/events/detail/${eventId}`);
      if (!response.ok) throw new Error(t("events.fetch_error", "Không tìm thấy thông tin sự kiện"));
      const result = await response.json();
      setEvent(result.data);
    } catch (error) {
      console.error("Lỗi fetchEventDetail:", error);
      Alert.alert(t("common.error", "Lỗi"), error.message);
    } finally {
      setLoading(false);
    }
  }, [eventId, t]);

  useEffect(() => {
    if (isFocused) {
      fetchEventDetail();
    }
  }, [isFocused, fetchEventDetail]);

  const handleDeleteEvent = () => {
    if (!event) return;
    Alert.alert(
      t("events.delete_event_confirm_title", "Xác nhận xóa"),
      t("events.delete_event_confirm_desc", {
        title: event.title,
        defaultValue: `Bạn có chắc chắn muốn xóa sự kiện "${event.title}" không? Khuyến mãi sẽ bị hủy và khôi phục giá gốc cho các món ăn.`,
      }),
      [
        { text: t("common.cancel", "Hủy"), style: "cancel" },
        {
          text: t("common.delete", "Xóa"),
          style: "destructive",
          onPress: async () => {
            try {
              const response = await fetch(`${API_BASE_URL}/events/${event._id}`, {
                method: "DELETE",
                headers: {
                  Authorization: `Bearer ${rfToken}`,
                },
              });

              if (!response.ok) throw new Error(t("events.delete_error", "Lỗi khi xóa sự kiện"));
              Alert.alert(t("common.success", "Thành công"), t("events.delete_success", "Đã xóa sự kiện thành công!"), [
                { text: t("common.ok", "OK"), onPress: () => navigation.goBack() },
              ]);
            } catch (error) {
              Alert.alert(t("common.error", "Lỗi"), error.message);
            }
          },
        },
      ]
    );
  };

  const formatDate = (dateString) => {
    if (!dateString) return "";
    const d = new Date(dateString);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    return `${hours}:${minutes} - ${day}/${month}/${year}`;
  };

  const getStatusBadge = (status, isActive) => {
    if (!isActive) {
      return { text: t("events.status_paused", "Tạm dừng"), bg: "#FEE2E2", color: "#DC2626" };
    }
    switch (status) {
      case "ongoing":
        return { text: t("events.status_ongoing", "Đang diễn ra"), bg: "#DCFCE7", color: "#16A34A" };
      case "upcoming":
        return { text: t("events.status_upcoming", "Sắp diễn ra"), bg: "#DBEAFE", color: "#2563EB" };
      case "ended":
        return { text: t("events.status_ended", "Đã kết thúc"), bg: "#F3F4F6", color: "#6B7280" };
      default:
        return { text: status, bg: "#E5E7EB", color: "#374151" };
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#00b0b9" />
        <Text style={{ marginTop: 12, color: "#6B7280" }}>{t("events.loading_detail", "Đang tải chi tiết sự kiện...")}</Text>
      </View>
    );
  }

  if (!event) {
    return (
      <View style={styles.centerContainer}>
        <Text style={{ color: "#6B7280", fontSize: 16 }}>{t("events.not_found", "Không tìm thấy sự kiện")}</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>{t("common.back", "Quay lại")}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const badge = getStatusBadge(event.status, event.is_active);

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Banner Image */}
        <View style={styles.bannerWrapper}>
          {event.banner_image_url ? (
            <Image
              source={{ uri: getOptimizedImageUrl(event.banner_image_url, 800, 400) }}
              style={styles.bannerImage}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={150}
            />
          ) : (
            <View style={styles.bannerPlaceholder}>
              <SparklesIcon size={56} color="#9CA3AF" />
            </View>
          )}

          {/* Status Badge */}
          <View style={[styles.badge, { backgroundColor: badge.bg }]}>
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: badge.color,
                marginRight: 6,
              }}
            />
            <Text style={[styles.badgeText, { color: badge.color }]}>{badge.text}</Text>
          </View>
        </View>

        {/* Event Header Info */}
        <View style={styles.card}>
          <Text style={styles.title}>{event.title}</Text>
          {event.description ? (
            <Text style={styles.description}>{event.description}</Text>
          ) : null}

          {/* Time info */}
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <CalendarDaysIcon size={18} color="#00b0b9" />
            <View style={{ marginLeft: 8 }}>
              <Text style={styles.infoLabel}>{t("events.start_time_label", "Thời gian bắt đầu")}</Text>
              <Text style={styles.infoValue}>{formatDate(event.start_date)}</Text>
            </View>
          </View>

          <View style={[styles.infoRow, { marginTop: 12 }]}>
            <ClockIcon size={18} color="#EF4444" />
            <View style={{ marginLeft: 8 }}>
              <Text style={styles.infoLabel}>{t("events.end_time_label", "Thời gian kết thúc")}</Text>
              <Text style={styles.infoValue}>{formatDate(event.end_date)}</Text>
            </View>
          </View>

          <View style={[styles.infoRow, { marginTop: 12 }]}>
            <CheckCircleIcon size={18} color={event.is_active ? "#16A34A" : "#9CA3AF"} />
            <View style={{ marginLeft: 8 }}>
              <Text style={styles.infoLabel}>{t("events.active_status_label", "Trạng thái kích hoạt")}</Text>
              <Text
                style={[
                  styles.infoValue,
                  { color: event.is_active ? "#16A34A" : "#9CA3AF" },
                ]}
              >
                {event.is_active ? t("events.status_active", "Đang bật") : t("events.status_inactive", "Đang tắt")}
              </Text>
            </View>
          </View>
        </View>

        {/* Products List */}
        <View style={styles.card}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>{t("events.participating_foods_title", "Món ăn tham gia khuyến mãi")}</Text>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>
                {t("events.foods_count", {
                  count: event.products?.length || 0,
                  defaultValue: `${event.products?.length || 0} món`,
                })}
              </Text>
            </View>
          </View>

          {event.products && event.products.length > 0 ? (
            <View style={{ marginTop: 12, gap: 12 }}>
              {event.products.map((item, idx) => {
                const product = item.product_id || {};
                const origPrice = product.price || 0;
                const discount = item.event_discount_percent || 0;
                const salePrice = Math.round(origPrice * (1 - discount / 100));

                return (
                  <View key={product._id || idx} style={styles.productRow}>
                    <Image
                      source={{
                        uri: getOptimizedImageUrl(product.image_url || "https://via.placeholder.com/80", 120, 120),
                      }}
                      style={styles.productImage}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                    />

                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.productName} numberOfLines={1}>
                        {product.name || t("events.unknown_product", "Sản phẩm không rõ")}
                      </Text>

                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
                        <Text style={styles.salePrice}>
                          {salePrice.toLocaleString()} {t("common.currency", "đ")}
                        </Text>
                        <Text style={styles.origPrice}>
                          {origPrice.toLocaleString()} {t("common.currency", "đ")}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.discountBadge}>
                      <Text style={styles.discountBadgeText}>-{discount}%</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <Text style={{ color: "#9CA3AF", marginTop: 12, fontStyle: "italic" }}>
              {t("events.no_foods_in_event", "Chưa có món ăn nào trong sự kiện này.")}
            </Text>
          )}
        </View>

        {/* Action Buttons */}
        <View style={styles.actionContainer}>
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => navigation.navigate("AddEditEvent", { event })}
          >
            <PencilSquareIcon size={20} color="#FFFFFF" />
            <Text style={styles.editButtonText}>{t("events.edit_event_btn", "Chỉnh sửa sự kiện")}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.deleteButton} onPress={handleDeleteEvent}>
            <TrashIcon size={20} color="#EF4444" />
            <Text style={styles.deleteButtonText}>{t("events.delete_event_btn", "Xóa sự kiện")}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  bannerWrapper: {
    position: "relative",
    width: "100%",
    height: 200,
    backgroundColor: "#E5E7EB",
  },
  bannerImage: {
    width: "100%",
    height: "100%",
  },
  bannerPlaceholder: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  badge: {
    position: "absolute",
    bottom: 14,
    left: 16,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: "700",
  },
  card: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 16,
    padding: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },
  description: {
    fontSize: 14,
    color: "#4B5563",
    marginTop: 8,
    lineHeight: 20,
  },
  divider: {
    height: 1,
    backgroundColor: "#F3F4F6",
    marginVertical: 14,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  infoLabel: {
    fontSize: 12,
    color: "#6B7280",
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
    marginTop: 2,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  countBadge: {
    backgroundColor: "#E6F7F8",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  countBadgeText: {
    color: "#00b0b9",
    fontWeight: "600",
    fontSize: 12,
  },
  productRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#F3F4F6",
  },
  productImage: {
    width: 60,
    height: 60,
    borderRadius: 10,
  },
  productName: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
  },
  salePrice: {
    fontSize: 14,
    fontWeight: "700",
    color: "#00b0b9",
  },
  origPrice: {
    fontSize: 13,
    color: "#9CA3AF",
    textDecorationLine: "line-through",
  },
  discountBadge: {
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  discountBadgeText: {
    color: "#DC2626",
    fontWeight: "700",
    fontSize: 13,
  },
  actionContainer: {
    marginTop: 20,
    marginHorizontal: 16,
    gap: 12,
  },
  editButton: {
    backgroundColor: "#00b0b9",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    height: 48,
    gap: 8,
  },
  editButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  deleteButton: {
    backgroundColor: "#FEE2E2",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    height: 48,
    gap: 8,
  },
  deleteButtonText: {
    color: "#EF4444",
    fontSize: 15,
    fontWeight: "700",
  },
  backBtn: {
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: "#00b0b9",
    borderRadius: 8,
  },
  backBtnText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
});
