import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  Alert,
  TextInput,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Pressable,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Import Icons
import {
  UserCircleIcon,
  CameraIcon,
  ArrowRightOnRectangleIcon,
  IdentificationIcon,
  DevicePhoneMobileIcon,
  HomeIcon,
  ChevronLeftIcon,
} from "react-native-heroicons/outline";
import { Ionicons } from "@expo/vector-icons";
import LocationPickerModal from "../components/LocationPickerModal";

// Import Context & Config
import { useAuth } from "../context/AuthContext";
import { API_BASE_URL } from "../api/config";
import { useTranslation } from "react-i18next";
import { changeAppLanguage } from "../i18n";
import CountryFlag from "react-native-country-flag";

const AUTH_BASE = `${API_BASE_URL}/auth`;

// --- HÀM HELPER FETCH ---
async function fetchJson(url, options) {
  const res = await fetch(url, options);
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const msg =
      typeof data === "string" ? data : data?.message || "Request failed";
    throw new Error(msg);
  }
  return data;
}

// --- COMPONENT FIELD (Ô NHẬP LIỆU) ---
function Field({
  icon,
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  editable = true,
  onPress,
}) {
  const content = (
    <View style={styles.inputWrapper}>
      <View style={styles.iconWrapper}>{icon}</View>
      {editable ? (
        <TextInput
          style={styles.textInput}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#9CA3AF"
          keyboardType={keyboardType}
        />
      ) : (
        <Text
          style={[styles.textInput, !value && { color: "#9CA3AF" }]}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {value || placeholder}
        </Text>
      )}
    </View>
  );

  return (
    <View style={styles.fieldContainer}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {onPress ? (
        <TouchableOpacity activeOpacity={0.8} onPress={onPress}>
          {content}
        </TouchableOpacity>
      ) : (
        content
      )}
    </View>
  );
}

