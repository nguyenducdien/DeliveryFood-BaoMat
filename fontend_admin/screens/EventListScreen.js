import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Switch,
  TextInput,
  StyleSheet,
  Platform,
  ScrollView,
} from "react-native";
import { Image } from "expo-image";
import { getOptimizedImageUrl } from "../utils/imageOptimizer";
import { useNavigation, useIsFocused } from "@react-navigation/native";
import { useAuth } from "../context/AuthContext";
import { API_BASE_URL } from "../config/api";
import {
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  SparklesIcon,
  CalendarDaysIcon,
  TagIcon,
  MagnifyingGlassIcon,
  EyeIcon,
} from "react-native-heroicons/outline";
import { useTranslation } from "react-i18next";

export default function EventListScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const { rfToken } = useAuth();
  const isFocused = useIsFocused();

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState("all"); // 'all' | 'ongoing' | 'upcoming' | 'ended'
  const [searchQuery, setSearchQuery] = useState("");

  const fetchEvents = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/events/all`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rfToken}`,
        },
      });

      if (!response.ok) {
        throw new Error(t("events.list_load_error", "Không thể tải danh sách sự kiện"));
      }

      const result = await response.json();
      setEvents(result.data || []);
    } catch (error) {
      console.error("Lỗi fetchEvents:", error);
      Alert.alert(t("common.error", "Lỗi"), error.message || t("common.server_error", "Không thể lấy danh sách sự kiện từ server."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [rfToken, t]);

  useEffect(() => {
    if (isFocused) {
      fetchEvents();
    }
  }, [isFocused, fetchEvents]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchEvents();
  };

  // Toggle is_active trực tiếp
  const handleToggleActive = async (event) => {
    const updatedStatus = !event.is_active;
    try {
      const response = await fetch(`${API_BASE_URL}/events/${event._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rfToken}`,
        },
        body: JSON.stringify({ is_active: updatedStatus }),
      });

      if (!response.ok) {
        throw new Error(t("events.update_status_failed", "Lỗi khi cập nhật trạng thái sự kiện"));
      }

      setEvents((prev) =>
        prev.map((e) => (e._id === event._id ? { ...e, is_active: updatedStatus } : e))
      );
    } catch (error) {
      Alert.alert(t("common.error", "Lỗi"), error.message);
    }
  };

  // Xóa sự kiện
  const handleDeleteEvent = (event) => {
    Alert.alert(
      t("events.delete_event_confirm_title", "Xác nhận xóa"),
      t("events.delete_event_confirm_desc", { title: event.title, defaultValue: `Bạn có chắc chắn muốn xóa sự kiện "${event.title}" không? Khuyến mãi sẽ bị hủy và khôi phục giá gốc cho các món ăn.` }),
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

              if (!response.ok) {
                throw new Error(t("events.delete_event_failed", "Lỗi khi xóa sự kiện"));
              }

              Alert.alert(t("common.success", "Thành công"), t("events.delete_success", "Đã xóa sự kiện thành công!"));
              setEvents((prev) => prev.filter((e) => e._id !== event._id));
            } catch (error) {
              Alert.alert(t("common.error", "Lỗi"), error.message);
            }
          },
        },
      ]
    );
  };

  // Format ngày giờ
  const formatDate = (dateString) => {
    if (!dateString) return "";
    const d = new Date(dateString);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    return `${hours}:${minutes} ${day}/${month}/${year}`;
  };

  // Lọc danh sách theo tab & search
  const filteredEvents = useMemo(() => {
    return events.filter((item) => {
      const matchSearch =
        item.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description?.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchSearch) return false;
      if (activeTab === "all") return true;
      return (item.status || "upcoming").toLowerCase() === activeTab.toLowerCase();
    });
  }, [events, activeTab, searchQuery]);

  const getStatusBadge = (status, isActive) => {
    if (!isActive) {
      return {
        text: t("events.status_paused", "Tạm dừng"),
        bg: "#FEE2E2",
        color: "#DC2626",
      };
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

  const renderItem = ({ item }) => {
    const badge = getStatusBadge(item.status, item.is_active);
    const productCount = item.products?.length || 0;

    return (
      <View style={styles.card}>
        {/* Banner image */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => navigation.navigate("EventDetail", { eventId: item._id })}
        >
          {item.banner_image_url ? (
            <Image
              source={{ uri: getOptimizedImageUrl(item.banner_image_url, 800, 300) }}
              style={styles.bannerImage}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={150}
            />
          ) : (
            <View style={styles.bannerPlaceholder}>
              <SparklesIcon size={40} color="#9CA3AF" />
              <Text style={{ color: "#9CA3AF", marginTop: 4, fontSize: 12 }}>
                {t("events.no_banner", "Không có ảnh banner")}
              </Text>
            </View>
          )}

          {/* Status Badge Tag trên ảnh */}
          <View style={[styles.badgeContainer, { backgroundColor: badge.bg }]}>
            <View
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: badge.color,
                marginRight: 5,
              }}
            />
            <Text style={[styles.badgeText, { color: badge.color }]}>{badge.text}</Text>
          </View>
        </TouchableOpacity>

        {/* Content */}
        <View style={styles.cardBody}>
          <View style={styles.titleRow}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.title}
            </Text>
            {/* Toggle switch */}
            <View style={styles.switchWrapper}>
              <Text style={styles.switchLabel}>{item.is_active ? t("common.on", "Bật") : t("common.off", "Tắt")}</Text>
              <Switch
                value={item.is_active}
                onValueChange={() => handleToggleActive(item)}
                trackColor={{ false: "#D1D5DB", true: "#A7F3D0" }}
                thumbColor={item.is_active ? "#00b0b9" : "#9CA3AF"}
                style={{ transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }] }}
              />
            </View>
          </View>

          {item.description ? (
            <Text style={styles.cardDesc} numberOfLines={2}>
              {item.description}
            </Text>
          ) : null}

          {/* Date Range */}
          <View style={styles.infoRow}>
            <CalendarDaysIcon size={16} color="#6B7280" />
            <Text style={styles.infoText}>
              {formatDate(item.start_date)} - {formatDate(item.end_date)}
            </Text>
          </View>

          {/* Products Applied */}
          <View style={styles.infoRow}>
            <TagIcon size={16} color="#00b0b9" />
            <Text style={[styles.infoText, { color: "#00b0b9", fontWeight: "600" }]}>
              {t("events.participating_dishes_count", { count: productCount, defaultValue: `${productCount} món ăn tham gia giảm giá` })}
            </Text>
          </View>

          {/* Action Bar */}
          <View style={styles.actionBar}>
            <TouchableOpacity
              style={styles.detailBtn}
              onPress={() => navigation.navigate("EventDetail", { eventId: item._id })}
            >
              <EyeIcon size={16} color="#4B5563" />
              <Text style={styles.detailBtnText}>{t("common.details", "Chi tiết")}</Text>
            </TouchableOpacity>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity
                style={styles.actionBtnEdit}
                onPress={() => navigation.navigate("AddEditEvent", { event: item })}
              >
                <PencilSquareIcon size={16} color="#00b0b9" />
                <Text style={styles.actionBtnEditText}>{t("common.edit", "Chỉnh sửa")}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionBtnDelete}
                onPress={() => handleDeleteEvent(item)}
              >
                <TrashIcon size={16} color="#EF4444" />
                <Text style={styles.actionBtnDeleteText}>{t("common.delete", "Xóa")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchSection}>
        <View style={styles.searchBox}>
          <MagnifyingGlassIcon size={20} color="#9CA3AF" />
          <TextInput
            placeholder={t("events.search_placeholder", "Tìm kiếm sự kiện...")}
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={styles.searchInput}
          />
        </View>
      </View>

      {/* Status Filter Tabs */}
      <View style={styles.tabsContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsScrollContent}
        >
          {[
            { key: "all", label: t("events.tab_all", "Tất cả") },
            { key: "ongoing", label: t("events.tab_ongoing", "Đang diễn ra") },
            { key: "upcoming", label: t("events.tab_upcoming", "Sắp tới") },
            { key: "ended", label: t("events.tab_ended", "Đã kết thúc") },
          ].map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tabButton, isActive && styles.tabButtonActive]}
                onPress={() => setActiveTab(tab.key)}
                activeOpacity={0.7}
              >
                <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Main List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#00b0b9" />
          <Text style={{ marginTop: 12, color: "#6B7280" }}>{t("events.loading_events", "Đang tải sự kiện...")}</Text>
        </View>
      ) : (
        <FlatList
          data={filteredEvents}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          initialNumToRender={4}
          maxToRenderPerBatch={4}
          windowSize={5}
          removeClippedSubviews={Platform.OS === "android"}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <SparklesIcon size={56} color="#CBD5E1" />
              <Text style={styles.emptyTitle}>{t("events.empty_list", "Chưa có sự kiện nào")}</Text>
              <Text style={styles.emptySubtitle}>
                {t("events.empty_desc", "Bấm vào nút bên dưới để tạo sự kiện khuyến mãi đầu tiên!")}
              </Text>
            </View>
          }
        />
      )}

      {/* Floating Action Button: Thêm sự kiện */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.85}
        onPress={() => navigation.navigate("AddEditEvent")}
      >
        <PlusIcon size={22} color="#FFFFFF" strokeWidth={2.5} />
        <Text style={styles.fabText}>{t("events.create_btn", "Tạo sự kiện")}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  searchSection: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: "#FFFFFF",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: "#111827",
  },
  tabsContainer: {
    backgroundColor: "#FFFFFF",
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  tabsScrollContent: {
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  tabButton: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginRight: 2,
  },
  tabButtonActive: {
    backgroundColor: "#00b0b9",
    borderColor: "#00b0b9",
    ...Platform.select({
      ios: {
        shadowColor: "#00b0b9",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  tabText: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500",
  },
  tabTextActive: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  listContent: {
    padding: 16,
    paddingBottom: 90,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginBottom: 16,
    overflow: "hidden",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 6,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  bannerImage: {
    width: "100%",
    height: 150,
  },
  bannerPlaceholder: {
    width: "100%",
    height: 120,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
  },
  badgeContainer: {
    position: "absolute",
    top: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  cardBody: {
    padding: 14,
  },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    flex: 1,
    marginRight: 8,
  },
  switchWrapper: {
    flexDirection: "row",
    alignItems: "center",
  },
  switchLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginRight: 2,
  },
  cardDesc: {
    fontSize: 13,
    color: "#4B5563",
    lineHeight: 18,
    marginBottom: 10,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
    gap: 6,
  },
  infoText: {
    fontSize: 13,
    color: "#4B5563",
  },
  actionBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 12,
    marginTop: 8,
  },
  detailBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
  },
  detailBtnText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#4B5563",
  },
  actionBtnEdit: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: "#E6F7F8",
  },
  actionBtnEditText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#00b0b9",
  },
  actionBtnDelete: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: "#FEE2E2",
  },
  actionBtnDeleteText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#EF4444",
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyContainer: {
    paddingVertical: 60,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#4B5563",
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: "#9CA3AF",
    textAlign: "center",
    marginTop: 4,
    paddingHorizontal: 32,
  },
  fab: {
    position: "absolute",
    bottom: 24,
    right: 20,
    backgroundColor: "#00b0b9",
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 28,
    gap: 6,
    ...Platform.select({
      ios: {
        shadowColor: "#00b0b9",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 6,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  fabText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});
