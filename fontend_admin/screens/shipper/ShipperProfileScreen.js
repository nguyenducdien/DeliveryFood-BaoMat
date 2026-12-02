import React from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  StyleSheet,
  Platform,
  ScrollView,
} from "react-native";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "react-i18next";
import { changeAppLanguage } from "../../i18n";
import CountryFlag from "react-native-country-flag";
import { Ionicons } from "@expo/vector-icons";
import {
  PhoneIcon,
  EnvelopeIcon,
  TruckIcon,
  StarIcon,
  ArrowRightOnRectangleIcon,
  CheckBadgeIcon,
} from "react-native-heroicons/outline";

export default function ShipperProfileScreen() {
  const { userInfo, logout } = useAuth();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const currentLang = i18n.language || "vi";

  const handleLogout = () => {
    Alert.alert(t("common.logout"), t("profile.confirm_logout"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("common.logout"), onPress: logout, style: "destructive" },
    ]);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 100 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header Profile */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.avatarContainer}>
          <TruckIcon size={44} color="#00b0b9" />
        </View>
        <Text style={styles.userName}>
          {userInfo?.name || t("shipper.default_name", "Tài xế Delivery Food")}
        </Text>
        <View style={styles.ratingBadge}>
          <StarIcon size={14} color="#00b0b9" />
          <Text style={styles.ratingText}>
            {t("shipper.rating")}: {userInfo?.rating || 4.9} / 5.0
          </Text>
        </View>
      </View>

      {/* Thông tin chi tiết */}
      <View style={styles.content}>
        <Text style={styles.sectionTitle}>{t("shipper.driver_info", "THÔNG TIN TÀI XẾ")}</Text>

        <View style={styles.card}>
          <View style={styles.infoRow}>
            <EnvelopeIcon size={20} color="#6B7280" />
            <Text style={styles.infoLabel}>{t("auth.email_label", "Email")}:</Text>
            <Text style={styles.infoValue}>
              {userInfo?.email || "shipper@gmail.com"}
            </Text>
          </View>

          <View style={[styles.infoRow, styles.infoRowLast]}>
            <PhoneIcon size={20} color="#6B7280" />
            <Text style={styles.infoLabel}>{t("profile.phone", "Điện thoại")}:</Text>
            <Text style={styles.infoValue}>
              {userInfo?.phone || "0987654321"}
            </Text>
          </View>
        </View>

        {/* Trạng thái nhận đơn */}
        <View style={styles.statusBox}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={styles.statusBoxTitle}>{t("shipper.order_status", "Trạng thái nhận đơn")}</Text>
            <Text style={styles.statusBoxSubtitle}>{t("shipper.ready_to_receive", "Sẵn sàng nhận các đơn hàng mới")}</Text>
          </View>
          <View style={styles.statusPill}>
            <Text style={styles.statusPillText}>{t("shipper.status_on", "ĐANG BẬT")}</Text>
          </View>
        </View>

        {/* --- NGÔN NGỮ (LANGUAGE) --- */}
        <View style={styles.languageSection}>
          <View style={styles.languageHeader}>
            <Ionicons name="globe-outline" size={20} color="#00b0b9" />
            <Text style={styles.languageTitle}>{t("common.language")}</Text>
          </View>
          <View style={styles.languageList}>
            {[
              { code: "vi", label: "Tiếng Việt", iso: "vn" },
              { code: "en", label: "English", iso: "gb" },
              { code: "zh", label: "中文", iso: "cn" },
            ].map((item, index) => {
              const isSelected = currentLang.startsWith(item.code);
              return (
                <TouchableOpacity
                  key={item.code}
                  style={[
                    styles.langListItem,
                    isSelected && styles.langListItemActive,
                    index > 0 && { marginTop: 8 },
                  ]}
                  onPress={() => changeAppLanguage(item.code)}
                  activeOpacity={0.7}
                >
                  <View style={styles.langItemLeft}>
                    <View style={styles.flagContainer}>
                      <CountryFlag isoCode={item.iso} size={15} style={styles.countryFlag} />
                    </View>
                    <Text
                      style={[
                        styles.langItemTitle,
                        isSelected && styles.langItemTitleActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </View>

                  {isSelected ? (
                    <Ionicons name="checkmark-circle" size={20} color="#00b0b9" />
                  ) : (
                    <View style={styles.radioOutline} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Nút Đăng xuất */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
          <ArrowRightOnRectangleIcon size={20} color="#EF4444" />
          <Text style={styles.logoutText}>{t("common.logout")}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  header: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 24,
    paddingBottom: 24,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  avatarContainer: {
    width: 80,
    height: 80,
    backgroundColor: "#E6FFFA",
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  userName: {
    fontSize: 20,
    fontWeight: "900",
    color: "#1F2937",
  },
  ratingBadge: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
    backgroundColor: "#F0FDFA",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#99F6E4",
  },
  ratingText: {
    color: "#0D9488",
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 4,
  },
  content: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "800",
    color: "#9CA3AF",
    marginBottom: 8,
    letterSpacing: 0.8,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#F3F4F6",
    marginBottom: 16,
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
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  infoRowLast: {
    borderBottomWidth: 0,
  },
  infoLabel: {
    fontSize: 13,
    color: "#6B7280",
    marginLeft: 12,
    width: 90,
  },
  infoValue: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1F2937",
    flex: 1,
  },
  plateValue: {
    fontSize: 13,
    fontWeight: "800",
    color: "#00B0B9",
    flex: 1,
  },
  statusBox: {
    backgroundColor: "#ECFDF5",
    borderColor: "#A7F3D0",
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  statusBoxTitle: {
    fontWeight: "800",
    color: "#065F46",
    fontSize: 14,
  },
  statusBoxSubtitle: {
    fontSize: 12,
    color: "#059669",
    marginTop: 2,
  },
  statusPill: {
    backgroundColor: "#10B981",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statusPillText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
  logoutBtn: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    paddingVertical: 14,
    borderRadius: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  logoutText: {
    color: "#EF4444",
    fontWeight: "700",
    marginLeft: 8,
    fontSize: 14,
  },
  languageSection: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#F3F4F6",
    marginBottom: 16,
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
  languageHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  languageTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#374151",
    marginLeft: 8,
  },
  languageList: {
    marginTop: 2,
  },
  langListItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: "#F9FAFB",
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
  },
  langListItemActive: {
    backgroundColor: "rgba(0, 176, 185, 0.06)",
    borderColor: "#00b0b9",
  },
  langItemLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  flagContainer: {
    width: 28,
    height: 20,
    borderRadius: 4,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    backgroundColor: "#E5E7EB",
  },
  countryFlag: {
    borderRadius: 3,
  },
  langItemTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
  },
  langItemTitleActive: {
    color: "#00b0b9",
    fontWeight: "700",
  },
  radioOutline: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#D1D5DB",
  },
});
