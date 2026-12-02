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
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  UserCircleIcon,
  CameraIcon,
  ArrowRightOnRectangleIcon,
  IdentificationIcon,
  DevicePhoneMobileIcon,
  HomeIcon,
} from "react-native-heroicons/outline";
import { Ionicons } from "@expo/vector-icons";
import LocationPickerModal from "../components/LocationPickerModal";

import { useAuth } from "../context/AuthContext";
import { API_BASE_URL } from "../config/api"
import { useTranslation } from "react-i18next";
import { changeAppLanguage } from "../i18n";
import CountryFlag from "react-native-country-flag";

const AUTH_BASE = `${API_BASE_URL}/auth`;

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
    <View className="flex-row items-center bg-white rounded-xl px-3 h-[52px] shadow-sm">
      <View className="mr-2">{icon}</View>
      {editable ? (
        <TextInput
          className="flex-1 text-[15px] text-gray-900"
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#9CA3AF"
          keyboardType={keyboardType}
        />
      ) : (
        <Text
          numberOfLines={1}
          ellipsizeMode="tail"
          className={`flex-1 text-[15px] ${value ? "text-gray-900" : "text-gray-400"}`}
        >
          {value || placeholder}
        </Text>
      )}
    </View>
  );

  return (
    <View className="mb-3">
      <Text className="text-sm font-semibold text-gray-700 mb-2">{label}</Text>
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

export default function ProfileScreen() {
  const { logout, rfToken, isLoading } = useAuth();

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

  useEffect(() => {
    let alive = true;

    const loadMe = async () => {
      try {
        if (!rfToken) {
          setLoadingProfile(false);
          return;
        }
        setLoadingProfile(true);

        const me = await fetchJson(`${AUTH_BASE}/me`, {
          method: "GET",
          headers: { Authorization: `Bearer ${rfToken}` },
        });

        if (!alive) return;

        setUserId(me._id);
        setName(me.name || "");
        setPhone(me.phone || "");
        setAddress(me.address || "");
        if (me.latitude && me.longitude) {
          setCoords({ latitude: me.latitude, longitude: me.longitude });
        }
        setAvatarUri(me.image_url || null);
        if (me.image_url) {
          await AsyncStorage.setItem("avatarUrl", me.image_url);
        } else {
          await AsyncStorage.removeItem("avatarUrl");
        }
      } catch (e) {
        console.log("GET /me error:", e.message);
        Alert.alert(
          t("common.error", "Lỗi"),
          t("profile.load_user_error", "Không lấy được thông tin tài khoản. Hãy đăng nhập lại.")
        );
      } finally {
        if (alive) setLoadingProfile(false);
      }
    };

    loadMe();
    return () => {
      alive = false;
    };
  }, [rfToken]);


  const handleTakePhoto = async () => {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    if (!permissionResult.granted) {
      Alert.alert(t("common.error", "Lỗi"), t("profile.camera_permission_required", "Bạn phải cấp quyền truy cập camera!"));
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      setAvatarUri(result.assets[0].uri);
    }
  };

  const handleChooseLibrary = async () => {
    const permissionResult =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      Alert.alert(t("common.error", "Lỗi"), t("profile.gallery_permission_required", "Bạn phải cấp quyền truy cập thư viện!"));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      setAvatarUri(result.assets[0].uri);
    }
  };

  const openAvatarPicker = () => setModalVisible(true);

  const uploadAvatarAndUpdateProfile = async () => {
    if (!avatarUri) {
      Alert.alert(t("common.error", "Lỗi"), t("profile.choose_avatar_first", "Vui lòng chọn ảnh avatar."));
      return;
    }
    if (!rfToken) {
      Alert.alert(t("common.error", "Lỗi"), t("auth.missing_token_relogin", "Thiếu refresh token. Vui lòng đăng nhập lại."));
      return;
    }
    if (!userId) {
      Alert.alert(t("common.error", "Lỗi"), t("auth.missing_user_id", "Thiếu user id."));
      return;
    }

    if (
      typeof avatarUri === "string" &&
      (avatarUri.startsWith("http://") || avatarUri.startsWith("https://"))
    ) {
      Alert.alert(
        t("common.notice", "Thông báo"),
        t("profile.avatar_is_url", "Avatar hiện tại đã là URL. Hãy chọn ảnh mới nếu muốn đổi.")
      );
      return;
    }

    try {
      setUploadingAvatar(true);

      const formData = new FormData();
      const filename = avatarUri.split("/").pop() || "avatar.jpg";
      const match = /\.(\w+)$/.exec(filename);
      const ext = match?.[1]?.toLowerCase() || "jpg";
      const type = ext === "jpg" ? "image/jpeg" : `image/${ext}`;

      formData.append("image", {
        uri: avatarUri,
        name: filename,
        type,
      });


      const uploadRes = await fetch(`${API_BASE_URL}/api/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${rfToken}`,
        },
        body: formData,
      });

      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) {
        throw new Error(uploadData.message || t("profile.upload_avatar_failed", "Upload avatar thất bại"));
      }

      const finalImageUrl = uploadData.imageUrl;

      // update image_url
      const updated = await fetchJson(`${AUTH_BASE}/update/${userId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rfToken}`,
        },
        body: JSON.stringify({ image_url: finalImageUrl }),
      });

      setAvatarUri(updated?.image_url || finalImageUrl);
      await AsyncStorage.setItem(
        "avatarUrl",
        updated?.image_url || finalImageUrl
      );
      Alert.alert(t("common.success"), t("profile.avatar_success", "Đã cập nhật avatar!"));
    } catch (e) {
      Alert.alert(t("common.error"), e.message);
    } finally {
      setUploadingAvatar(false);
    }
  };


  const handleSave = async () => {
    if (!rfToken) {
      Alert.alert(t("common.error"), t("auth.token_missing", "Thiếu refresh token. Vui lòng đăng nhập lại."));
      return;
    }
    if (!userId) {
      Alert.alert(t("common.error"), t("auth.missing_user_id", "Thiếu user id."));
      return;
    }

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
          Authorization: `Bearer ${rfToken}`,
        },
        body: JSON.stringify(payload),
      });

      setName(updated?.name || name);
      setPhone(updated?.phone || phone);
      setAddress(updated?.address || address);

      Alert.alert(t("common.success"), t("profile.update_success", "Đã cập nhật thông tin."));
    } catch (e) {
      Alert.alert(t("common.error"), `${t("common.error")}: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(t("common.logout"), t("profile.confirm_logout"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("common.ok", "OK"), onPress: () => logout() },
    ]);
  };

  const busy = isLoading || loadingProfile;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1 }}
    >
      <ScrollView
        contentContainerClassName="p-5"
        keyboardShouldPersistTaps="handled"
      >
        <View className="mb-4">
          {busy ? (
            <View className="mt-2 flex-row items-center justify-center">
              <ActivityIndicator />
              <Text className="ml-2 text-gray-500">{t("common.loading", "Đang tải...")}</Text>
            </View>
          ) : null}
        </View>

        {/* Avatar Card */}
        <View className="bg-white rounded-2xl p-5 shadow-sm">
          <View className="items-center">
            <TouchableOpacity
              className="relative w-[120px] h-[120px] rounded-full justify-center items-center"
              onPress={openAvatarPicker}
              activeOpacity={0.9}
            >
              {avatarUri ? (
                <Image
                  source={{ uri: avatarUri }}
                  className="w-[120px] h-[120px] rounded-full"
                />
              ) : (
                <UserCircleIcon size={120} color="#00b0b9" />
              )}
              <View className="absolute bottom-0 right-0 bg-[#00b0b9] p-2 rounded-full border-2 border-white">
                <CameraIcon size={22} color="white" />
              </View>
            </TouchableOpacity>

            <Text className="mt-3 text-xl font-bold text-gray-900">
              {name || "User"}
            </Text>
            <TouchableOpacity
              className={`mt-4 px-4 py-3 rounded-xl items-center w-full ${uploadingAvatar ? "bg-gray-300" : "bg-[#00b0b9]"
                }`}
              onPress={uploadAvatarAndUpdateProfile}
              disabled={uploadingAvatar}
              activeOpacity={0.9}
            >
              {uploadingAvatar ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text className="text-white font-semibold">{t("common.save", "Lưu avatar")}</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Editable */}
        <View className="mt-5">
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
            placeholder={t("profile.enter_phone", "Nhập số điện thoại")}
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
            <Ionicons name="map-outline" size={17} color="#00b0b9" style={{ marginRight: 6 }} />
            <Text style={styles.pickMapBtnText}>
              {t("profile.choose_on_map", "Chấm vị trí quán trên bản đồ (Kéo ghim định vị)")}
            </Text>
          </TouchableOpacity>

          {coords && coords.latitude ? (
            <View style={styles.pinnedBadge}>
              <Ionicons name="checkmark-circle" size={14} color="#0d9488" style={{ marginRight: 4 }} />
              <Text style={styles.pinnedBadgeText}>
                {t("profile.gps_pinned", { lat: coords.latitude.toFixed(5), lng: coords.longitude.toFixed(5), defaultValue: `Đã ghim GPS: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}` })}
              </Text>
            </View>
          ) : null}

          <TouchableOpacity
            className={`p-4 rounded-xl items-center w-full mt-2 shadow-sm ${saving ? "bg-gray-300" : "bg-[#00b0b9]"
              }`}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.9}
          >
            <Text className="text-white text-base font-semibold">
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

        {/* Logout */}
        <View className="mt-4">
          <TouchableOpacity
            className="flex-row bg-red-50 p-4 rounded-xl items-center w-full"
            onPress={handleLogout}
            activeOpacity={0.9}
          >
            <ArrowRightOnRectangleIcon size={20} color="#ef4444" />
            <Text
              className="ml-2 text-red-500 text-base font-semibold flex-1 text-center"
              numberOfLines={1}
            >
              {t("common.logout")}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Modal chọn avatar */}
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
          <Pressable style={styles.modalCard} onPress={() => { }}>
            <Text style={styles.modalTitle}>{t("profile.choose_photo_from", "Chọn avatar")}</Text>
            <Text style={styles.modalDesc}>{t("profile.choose_photo_desc", "Bạn muốn lấy ảnh từ đâu?")}</Text>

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
              <Text style={styles.modalBtnText}>{t("profile.choose_from_library", "Thư viện")}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modalBtn, { marginTop: 8 }]}
              onPress={() => setModalVisible(false)}
            >
              <Text
                style={[
                  styles.modalBtnText,
                  { color: "#ef4444", fontWeight: "700" },
                ]}
              >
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
        title={t("location.title", "Chọn vị trí quán trên bản đồ")}
        onSelectLocation={({ address: pickedAddr, latitude, longitude }) => {
          if (pickedAddr) setAddress(pickedAddr);
          if (latitude && longitude) {
            setCoords({ latitude, longitude });
          }
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "white",
    borderRadius: 16,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 6,
  },
  modalDesc: { fontSize: 14, color: "#6B7280", marginBottom: 14 },
  modalBtn: { paddingVertical: 12, paddingHorizontal: 8, borderRadius: 10 },
  modalBtnText: { fontSize: 16, color: "#2563eb" },
  pickMapBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f0fdfa",
    borderWidth: 1,
    borderColor: "#00b0b9",
    borderRadius: 10,
    paddingVertical: 10,
    marginTop: 2,
    marginBottom: 8,
  },
  pickMapBtnText: {
    color: "#00b0b9",
    fontSize: 13,
    fontWeight: "700",
  },
  pinnedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ccfbf1",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: "flex-start",
    marginBottom: 10,
  },
  pinnedBadgeText: {
    fontSize: 12,
    color: "#0f766e",
    fontWeight: "600",
  },
  languageSection: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: "#f3f4f6",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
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
});
