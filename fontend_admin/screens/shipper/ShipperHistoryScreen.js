import React, { useState, useEffect } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { getOptimizedImageUrl } from "../../utils/imageOptimizer";
import { useAuth } from "../../context/AuthContext";
import { API_BASE_URL } from "../../config/api";
import { CheckCircleIcon, CurrencyDollarIcon, ArchiveBoxIcon, MapPinIcon } from "react-native-heroicons/outline";
import { formatFriendlyAddress } from "../../utils/locationUtils";
import { useTranslation } from "react-i18next";

export default function ShipperHistoryScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { rfToken, userToken } = useAuth();
  const token = rfToken || userToken;

  const [historyOrders, setHistoryOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const formatDateTime = (dateStr) => {
    if (!dateStr) return "";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return "";
      const day = String(d.getDate()).padStart(2, "0");
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const year = d.getFullYear();
      const hours = String(d.getHours()).padStart(2, "0");
      const minutes = String(d.getMinutes()).padStart(2, "0");
      return `${day}/${month}/${year} ${hours}:${minutes}`;
    } catch (e) {
      return "";
    }
  };

  const formatCurrency = (val) => {
    const num = Number(val || 0);
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " " + t("common.currency", "đ");
  };

  const fetchHistory = async () => {
    if (!token) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/shipper/my-orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        const delivered = Array.isArray(data)
          ? data.filter((o) => o.status === "deliveried")
          : [];
        setHistoryOrders(delivered);
      }
    } catch (e) {
      console.error("Lỗi fetch lịch sử shipper:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [token]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchHistory();
  };

  // Tính tổng
  const totalDelivered = historyOrders.length;
  const estimatedEarnings = totalDelivered * 15000; // 15k phí giao mỗi đơn

  const renderItem = ({ item }) => {
    const shortId = String(item._id || "").slice(-6).toUpperCase();

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.orderIdText}>{t("admin.order_number", { id: shortId, defaultValue: `Đơn #${shortId}` })}</Text>
          <View style={styles.badgeSuccess}>
            <CheckCircleIcon size={14} color="#059669" />
            <Text style={styles.badgeSuccessText}>{t("shipper.delivered_badge", "ĐÃ GIAO")}</Text>
          </View>
        </View>

        <Text style={styles.customerText}>
          {t("admin.customer", "Khách hàng")}: {item.user_id?.name || t("admin.customer", "Khách hàng")}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 2 }}>
          <MapPinIcon size={14} color="#6B7280" style={{ marginRight: 4 }} />
          <Text style={styles.addressText} numberOfLines={1}>
            {formatFriendlyAddress(item.shipping_address) || t("shipper.default_address", "Địa chỉ mặc định")}
          </Text>
        </View>

        {item.delivery_proof_image ? (
          <View style={styles.proofBadgeContainer}>
            <Image
              source={{ uri: getOptimizedImageUrl(item.delivery_proof_image, 80, 80) }}
              style={styles.proofThumb}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
            <Text style={styles.proofBadgeText}>{t("admin.shipper_proof_photo", "Ảnh xác nhận giao hàng")}</Text>
          </View>
        ) : null}

        <View style={styles.cardFooter}>
          <Text style={styles.dateText}>
            {formatDateTime(item.updatedAt || item.createdAt)}
          </Text>
          <Text style={styles.amountText}>{formatCurrency(item.total_amount)}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header thống kê */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.headerTitle}>{t("shipper.delivery_history_title", "Lịch Sử Giao Hàng")}</Text>

        <View style={styles.statsRow}>
          {/* Card Đơn hoàn thành */}
          <View style={styles.statBoxBlue}>
            <ArchiveBoxIcon size={22} color="#2563EB" />
            <Text style={styles.statNumberBlue}>{totalDelivered}</Text>
            <Text style={styles.statLabelBlue}>{t("shipper.delivered_count", "Đơn thành công")}</Text>
          </View>

          {/* Card Thu nhập ship */}
          <View style={styles.statBoxGreen}>
            <CurrencyDollarIcon size={22} color="#059669" />
            <Text style={styles.statNumberGreen}>
              {formatCurrency(estimatedEarnings)}
            </Text>
            <Text style={styles.statLabelGreen}>{t("shipper.estimated_earnings", "Tiền ship tạm tính")}</Text>
          </View>
        </View>
      </View>

      {/* Danh sách */}
      {loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#00b0b9" />
        </View>
      ) : (
        <FlatList
          data={historyOrders}
          keyExtractor={(item, index) => item._id || String(index)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          initialNumToRender={6}
          maxToRenderPerBatch={8}
          windowSize={5}
          removeClippedSubviews={Platform.OS === "android"}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={["#00b0b9"]}
              tintColor="#00b0b9"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <CheckCircleIcon size={56} color="#D1D5DB" />
              <Text style={styles.emptyText}>{t("shipper.empty_history", "Chưa có đơn hàng nào đã hoàn thành")}</Text>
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
    backgroundColor: "#F9FAFB",
  },
  header: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#1F2937",
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
  },
  statBoxBlue: {
    flex: 1,
    backgroundColor: "#EFF6FF",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#DBEAFE",
  },
  statNumberBlue: {
    fontSize: 24,
    fontWeight: "900",
    color: "#1D4ED8",
    marginTop: 8,
  },
  statLabelBlue: {
    fontSize: 12,
    color: "#2563EB",
    fontWeight: "600",
  },
  statBoxGreen: {
    flex: 1,
    backgroundColor: "#ECFDF5",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#A7F3D0",
  },
  statNumberGreen: {
    fontSize: 18,
    fontWeight: "900",
    color: "#047857",
    marginTop: 8,
  },
  statLabelGreen: {
    fontSize: 12,
    color: "#059669",
    fontWeight: "600",
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  card: {
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#F3F4F6",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  orderIdText: {
    fontWeight: "800",
    color: "#1F2937",
    fontSize: 14,
    flex: 1,
    marginRight: 8,
  },
  badgeSuccess: {
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 0,
  },
  badgeSuccessText: {
    color: "#047857",
    fontSize: 11,
    fontWeight: "700",
    marginLeft: 4,
  },
  customerText: {
    fontSize: 12,
    color: "#4B5563",
    marginBottom: 4,
  },
  addressText: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 8,
    flex: 1,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  dateText: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  amountText: {
    fontWeight: "800",
    color: "#00B0B9",
    fontSize: 14,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 80,
  },
  emptyText: {
    color: "#6B7280",
    fontWeight: "600",
    marginTop: 12,
    fontSize: 15,
  },
  proofBadgeContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ECFDF5",
    padding: 6,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#D1FAE5",
  },
  proofThumb: {
    width: 38,
    height: 38,
    borderRadius: 6,
    backgroundColor: "#E5E7EB",
    marginRight: 8,
  },
  proofBadgeText: {
    fontSize: 12,
    color: "#059669",
    fontWeight: "700",
  },
});
