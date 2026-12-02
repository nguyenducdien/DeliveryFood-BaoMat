import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  StyleSheet,
  TextInput,
  Modal,
  ScrollView,
  RefreshControl,
  Linking,
  Platform,
  KeyboardAvoidingView,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { API_BASE_URL } from "../config/api";
import { useIsFocused } from "@react-navigation/native";
import {
  TruckIcon,
  PhoneIcon,
  PlusIcon,
  UserPlusIcon,
  XMarkIcon,
  CheckCircleIcon,
  ClockIcon,
  UserGroupIcon,
  SparklesIcon,
  IdentificationIcon,
} from "react-native-heroicons/outline";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";

export default function ShipperManageScreen() {
  const { t } = useTranslation();
  const { rfToken, userToken } = useAuth();
  const token = rfToken || userToken;
  const isFocused = useIsFocused();

  const [shippers, setShippers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all"); // 'all' | 'free' | 'busy'

  // Modal tạo shipper mới
  const [modalVisible, setModalVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    vehicle: "Honda Wave Alpha",
    vehicle_number: "",
  });

  // Tải danh sách Shipper của quán
  const fetchShippers = useCallback(async () => {
    if (!token) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/admin/shippers`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setShippers(Array.isArray(data) ? data : []);
      } else {
        console.error("Lỗi fetch shippers:", res.status);
      }
    } catch (err) {
      console.error("Lỗi tải danh sách shipper:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    if (isFocused) {
      fetchShippers();
    }
  }, [isFocused, fetchShippers]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchShippers();
  };

  // Tạo tài xế mới
  const handleCreateShipper = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.password.trim()) {
      Alert.alert(t("common.required", "Thiếu thông tin"), t("auth.email_required", "Vui lòng nhập họ tên, email và mật khẩu cho tài xế."));
      return;
    }

    if (form.password.length < 6) {
      Alert.alert(t("common.error", "Mật khẩu yếu"), t("auth.password_min_length", "Mật khẩu tài xế phải có ít nhất 6 ký tự."));
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/admin/shippers`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (res.ok) {
        Alert.alert(
          t("common.success", "Thành công! 🎉"),
          t("admin.create_shipper_success", { name: data.shipper?.name || form.name, defaultValue: `Đã tạo tài khoản tài xế "${data.shipper?.name || form.name}". Tài xế có thể đăng nhập app bằng email này ngay lập tức.` })
        );
        setModalVisible(false);
        setForm({
          name: "",
          email: "",
          password: "",
          phone: "",
          vehicle: "Honda Wave Alpha",
          vehicle_number: "",
        });
        fetchShippers();
      } else {
        Alert.alert(t("common.error", "Lỗi"), data.message || t("admin.create_shipper_failed", "Không thể tạo tài xế"));
      }
    } catch (e) {
      console.error(e);
      Alert.alert(t("common.error", "Lỗi mạng"), t("common.network_error", "Không thể kết nối đến máy chủ."));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Gọi điện thoại cho Shipper
  const handleCallShipper = (phone) => {
    if (!phone) {
      Alert.alert(t("common.alert", "Thông báo"), t("shipper.no_customer_phone", "Tài xế này chưa cập nhật số điện thoại."));
      return;
    }
    Linking.openURL(`tel:${phone}`);
  };

  // Thống kê
  const totalShippers = shippers.length;
  const busyShippers = shippers.filter((s) => s.isBusy || (s.activeOrdersCount || 0) > 0).length;
  const freeShippers = totalShippers - busyShippers;

  // Lọc danh sách
  const filteredShippers = shippers.filter((s) => {
    const matchSearch =
      (s.name && s.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (s.phone && s.phone.includes(searchQuery)) ||
      (s.vehicle_number && s.vehicle_number.toLowerCase().includes(searchQuery.toLowerCase()));

    const isBusy = s.isBusy || (s.activeOrdersCount || 0) > 0;
    if (filterStatus === "free") return matchSearch && !isBusy;
    if (filterStatus === "busy") return matchSearch && isBusy;
    return matchSearch;
  });

  const renderShipperCard = ({ item }) => {
    const isBusy = item.isBusy || (item.activeOrdersCount || 0) > 0;

    return (
      <View style={styles.shipperCard}>
        {/* Hàng trên: Avatar, Tên, Email, Trạng thái */}
        <View style={styles.cardHeader}>
          <View style={styles.avatarWrap}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>
                {item.name ? item.name.charAt(0).toUpperCase() : "S"}
              </Text>
            </View>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: isBusy ? "#f59e0b" : "#10b981" },
              ]}
            />
          </View>

          <View style={styles.cardHeaderInfo}>
            <View style={styles.cardHeaderTopRow}>
              <Text style={styles.shipperName} numberOfLines={1}>
                {item.name || t("admin.store_shipper_default", "Tài xế Quán")}
              </Text>
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: isBusy ? "#fef3c7" : "#d1fae5",
                    borderColor: isBusy ? "#fde68a" : "#a7f3d0",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    { color: isBusy ? "#b45309" : "#065f46" },
                  ]}
                  numberOfLines={1}
                >
                  {isBusy
                    ? t("admin.status_busy", { count: item.activeOrdersCount || 1, defaultValue: `Đang giao (${item.activeOrdersCount || 1})` })
                    : t("admin.ready_to_receive", "Sẵn sàng")}
                </Text>
              </View>
            </View>

            <Text style={styles.shipperEmail} numberOfLines={1}>
              {item.email || "---"}
            </Text>
          </View>
        </View>

        {/* Số điện thoại */}
        <View style={styles.infoRow}>
          <View style={styles.infoCol}>
            <Text style={styles.infoLabel}>{t("profile.phone", "Số điện thoại")}</Text>
            <View style={styles.infoValueWrap}>
              <Ionicons name="call-outline" size={13} color="#64748b" style={{ marginRight: 4 }} />
              <Text style={styles.infoValue} numberOfLines={1}>
                {item.phone || "---"}
              </Text>
            </View>
          </View>
        </View>

        {/* Thống kê đơn hàng & Nút gọi */}
        <View style={styles.cardFooter}>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={[styles.statNum, { color: isBusy ? "#008e96" : "#475569" }]}>
                {item.activeOrdersCount || 0}
              </Text>
              <Text style={styles.statDesc} numberOfLines={1}>
                {t("shipper.delivering", "Đang giao")}
              </Text>
            </View>

            <View style={styles.statSeparator} />

            <View style={styles.statBox}>
              <Text style={[styles.statNum, { color: "#10b981" }]}>
                {item.completedOrdersCount || 0}
              </Text>
              <Text style={styles.statDesc} numberOfLines={1}>
                {t("shipper.delivered_badge", "Đã xong")}
              </Text>
            </View>

            <View style={styles.statSeparator} />

            <View style={styles.statBox}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Ionicons name="star" size={12} color="#f59e0b" style={{ marginRight: 2 }} />
                <Text style={[styles.statNum, { color: "#f59e0b" }]}>
                  {Number(item.rating || 5.0).toFixed(1)}
                </Text>
              </View>
              <Text style={styles.statDesc} numberOfLines={1}>
                {t("shipper.rating", "Đánh giá")}
              </Text>
            </View>
          </View>

          {item.phone ? (
            <TouchableOpacity
              style={styles.callButton}
              onPress={() => handleCallShipper(item.phone)}
              activeOpacity={0.8}
            >
              <PhoneIcon size={14} color="#fff" style={{ marginRight: 4 }} />
              <Text style={styles.callButtonText}>
                {t("common.call", "Gọi")}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      {/* HEADER QUẢN LÝ SHIPPER */}
      <View style={styles.header}>
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {t("admin.title", "Quản lý Quán ăn")}
          </Text>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {t("admin.store_shippers_team", "Đội ngũ Tài xế")}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.addShipperHeaderBtn}
          onPress={() => setModalVisible(true)}
          activeOpacity={0.8}
        >
          <UserPlusIcon size={16} color="#fff" style={{ marginRight: 5 }} />
          <Text style={styles.addShipperHeaderBtnText} numberOfLines={1}>
            {t("admin.add_shipper_btn", "Thêm tài xế")}
          </Text>
        </TouchableOpacity>
      </View>

      {/* THẺ THỐNG KÊ 3 CHỈ SỐ */}
      <View style={styles.topStatsCard}>
        <View style={styles.topStatItem}>
          <Text style={styles.topStatValue}>{totalShippers}</Text>
          <Text style={styles.topStatLabel} numberOfLines={1}>
            {t("admin.total_shippers", "Tổng tài xế")}
          </Text>
        </View>
        <View style={styles.topStatDivider} />
        <View style={styles.topStatItem}>
          <Text style={[styles.topStatValue, { color: "#10b981" }]}>{freeShippers}</Text>
          <Text style={styles.topStatLabel} numberOfLines={1}>
            {t("admin.free_shippers", "Đang rảnh")}
          </Text>
        </View>
        <View style={styles.topStatDivider} />
        <View style={styles.topStatItem}>
          <Text style={[styles.topStatValue, { color: busyShippers > 0 ? "#008e96" : "#64748b" }]}>
            {busyShippers}
          </Text>
          <Text style={styles.topStatLabel} numberOfLines={1}>
            {t("admin.busy_shippers", "Đang giao")}
          </Text>
        </View>
      </View>

      {/* THANH TÌM KIẾM & BỘ LỌC */}
      <View style={styles.searchFilterContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder={t("admin.search_shipper_placeholder", "🔍 Tìm tài xế theo tên, SĐT...")}
          placeholderTextColor="#9ca3af"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterChipScroll}
          style={styles.filterScrollView}
        >
          <TouchableOpacity
            style={[styles.filterChip, filterStatus === "all" && styles.filterChipActive]}
            onPress={() => setFilterStatus("all")}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.filterChipText,
                filterStatus === "all" && styles.filterChipTextActive,
              ]}
            >
              {t("admin.all", "Tất cả")} ({totalShippers})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, filterStatus === "free" && styles.filterChipActive]}
            onPress={() => setFilterStatus("free")}
            activeOpacity={0.7}
          >
            <CheckCircleIcon
              size={13}
              color={filterStatus === "free" ? "#008e96" : "#10b981"}
              style={{ marginRight: 4 }}
            />
            <Text
              style={[
                styles.filterChipText,
                filterStatus === "free" && styles.filterChipTextActive,
              ]}
            >
              {t("admin.ready_to_receive", "Sẵn sàng")} ({freeShippers})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, filterStatus === "busy" && styles.filterChipActive]}
            onPress={() => setFilterStatus("busy")}
            activeOpacity={0.7}
          >
            <TruckIcon
              size={13}
              color={filterStatus === "busy" ? "#008e96" : "#f59e0b"}
              style={{ marginRight: 4 }}
            />
            <Text
              style={[
                styles.filterChipText,
                filterStatus === "busy" && styles.filterChipTextActive,
              ]}
            >
              {t("admin.busy_shippers", "Đang giao")} ({busyShippers})
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* DANH SÁCH SHIPPER */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#00b0b9" />
          <Text style={{ marginTop: 12, color: "#6b7280" }}>{t("admin.loading_admin", "Đang tải danh sách tài xế...")}</Text>
        </View>
      ) : (
        <FlatList
          data={filteredShippers}
          keyExtractor={(item, index) => String(item._id || item.id || index)}
          renderItem={renderShipperCard}
          contentContainerStyle={styles.listContent}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          removeClippedSubviews={Platform.OS === "android"}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#00b0b9"]} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <TruckIcon size={54} color="#d1d5db" />
              <Text style={styles.emptyTitle}>{t("admin.no_shippers_found", "Chưa có tài xế nào")}</Text>
              <Text style={styles.emptySubtitle}>
                {searchQuery
                  ? t("admin.no_search_results", "Không tìm thấy tài xế nào khớp với từ khóa tìm kiếm.")
                  : t("admin.no_shippers_yet", "Quán của bạn chưa có nhân viên giao hàng nào. Bấm nút dưới để tạo tài xế đầu tiên!")}
              </Text>
              {!searchQuery && (
                <TouchableOpacity
                  style={styles.emptyAddBtn}
                  onPress={() => setModalVisible(true)}
                >
                  <Text style={styles.emptyAddBtnText}>{t("admin.create_shipper_for_store", "+ Thêm tài xế mới ngay")}</Text>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      )}

      {/* MODAL THÊM TÀI XẾ MỚI CHO QUÁN */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={styles.modalIconCircle}>
                  <UserPlusIcon size={22} color="#00b0b9" />
                </View>
                <Text style={styles.modalTitle}>{t("admin.add_shipper_title", "Thêm Tài Xế Quán")}</Text>
              </View>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <XMarkIcon size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
              <Text style={styles.inputLabel}>
                {t("admin.shipper_name_label", "Họ và tên tài xế")} <Text style={{ color: "#ef4444" }}>*</Text>
              </Text>
              <TextInput
                style={styles.modalInput}
                placeholder={t("profile.enter_name", "Ví dụ: Nguyễn Văn Hùng")}
                value={form.name}
                onChangeText={(t) => setForm({ ...form, name: t })}
              />

              <Text style={styles.inputLabel}>
                {t("admin.shipper_phone_label", "Số điện thoại liên hệ")} <Text style={{ color: "#ef4444" }}>*</Text>
              </Text>
              <TextInput
                style={styles.modalInput}
                placeholder={t("profile.enter_phone", "Ví dụ: 0987654321")}
                keyboardType="phone-pad"
                value={form.phone}
                onChangeText={(t) => setForm({ ...form, phone: t })}
              />

              <Text style={styles.inputLabel}>
                {t("admin.shipper_email_label", "Email đăng nhập app")} <Text style={{ color: "#ef4444" }}>*</Text>
              </Text>
              <TextInput
                style={styles.modalInput}
                placeholder={t("admin.shipper_email_placeholder", "Ví dụ: shipper1@quan.vn")}
                autoCapitalize="none"
                keyboardType="email-address"
                value={form.email}
                onChangeText={(t) => setForm({ ...form, email: t })}
              />

              <Text style={styles.inputLabel}>
                {t("admin.shipper_password_label", "Mật khẩu đăng nhập")} <Text style={{ color: "#ef4444" }}>*</Text>
              </Text>
              <TextInput
                style={styles.modalInput}
                placeholder={t("auth.password_min_length", "Tối thiểu 6 ký tự")}
                secureTextEntry
                value={form.password}
                onChangeText={(t) => setForm({ ...form, password: t })}
              />
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setModalVisible(false)}
                disabled={isSubmitting}
              >
                <Text style={styles.modalCancelBtnText}>{t("common.cancel", "Hủy")}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalSubmitBtn}
                onPress={handleCreateShipper}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalSubmitBtnText}>{t("admin.create_shipper_submit", "Tạo tài xế")}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  headerTextWrap: {
    flex: 1,
    marginRight: 12,
  },
  headerSubtitle: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748b",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0f172a",
    marginTop: 2,
  },
  addShipperHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#00b0b9",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    flexShrink: 0,
    shadowColor: "#00b0b9",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 3,
  },
  addShipperHeaderBtnText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },

  // THỐNG KÊ TOP
  topStatsCard: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  topStatItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  topStatValue: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 2,
  },
  topStatLabel: {
    fontSize: 11,
    color: "#64748b",
    fontWeight: "600",
    textAlign: "center",
  },
  topStatDivider: {
    width: 1,
    height: 28,
    backgroundColor: "#e2e8f0",
    alignSelf: "center",
  },

  // TÌM KIẾM & LỌC
  searchFilterContainer: {
    paddingHorizontal: 16,
    marginTop: 10,
    marginBottom: 4,
  },
  searchInput: {
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    color: "#0f172a",
  },
  filterScrollView: {
    marginTop: 8,
  },
  filterChipScroll: {
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 16,
    gap: 8,
  },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  filterChipActive: {
    backgroundColor: "#e6fffa",
    borderColor: "#00b0b9",
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748b",
  },
  filterChipTextActive: {
    color: "#008e96",
    fontWeight: "700",
  },

  // DANH SÁCH SHIPPER
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  shipperCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatarWrap: {
    position: "relative",
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#f0fdfa",
    borderWidth: 1.5,
    borderColor: "#99f6e4",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0d9488",
  },
  statusDot: {
    position: "absolute",
    bottom: -1,
    right: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#fff",
  },
  cardHeaderInfo: {
    flex: 1,
    marginLeft: 12,
  },
  cardHeaderTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  shipperName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0f172a",
    flex: 1,
    marginRight: 8,
  },
  shipperEmail: {
    fontSize: 11,
    color: "#64748b",
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    flexShrink: 0,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },

  // THÔNG TIN XE
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#f1f5f9",
  },
  infoCol: {
    flex: 1,
  },
  infoDividerVertical: {
    width: 1,
    height: 24,
    backgroundColor: "#e2e8f0",
    marginHorizontal: 8,
  },
  infoLabel: {
    fontSize: 10,
    color: "#94a3b8",
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  infoValueWrap: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 2,
  },
  infoValue: {
    fontSize: 12,
    fontWeight: "600",
    color: "#334155",
    flex: 1,
  },

  // FOOTER CARD
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 10,
  },
  statBox: {
    alignItems: "center",
    minWidth: 44,
  },
  statSeparator: {
    width: 1,
    height: 18,
    backgroundColor: "#e2e8f0",
    marginHorizontal: 8,
  },
  statNum: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0f172a",
  },
  statDesc: {
    fontSize: 10,
    color: "#94a3b8",
    marginTop: 1,
    fontWeight: "500",
  },
  callButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#10b981",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    flexShrink: 0,
  },
  callButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },

  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 60,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 50,
    paddingHorizontal: 30,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#334155",
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: "#94a3b8",
    textAlign: "center",
    marginTop: 6,
    lineHeight: 18,
  },
  emptyAddBtn: {
    marginTop: 16,
    backgroundColor: "#00b0b9",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
  },
  emptyAddBtnText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
  },

  // MODAL
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: "85%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  modalIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#e6fffa",
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0f172a",
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 6,
    marginTop: 10,
  },
  modalInput: {
    backgroundColor: "#f0fdfa",
    borderWidth: 1,
    borderColor: "#b2ebf2",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: "#0f172a",
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: "#f1f5f9",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  modalCancelBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#64748b",
  },
  modalSubmitBtn: {
    flex: 2,
    backgroundColor: "#00b0b9",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  modalSubmitBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#fff",
  },
});