export default function ProfileScreen({ navigation }) {
  // 1. Lấy thêm updateUserProfileLocal từ Context
  const { logout, userToken, rfToken, isLoading, updateUserProfileLocal } = useAuth();
  const authToken = userToken || rfToken;

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);

  const [userId, setUserId] = useState(null);
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language || "vi";

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [coords, setCoords] = useState(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  const [avatarUri, setAvatarUri] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // --- 2. LOAD DATA (TỰ ĐỘNG SYNC VỀ CONTEXT) ---
  useEffect(() => {
    let alive = true;
    const loadMe = async () => {
      try {
        if (!authToken) {
          setLoadingProfile(false);
          return;
        }
        setLoadingProfile(true);

        // Gọi API lấy thông tin mới nhất
        const me = await fetchJson(`${AUTH_BASE}/me`, {
          method: "GET",
          headers: { Authorization: `Bearer ${authToken}` },
        });

        if (!alive) return;

        // Cập nhật giao diện Profile
        setUserId(me._id);
        setName(me.name || "");
        setPhone(me.phone || "");
        setAddress(me.address || "");
        if (me.latitude && me.longitude) {
          setCoords({ latitude: me.latitude, longitude: me.longitude });
        }

        // Xử lý ảnh để hiển thị
        let displayImg = me.image_url || null;
        if (displayImg && !displayImg.startsWith("http")) {
          displayImg = `${API_BASE_URL}/${displayImg}`;
        }
        setAvatarUri(displayImg);

        // --- QUAN TRỌNG: CẬP NHẬT NGƯỢC LẠI CONTEXT ---
        // Giúp HomeHeader có dữ liệu ngay lập tức
        if (updateUserProfileLocal) {
          console.log("Syncing Profile Data to Global Context...");
          updateUserProfileLocal(me);
        }
      } catch (e) {
        console.log("GET /me error:", e.message);
      } finally {
        if (alive) setLoadingProfile(false);
      }
    };
    loadMe();
    return () => {
      alive = false;
    };
  }, [authToken]);

  // --- 3. CAMERA & LIBRARY ---
  const handleTakePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(t("common.error", "Lỗi"), t("profile.camera_permission_required", "Cần cấp quyền camera!"));
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled) setAvatarUri(result.assets[0].uri);
  };

  const handleChooseLibrary = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(t("common.error", "Lỗi"), t("profile.gallery_permission_required", "Cần cấp quyền thư viện ảnh!"));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled) setAvatarUri(result.assets[0].uri);
  };

  // --- 4. UPLOAD ẢNH ---
  const uploadAvatarAndUpdateProfile = async () => {
    if (!avatarUri) {
      Alert.alert(t("common.error", "Lỗi"), t("profile.no_photo_chosen", "Chưa chọn ảnh."));
      return;
    }
    if (
      typeof avatarUri === "string" &&
      avatarUri.startsWith("http") &&
      !avatarUri.includes("file://")
    ) {
      Alert.alert(t("common.notice", "Thông báo"), t("profile.avatar_already_saved", "Ảnh này đã được lưu rồi."));
      return;
    }

    try {
      setUploadingAvatar(true);
      const formData = new FormData();
      const filename = avatarUri.split("/").pop() || "avatar.jpg";
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : `image/jpeg`;

      formData.append("image", {
        uri:
          Platform.OS === "android"
            ? avatarUri
            : avatarUri.replace("file://", ""),
        name: filename,
        type,
      });

      // API Upload
      const uploadRes = await fetch(`${API_BASE_URL}/api/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
        body: formData,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadData.message || t("profile.upload_failed", "Lỗi upload"));

      // Lấy link ảnh từ server
      const finalUrl = uploadData.imageUrl || uploadData.url || uploadData.file;

      // API Update User
      await fetchJson(`${AUTH_BASE}/update/${userId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ image_url: finalUrl }),
      });

      // Cập nhật UI
      setAvatarUri(`${API_BASE_URL}/${finalUrl}`);

      // Cập nhật Global Context
      if (updateUserProfileLocal) {
        updateUserProfileLocal({ image_url: finalUrl });
      }

      Alert.alert(t("common.success", "Thành công"), t("profile.avatar_success", "Đã cập nhật avatar!"));
    } catch (e) {
      Alert.alert(t("common.error", "Lỗi"), e.message);
    } finally {
      setUploadingAvatar(false);
    }
  };

  // --- 5. LƯU THÔNG TIN ---
  const handleSave = async () => {
    try {
      setSaving(true);
      const payload = {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        ...(coords?.latitude && coords?.longitude
          ? { latitude: coords.latitude, longitude: coords.longitude }
          : {}),
      };

      const updated = await fetchJson(`${AUTH_BASE}/update/${userId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });

      setName(updated?.name || name);
      setPhone(updated?.phone || phone);
      setAddress(updated?.address || address);

      // Cập nhật Global Context
      if (updateUserProfileLocal) {
        updateUserProfileLocal(updated);
      }

      Alert.alert(t("common.success", "Thành công"), t("profile.update_success", "Đã lưu thông tin."));
    } catch (e) {
      Alert.alert(t("common.error", "Lỗi"), e.message);
    } finally {
      setSaving(false);
    }
  };

  const busy = isLoading || loadingProfile;

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <ChevronLeftIcon size={24} color="#111827" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t("nav.profile", "Tài khoản")}</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {busy && (
            <ActivityIndicator
              size="large"
              color="#00b0b9"
              style={{ marginBottom: 20 }}
            />
          )}

          {/* --- AVATAR CARD --- */}
          <View style={styles.avatarCard}>
            <View style={{ alignItems: "center" }}>
              <TouchableOpacity
                onPress={() => setModalVisible(true)}
                activeOpacity={0.9}
                style={styles.avatarWrapper}
              >
                {avatarUri ? (
                  <Image
                    source={{ uri: avatarUri }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <UserCircleIcon size={120} color="#00b0b9" />
                )}
                <View style={styles.cameraIconBadge}>
                  <CameraIcon size={22} color="white" />
                </View>
              </TouchableOpacity>

              <Text style={styles.displayName}>{name || t("common.guest", "User")}</Text>

              {/* Nút lưu Avatar (Chỉ hiện khi ảnh chưa được upload) */}
              {avatarUri && !avatarUri.startsWith("http") && (
                <TouchableOpacity
                  style={styles.saveAvatarBtn}
                  onPress={uploadAvatarAndUpdateProfile}
                  disabled={uploadingAvatar}
                >
                  {uploadingAvatar ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text style={styles.saveAvatarText}>{t("common.save", "Lưu")}</Text>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* --- FORM INFO --- */}
          <View style={styles.formSection}>
            <Field
              icon={<IdentificationIcon size={20} color="#6B7280" />}
              label={t("profile.name", "Họ tên")}
              value={name}
              onChangeText={setName}
              placeholder={t("profile.enter_name", "Nhập họ tên")}
            />
            <Field
              icon={<DevicePhoneMobileIcon size={20} color="#6B7280" />}
              label={t("profile.phone", "Số điện thoại")}
              value={phone}
              onChangeText={setPhone}
              placeholder={t("profile.enter_phone", "Nhập SĐT")}
              keyboardType="phone-pad"
            />
            <Field
              icon={<HomeIcon size={20} color="#6B7280" />}
              label={t("profile.address", "Địa chỉ")}
              value={address}
              editable={false}
              onPress={() => setShowLocationPicker(true)}
              placeholder={t("profile.enter_address", "Nhập địa chỉ")}
            />

            <TouchableOpacity
              style={styles.pickMapBtn}
              onPress={() => setShowLocationPicker(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="map-outline" size={17} color="#ff5722" style={{ marginRight: 6 }} />
              <Text style={styles.pickMapBtnText}>{t("profile.choose_on_map", "Chấm / Kéo ghim trên bản đồ")}</Text>
            </TouchableOpacity>

            {coords && coords.latitude ? (
              <View style={styles.pinnedBadge}>
                <Ionicons name="checkmark-circle" size={14} color="#10b981" style={{ marginRight: 4 }} />
                <Text style={styles.pinnedBadgeText}>
                  GPS: {coords.latitude.toFixed(4)}, {coords.longitude.toFixed(4)}
                </Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.saveBtn, saving && styles.disabledBtn]}
              onPress={handleSave}
              disabled={saving}
            >
              <Text style={styles.saveBtnText}>
                {saving ? t("common.saving", "Đang lưu...") : t("profile.save_changes")}
              </Text>
            </TouchableOpacity>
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

          {/* --- LOGOUT --- */}
          <View style={{ marginTop: 16 }}>
            <TouchableOpacity
              style={styles.logoutBtn}
              onPress={() =>
                Alert.alert(t("common.logout"), t("profile.confirm_logout"), [
                  { text: t("common.cancel") },
                  {
                    text: "OK",
                    onPress: () => {
                      logout();
                    },
                  },
                ])
              }
            >
              <ArrowRightOnRectangleIcon size={20} color="#ef4444" />
              <Text style={styles.logoutText}>{t("common.logout")}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* --- MODAL CHỌN ẢNH --- */}
        <Modal
          animationType="fade"
          transparent
          visible={modalVisible}
          onRequestClose={() => setModalVisible(false)}
        >
          <Pressable
            style={styles.modalOverlay}
            onPress={() => setModalVisible(false)}
          >
            <Pressable style={styles.modalContent} onPress={() => { }}>
              <Text style={styles.modalTitle}>{t("profile.choose_photo_from", "Chọn ảnh từ")}</Text>
              <TouchableOpacity
                style={styles.modalBtn}
                onPress={() => {
                  setModalVisible(false);
                  handleTakePhoto();
                }}
              >
                <Text style={styles.modalBtnText}>{t("profile.take_photo", "Chụp ảnh mới")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalBtn}
                onPress={() => {
                  setModalVisible(false);
                  handleChooseLibrary();
                }}
              >
                <Text style={styles.modalBtnText}>{t("profile.choose_from_library", "Thư viện ảnh")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { borderBottomWidth: 0 }]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={[styles.modalBtnText, { color: "#ef4444" }]}>
                  {t("common.cancel", "Hủy")}
                </Text>
              </TouchableOpacity>
            </Pressable>
          </Pressable>
        </Modal>

        <LocationPickerModal
          visible={showLocationPicker}
          onClose={() => setShowLocationPicker(false)}
          initialAddress={address}
          initialLocation={coords}
          title={t("location.title", "Chọn vị trí của bạn")}
          onSelectLocation={({ address: pickedAddr, latitude, longitude }) => {
            if (pickedAddr) setAddress(pickedAddr);
            if (latitude && longitude) {
              setCoords({ latitude, longitude });
            }
          }}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// --- STYLESHEET ---
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F9FAFB" },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: "#fff",
  },
  headerTitle: { fontSize: 20, fontWeight: "800", color: "#111827" },
  backButton: { padding: 5 },
  scrollContent: { padding: 20 },
  avatarCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    // Không dùng shadow/elevation (giảm GPU Overdraw)
    borderWidth: 1,
    borderColor: "#eceff3",
  },
  avatarWrapper: {
    position: "relative",
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarImage: { width: 120, height: 120, borderRadius: 60 },
  cameraIconBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "#00b0b9",
    padding: 8,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "white",
  },
  displayName: {
    marginTop: 12,
    fontSize: 20,
    fontWeight: "bold",
    color: "#111827",
  },
  saveAvatarBtn: {
    marginTop: 15,
    backgroundColor: "#00b0b9",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  saveAvatarText: { color: "white", fontWeight: "600" },
  formSection: { marginTop: 5 },
  fieldContainer: { marginBottom: 12 },
  fieldLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 52,
    borderWidth: 1,
    borderColor: "#eceff3",
  },
  iconWrapper: { marginRight: 8 },
  textInput: { flex: 1, fontSize: 15, color: "#111827" },
  saveBtn: {
    backgroundColor: "#00b0b9",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 10,
  },
  disabledBtn: { backgroundColor: "#cbd5e1" },
  saveBtnText: { color: "white", fontSize: 16, fontWeight: "600" },
  logoutBtn: {
    flexDirection: "row",
    backgroundColor: "#FEF2F2",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  logoutText: {
    marginLeft: 8,
    color: "#ef4444",
    fontSize: 16,
    fontWeight: "600",
    flex: 1,
    textAlign: "center",
  },
  languageSection: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: "#f3f4f6",
  },
  languageHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  languageTitle: {
    fontSize: 14,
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
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
    padding: 20,
  },
  modalContent: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: "white",
    borderRadius: 16,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 10,
    textAlign: "center",
  },
  modalBtn: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  modalBtnText: { fontSize: 16, color: "#2563eb", textAlign: "center" },
  pickMapBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#ff5722",
    borderRadius: 10,
    paddingVertical: 9,
    marginTop: 2,
    marginBottom: 8,
  },
  pickMapBtnText: {
    color: "#ff5722",
    fontSize: 13,
    fontWeight: "700",
  },
  pinnedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ecfdf5",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: "flex-start",
    marginBottom: 10,
  },
  pinnedBadgeText: {
    fontSize: 12,
    color: "#059669",
    fontWeight: "600",
  },
});
