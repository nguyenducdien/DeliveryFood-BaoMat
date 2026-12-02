import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Switch,
  StyleSheet,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useRoute } from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import {
  SparklesIcon,
  PhotoIcon,
  CalendarDaysIcon,
  TagIcon,
  CheckCircleIcon,
  XMarkIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  TrashIcon,
} from "react-native-heroicons/outline";
import { useAuth } from "../context/AuthContext";
import { API_BASE_URL } from "../config/api";
import { useTranslation } from "react-i18next";

export default function AddEditEventScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const route = useRoute();
  const editingEvent = route.params?.event || null;
  const isEdit = Boolean(editingEvent);

  const { rfToken } = useAuth();

  // Helper formatting datetime string to YYYY-MM-DDTHH:mm
  const formatDateTimeLocal = (date) => {
    const pad = (n) => String(n).padStart(2, "0");
    const y = date.getFullYear();
    const m = pad(date.getMonth() + 1);
    const d = pad(date.getDate());
    const h = pad(date.getHours());
    const min = pad(date.getMinutes());
    return `${y}-${m}-${d} ${h}:${min}`;
  };

  const initialStart = editingEvent
    ? formatDateTimeLocal(new Date(editingEvent.start_date))
    : formatDateTimeLocal(new Date());

  const initialEnd = editingEvent
    ? formatDateTimeLocal(new Date(editingEvent.end_date))
    : formatDateTimeLocal(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));

  // Form states
  const [title, setTitle] = useState(editingEvent?.title || "");
  const [description, setDescription] = useState(editingEvent?.description || "");
  const [bannerUrl, setBannerUrl] = useState(editingEvent?.banner_image_url || "");
  const [localImageUri, setLocalImageUri] = useState(null);
  const [startDateStr, setStartDateStr] = useState(initialStart);
  const [endDateStr, setEndDateStr] = useState(initialEnd);
  const [isActive, setIsActive] = useState(
    editingEvent?.is_active !== undefined ? editingEvent.is_active : true
  );

  // Selected products: array of { product_id, name, price, image_url, event_discount_percent }
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [bulkDiscount, setBulkDiscount] = useState("20");

  // All available products from server
  const [allProducts, setAllProducts] = useState([]);
  const [isProductsModalVisible, setIsProductsModalVisible] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [loadingProducts, setLoadingProducts] = useState(false);

  // Loading & uploading states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isImagePickerModalVisible, setIsImagePickerModalVisible] = useState(false);

  // Tải danh sách tất cả sản phẩm
  useEffect(() => {
    const fetchAllProducts = async () => {
      setLoadingProducts(true);
      try {
        const response = await fetch(`${API_BASE_URL}/admin/all_product`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${rfToken}`,
          },
        });

        if (!response.ok) throw new Error(t("events.load_products_failed", "Không thể tải danh sách món ăn"));
        const products = await response.json();
        setAllProducts(products);

        // Nếu đang edit, map selected products từ event
        if (editingEvent?.products && editingEvent.products.length > 0) {
          const mapped = editingEvent.products
            .map((item) => {
              const prodId = item.product_id?._id || item.product_id;
              const fullProduct = products.find((p) => p._id === prodId) || item.product_id;
              if (!fullProduct) return null;
              return {
                product_id: prodId,
                name: fullProduct.name || t("admin.category_food", "Món ăn"),
                price: fullProduct.price || 0,
                image_url: fullProduct.image_url || "",
                event_discount_percent: String(item.event_discount_percent || 10),
              };
            })
            .filter(Boolean);
          setSelectedProducts(mapped);
        }
      } catch (error) {
        console.error("Lỗi fetchAllProducts:", error);
      } finally {
        setLoadingProducts(false);
      }
    };

    fetchAllProducts();
  }, [rfToken, editingEvent]);

  // Xử lý chọn ảnh từ Thư viện
  const handleChooseLibrary = async () => {
    setIsImagePickerModalVisible(false);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("common.error", "Lỗi"), t("events.permission_gallery_error", "Vui lòng cấp quyền truy cập thư viện ảnh!"));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.85,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setLocalImageUri(result.assets[0].uri);
    }
  };

  // Xử lý chụp ảnh
  const handleTakePhoto = async () => {
    setIsImagePickerModalVisible(false);
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("common.error", "Lỗi"), t("events.permission_camera_error", "Vui lòng cấp quyền truy cập máy ảnh!"));
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.85,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setLocalImageUri(result.assets[0].uri);
    }
  };

  // Quick preset thời gian
  const applyPresetDays = (days) => {
    const now = new Date();
    const end = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    setStartDateStr(formatDateTimeLocal(now));
    setEndDateStr(formatDateTimeLocal(end));
  };

  // Toggle chọn sản phẩm trong modal
  const handleToggleProductSelection = (product) => {
    const exists = selectedProducts.some((p) => p.product_id === product._id);
    if (exists) {
      setSelectedProducts((prev) => prev.filter((p) => p.product_id !== product._id));
    } else {
      setSelectedProducts((prev) => [
        ...prev,
        {
          product_id: product._id,
          name: product.name,
          price: product.price,
          image_url: product.image_url,
          event_discount_percent: bulkDiscount || "20",
        },
      ]);
    }
  };

  // Cập nhật % giảm giá cho 1 món cụ thể
  const handleUpdateProductDiscount = (productId, discountVal) => {
    const clean = discountVal.replace(/[^0-9]/g, "");
    const finalVal =
      clean === "" ? "" : parseInt(clean, 10) > 100 ? "100" : String(parseInt(clean, 10));
    setSelectedProducts((prev) =>
      prev.map((p) =>
        p.product_id === productId ? { ...p, event_discount_percent: finalVal } : p
      )
    );
  };

  // Áp dụng % giảm giá hàng loạt cho tất cả món đã chọn
  const handleApplyBulkDiscount = () => {
    if (!bulkDiscount || bulkDiscount.trim() === "") {
      Alert.alert(t("common.error", "Lỗi"), t("events.discount_range_error", "Vui lòng nhập mức giảm giá (1% - 100%)!"));
      return;
    }
    const num = Number(bulkDiscount);
    if (isNaN(num) || num <= 0 || num > 100) {
      Alert.alert(t("common.error", "Lỗi"), t("events.discount_range_error", "Mức giảm giá phải từ 1% đến 100%!"));
      return;
    }
    if (selectedProducts.length === 0) {
      Alert.alert(t("common.notice", "Thông báo"), t("events.no_foods_selected_error", "Chưa có món ăn nào được chọn để áp dụng!"));
      return;
    }
    setSelectedProducts((prev) =>
      prev.map((p) => ({ ...p, event_discount_percent: String(num) }))
    );
    Alert.alert(t("common.success", "Thành công"), t("events.applied_bulk_discount", { percent: num, count: selectedProducts.length, defaultValue: `Đã áp dụng giảm ${num}% cho ${selectedProducts.length} món ăn!` }));
  };

  // Xóa món khỏi danh sách đã chọn
  const handleRemoveSelectedProduct = (productId) => {
    setSelectedProducts((prev) => prev.filter((p) => p.product_id !== productId));
  };

  // Upload ảnh lên Cloudinary nếu có local uri
  const uploadBannerIfNeeded = async () => {
    if (!localImageUri) return bannerUrl;

    const formData = new FormData();
    const filename = localImageUri.split("/").pop();
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : `image`;

    formData.append("image", {
      uri: localImageUri,
      name: filename,
      type: type,
    });

    const response = await fetch(`${API_BASE_URL}/api/upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${rfToken}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || t("admin.image_upload_failed", "Tải ảnh banner thất bại"));
    }

    const data = await response.json();
    return data.imageUrl;
  };

  // Submit form
  const handleSubmit = async () => {
    if (!title.trim()) {
      Alert.alert(t("common.error", "Lỗi"), t("events.title_required_error", "Vui lòng nhập Tiêu đề sự kiện!"));
      return;
    }

    const startDate = new Date(startDateStr.replace(" ", "T"));
    const endDate = new Date(endDateStr.replace(" ", "T"));

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      Alert.alert(t("common.error", "Lỗi"), t("events.date_format_error", "Định dạng ngày giờ không hợp lệ (VD: YYYY-MM-DD HH:mm)!"));
      return;
    }

    if (startDate >= endDate) {
      Alert.alert(t("common.error", "Lỗi"), t("events.date_order_error", "Thời gian bắt đầu phải trước thời gian kết thúc!"));
      return;
    }

    if (selectedProducts.length === 0) {
      Alert.alert(t("common.error", "Lỗi"), t("events.no_foods_selected_error", "Vui lòng chọn ít nhất 1 món ăn áp dụng cho sự kiện!"));
      return;
    }

    // Validate % giảm giá của từng sản phẩm
    for (const p of selectedProducts) {
      const d = Number(p.event_discount_percent);
      if (isNaN(d) || d <= 0 || d > 100) {
        Alert.alert(t("common.error", "Lỗi"), t("events.food_discount_invalid", { name: p.name, defaultValue: `Món "${p.name}" có mức giảm giá không hợp lệ (phải từ 1% đến 100%)!` }));
        return;
      }
    }

    setIsSubmitting(true);
    try {
      // 1. Upload ảnh nếu có ảnh mới
      let finalBannerUrl = bannerUrl;
      if (localImageUri) {
        finalBannerUrl = await uploadBannerIfNeeded();
      }

      // 2. Chuẩn bị payload
      const payload = {
        title: title.trim(),
        description: description.trim(),
        banner_image_url: finalBannerUrl,
        start_date: startDate.toISOString(),
        end_date: endDate.toISOString(),
        is_active: isActive,
        products: selectedProducts.map((p) => ({
          product_id: p.product_id,
          event_discount_percent: Number(p.event_discount_percent),
        })),
      };

      const url = isEdit
        ? `${API_BASE_URL}/events/${editingEvent._id}`
        : `${API_BASE_URL}/events`;

      const method = isEdit ? "PUT" : "POST";

      const response = await fetch(url, {
        method: method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rfToken}`,
        },
        body: JSON.stringify(payload),
      });

      const resData = await response.json();

      if (!response.ok) {
        throw new Error(resData.message || t("events.save_event_failed", "Lỗi khi lưu sự kiện"));
      }

      Alert.alert(
        t("common.success", "Thành công"),
        isEdit ? t("events.update_success", "Cập nhật sự kiện thành công!") : t("events.save_success", "Tạo sự kiện thành công!"),
        [{ text: t("common.ok", "OK"), onPress: () => navigation.goBack() }]
      );
    } catch (error) {
      console.error("Lỗi submit event:", error);
      Alert.alert(t("common.error", "Lỗi"), error.message || t("common.error_occurred", "Đã xảy ra lỗi khi lưu sự kiện."));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter products trong modal
  const filteredModalProducts = useMemo(() => {
    return allProducts.filter((p) =>
      p.name?.toLowerCase().includes(productSearch.toLowerCase())
    );
  }, [allProducts, productSearch]);

  const displayBannerUri = localImageUri || bannerUrl;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#F9FAFB" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header Title */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            {isEdit ? t("events.edit_event", "Chỉnh sửa sự kiện") : t("events.add_event", "Tạo sự kiện mới")}
          </Text>
          <Text style={styles.headerSubtitle}>
            {t("events.event_subtitle", "Thiết lập chương trình khuyến mãi và mức giảm giá cho các món ăn")}
          </Text>
        </View>

        {/* Section 1: Thông tin cơ bản */}
        <View style={styles.cardSection}>
          <Text style={styles.sectionTitle}>{t("events.event_info", "Thông tin sự kiện")}</Text>

          {/* Tiêu đề */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              {t("events.event_title_label", "Tiêu đề sự kiện")} <Text style={{ color: "#EF4444" }}>*</Text>
            </Text>
            <TextInput
              style={styles.input}
              placeholder={t("events.event_title_placeholder", "VD: Siêu Tiệc Cuối Tuần - Giảm 50%")}
              placeholderTextColor="#9CA3AF"
              value={title}
              onChangeText={setTitle}
            />
          </View>

          {/* Mô tả */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t("events.event_desc_label", "Mô tả sự kiện")}</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder={t("events.event_desc_placeholder", "Nhập thông tin chi tiết về chương trình ưu đãi...")}
              placeholderTextColor="#9CA3AF"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
            />
          </View>

          {/* Trạng thái hoạt động */}
          <View style={styles.switchRow}>
            <View style={styles.switchTextCol}>
              <Text style={[styles.label, { marginBottom: 2 }]}>{t("events.activate_event", "Kích hoạt sự kiện")}</Text>
              <Text style={{ fontSize: 12, color: "#6B7280" }}>
                {t("events.activate_event_desc", "Bật để sự kiện tự động áp dụng khi đến thời gian")}
              </Text>
            </View>
            <Switch
              value={isActive}
              onValueChange={setIsActive}
              trackColor={{ false: "#D1D5DB", true: "#A7F3D0" }}
              thumbColor={isActive ? "#00b0b9" : "#9CA3AF"}
              style={{ flexShrink: 0 }}
            />
          </View>
        </View>

        {/* Section 2: Banner sự kiện */}
        <View style={styles.cardSection}>
          <Text style={styles.sectionTitle}>{t("events.banner_image", "Ảnh Banner")}</Text>

          {displayBannerUri ? (
            <View style={styles.bannerPreviewWrapper}>
              <Image source={{ uri: displayBannerUri }} style={styles.bannerPreview} />
              <TouchableOpacity
                style={styles.changeBannerBtn}
                onPress={() => setIsImagePickerModalVisible(true)}
              >
                <PhotoIcon size={16} color="#FFFFFF" />
                <Text style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "600" }}>{t("common.edit", "Thay đổi")}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.uploadPlaceholder}
              onPress={() => setIsImagePickerModalVisible(true)}
            >
              <PhotoIcon size={44} color="#9CA3AF" />
              <Text style={styles.uploadPlaceholderText}>{t("events.choose_banner", "Chọn ảnh banner cho sự kiện")}</Text>
              <Text style={styles.uploadPlaceholderSub}>{t("events.ratio_hint", "Khuyên dùng tỉ lệ 16:9 (ngang)")}</Text>
            </TouchableOpacity>
          )}

          {/* Hoặc nhập URL trực tiếp */}
          <View style={{ marginTop: 12 }}>
            <Text style={[styles.label, { fontSize: 12 }]}>{t("events.or_paste_url", "Hoặc dán URL ảnh trực tiếp:")}</Text>
            <TextInput
              style={[styles.input, { height: 40, fontSize: 13 }]}
              placeholder="https://example.com/banner.jpg"
              placeholderTextColor="#9CA3AF"
              value={bannerUrl}
              onChangeText={(text) => {
                setBannerUrl(text);
                setLocalImageUri(null);
              }}
            />
          </View>
        </View>

        {/* Section 3: Thời gian áp dụng */}
        <View style={styles.cardSection}>
          <Text style={styles.sectionTitle}>{t("events.time_range", "Thời gian áp dụng")}</Text>

          {/* Preset buttons */}
          <View style={styles.presetContainer}>
            <Text style={styles.presetHintText}>{t("events.preset_hint", "Gợi ý:")}</Text>
            {[
              { label: t("events.preset_today", "Hôm nay"), days: 1 },
              { label: t("events.preset_3days", "3 ngày"), days: 3 },
              { label: t("events.preset_7days", "7 ngày"), days: 7 },
              { label: t("events.preset_14days", "14 ngày"), days: 14 },
            ].map((p) => (
              <TouchableOpacity
                key={p.days}
                style={styles.presetBtn}
                onPress={() => applyPresetDays(p.days)}
                activeOpacity={0.7}
              >
                <Text style={styles.presetBtnText}>{p.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Start Date */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              {t("events.start_time", "Bắt đầu (YYYY-MM-DD HH:mm)")} <Text style={{ color: "#EF4444" }}>*</Text>
            </Text>
            <View style={styles.inputWithIcon}>
              <CalendarDaysIcon size={20} color="#6B7280" />
              <TextInput
                style={styles.inputInner}
                placeholder="2026-09-03 18:00"
                placeholderTextColor="#9CA3AF"
                value={startDateStr}
                onChangeText={setStartDateStr}
              />
            </View>
          </View>

          {/* End Date */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              {t("events.end_time", "Kết thúc (YYYY-MM-DD HH:mm)")} <Text style={{ color: "#EF4444" }}>*</Text>
            </Text>
            <View style={styles.inputWithIcon}>
              <CalendarDaysIcon size={20} color="#6B7280" />
              <TextInput
                style={styles.inputInner}
                placeholder="2026-09-10 23:59"
                placeholderTextColor="#9CA3AF"
                value={endDateStr}
                onChangeText={setEndDateStr}
              />
            </View>
          </View>
        </View>

        {/* Section 4: Món ăn & Mức giảm giá */}
        <View style={styles.cardSection}>
          <View style={styles.sectionHeaderRow}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={[styles.sectionTitle, { marginBottom: 2 }]}>{t("events.participating_foods", "Món ăn tham gia sự kiện")}</Text>
              <Text style={{ fontSize: 12, color: "#6B7280" }}>
                {t("events.selected_count", { count: selectedProducts.length, defaultValue: `Đã chọn: ${selectedProducts.length} món ăn` })}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.selectProductBtn}
              onPress={() => setIsProductsModalVisible(true)}
              activeOpacity={0.8}
            >
              <PlusIcon size={16} color="#FFFFFF" strokeWidth={2.5} />
              <Text style={styles.selectProductBtnText}>{t("events.select_foods_btn", "Chọn món")}</Text>
            </TouchableOpacity>
          </View>

          {/* Thanh đặt % hàng loạt */}
          {selectedProducts.length > 0 && (
            <View style={styles.bulkDiscountBox}>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={{ fontSize: 12, fontWeight: "600", color: "#374151" }}>
                  {t("events.bulk_discount_label", "Áp dụng % giảm giá cho tất cả:")}
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
                  <TextInput
                    style={styles.bulkInput}
                    keyboardType="number-pad"
                    maxLength={3}
                    selectTextOnFocus={true}
                    value={bulkDiscount}
                    onChangeText={(val) => {
                      const clean = val.replace(/[^0-9]/g, "");
                      if (clean === "") {
                        setBulkDiscount("");
                      } else {
                        const n = parseInt(clean, 10);
                        setBulkDiscount(n > 100 ? "100" : String(n));
                      }
                    }}
                    placeholder="20"
                    placeholderTextColor="#9CA3AF"
                  />
                  <Text style={{ marginLeft: 4, fontWeight: "600", color: "#374151" }}>%</Text>
                </View>
              </View>

              <TouchableOpacity style={styles.bulkApplyBtn} onPress={handleApplyBulkDiscount} activeOpacity={0.8}>
                <Text style={styles.bulkApplyBtnText}>{t("events.bulk_apply_btn", "Áp dụng hết")}</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Danh sách món ăn đã chọn */}
          {selectedProducts.length === 0 ? (
            <View style={styles.emptySelectedContainer}>
              <TagIcon size={32} color="#CBD5E1" />
              <Text style={styles.emptySelectedText}>{t("events.no_foods_selected", "Chưa có món ăn nào được chọn")}</Text>
              <TouchableOpacity
                style={styles.addFoodLinkBtn}
                onPress={() => setIsProductsModalVisible(true)}
              >
                <Text style={styles.addFoodLinkText}>{t("events.click_to_select_foods", "+ Bấm để chọn món ăn tham gia")}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ marginTop: 12, gap: 10 }}>
              {selectedProducts.map((item) => {
                const originalPrice = item.price || 0;
                const percent = Number(item.event_discount_percent) || 0;
                const discountedPrice = Math.round(originalPrice * (1 - percent / 100));

                return (
                  <View key={item.product_id} style={styles.selectedProductCard}>
                    <Image
                      source={{
                        uri: item.image_url || "https://via.placeholder.com/80",
                      }}
                      style={styles.productThumb}
                    />

                    <View style={{ flex: 1, marginLeft: 10, marginRight: 8 }}>
                      <Text style={styles.productName} numberOfLines={1}>
                        {item.name}
                      </Text>

                      {/* Giá gốc vs Giá sau giảm */}
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <Text style={styles.origPriceText}>
                          {originalPrice.toLocaleString()} {t("common.currency", "đ")}
                        </Text>
                        <Text style={styles.discountedPriceText}>
                          {discountedPrice.toLocaleString()} {t("common.currency", "đ")}
                        </Text>
                      </View>

                      {/* Input % giảm */}
                      <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
                        <Text style={{ fontSize: 12, color: "#6B7280", marginRight: 4 }}>
                          {t("events.discount_label", "Giảm:")}
                        </Text>
                        <TextInput
                          style={styles.discountInput}
                          keyboardType="number-pad"
                          maxLength={3}
                          selectTextOnFocus={true}
                          value={String(item.event_discount_percent ?? "")}
                          onChangeText={(val) =>
                            handleUpdateProductDiscount(item.product_id, val)
                          }
                          placeholder="0"
                          placeholderTextColor="#9CA3AF"
                        />
                        <Text style={{ fontSize: 12, fontWeight: "600", marginLeft: 2 }}>%</Text>
                      </View>
                    </View>

                    {/* Nút xóa khỏi danh sách */}
                    <TouchableOpacity
                      style={styles.removeProductBtn}
                      onPress={() => handleRemoveSelectedProduct(item.product_id)}
                      activeOpacity={0.7}
                    >
                      <TrashIcon size={18} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Nút Lưu / Cập nhật */}
        <TouchableOpacity
          style={[styles.submitButton, isSubmitting && { opacity: 0.7 }]}
          activeOpacity={0.85}
          onPress={handleSubmit}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitButtonText}>
              {isEdit ? t("events.update_event_btn", "Cập nhật sự kiện") : t("events.save_event_btn", "Lưu sự kiện")}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Modal Chọn Phương Thức Ảnh */}
      <Modal
        visible={isImagePickerModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsImagePickerModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setIsImagePickerModalVisible(false)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{t("events.choose_banner_source", "Chọn ảnh banner")}</Text>
            <TouchableOpacity style={styles.modalOption} onPress={handleTakePhoto}>
              <Text style={styles.modalOptionText}>{t("profile.take_photo", "Chụp ảnh mới")}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalOption} onPress={handleChooseLibrary}>
              <Text style={styles.modalOptionText}>{t("profile.choose_from_library", "Chọn từ thư viện ảnh")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalOption, { borderBottomWidth: 0 }]}
              onPress={() => setIsImagePickerModalVisible(false)}
            >
              <Text style={[styles.modalOptionText, { color: "#EF4444" }]}>{t("common.cancel", "Hủy")}</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Modal Chọn Món Ăn Tham Gia */}
      <Modal
        visible={isProductsModalVisible}
        animationType="slide"
        onRequestClose={() => setIsProductsModalVisible(false)}
      >
        <SafeAreaView style={styles.productsModalWrapper} edges={["top", "bottom"]}>
          <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
          <View style={styles.productsModalHeader}>
            <Text style={[styles.productsModalTitle, { flex: 1, marginRight: 12 }]} numberOfLines={1}>
              {t("events.select_foods_modal_title", "Chọn món ăn cho sự kiện")}
            </Text>
            <TouchableOpacity onPress={() => setIsProductsModalVisible(false)} style={{ flexShrink: 0 }}>
              <XMarkIcon size={24} color="#111827" />
            </TouchableOpacity>
          </View>

          {/* Ô tìm kiếm */}
          <View style={styles.modalSearchBox}>
            <MagnifyingGlassIcon size={18} color="#9CA3AF" />
            <TextInput
              style={styles.modalSearchInput}
              placeholder={t("events.search_foods_placeholder", "Tìm theo tên món ăn...")}
              placeholderTextColor="#9CA3AF"
              value={productSearch}
              onChangeText={setProductSearch}
            />
          </View>

          {/* Danh sách món ăn */}
          {loadingProducts ? (
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
              <ActivityIndicator size="large" color="#00b0b9" />
              <Text style={{ marginTop: 8, color: "#6B7280" }}>{t("events.loading_foods", "Đang tải danh sách món...")}</Text>
            </View>
          ) : (
            <ScrollView
              style={{ flex: 1, paddingHorizontal: 16 }}
              contentContainerStyle={{ paddingTop: 6, paddingBottom: 16 }}
              showsVerticalScrollIndicator={false}
            >
              {filteredModalProducts.map((product) => {
                const isSelected = selectedProducts.some((p) => p.product_id === product._id);
                return (
                  <TouchableOpacity
                    key={product._id}
                    style={[
                      styles.productPickerRow,
                      isSelected && styles.productPickerRowSelected,
                    ]}
                    activeOpacity={0.7}
                    onPress={() => handleToggleProductSelection(product)}
                  >
                    <Image
                      source={{
                        uri: product.image_url || "https://via.placeholder.com/80",
                      }}
                      style={styles.pickerThumb}
                    />
                    <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
                      <Text
                        style={[styles.pickerName, isSelected && styles.pickerNameSelected]}
                        numberOfLines={1}
                      >
                        {product.name}
                      </Text>
                      <Text style={[styles.pickerPrice, isSelected && styles.pickerPriceSelected]}>
                        {product.price ? product.price.toLocaleString() : 0} {t("common.currency", "đ")}
                      </Text>
                    </View>

                    {isSelected ? (
                      <CheckCircleIcon size={24} color="#00b0b9" style={{ flexShrink: 0 }} />
                    ) : (
                      <View style={[styles.uncheckCircle, { flexShrink: 0 }]} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* Nút Xong */}
          <View style={styles.modalBottomBar}>
            <Text style={{ fontSize: 14, color: "#4B5563", flex: 1, marginRight: 8 }} numberOfLines={1}>
              {t("events.selected_count", { count: selectedProducts.length, defaultValue: `Đã chọn: ${selectedProducts.length} món ăn` })}
            </Text>
            <TouchableOpacity
              style={styles.doneBtn}
              onPress={() => setIsProductsModalVisible(false)}
            >
              <Text style={styles.doneBtnText}>{t("events.confirm_selection", "Xác nhận")}</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
  },
  headerSubtitle: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 4,
  },
  cardSection: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 12,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  inputGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
    color: "#111827",
    backgroundColor: "#F9FAFB",
  },
  textArea: {
    height: 75,
    paddingTop: 10,
    textAlignVertical: "top",
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 4,
  },
  switchTextCol: {
    flex: 1,
    marginRight: 12,
  },
  bannerPreviewWrapper: {
    position: "relative",
    borderRadius: 12,
    overflow: "hidden",
  },
  bannerPreview: {
    width: "100%",
    height: 160,
    borderRadius: 12,
  },
  changeBannerBtn: {
    position: "absolute",
    bottom: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    gap: 4,
  },
  uploadPlaceholder: {
    height: 140,
    borderWidth: 1.5,
    borderColor: "#D1D5DB",
    borderStyle: "dashed",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
  },
  uploadPlaceholderText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#4B5563",
    marginTop: 6,
  },
  uploadPlaceholderSub: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 2,
  },
  presetContainer: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    marginBottom: 12,
    rowGap: 8,
    columnGap: 6,
  },
  presetHintText: {
    fontSize: 12,
    color: "#6B7280",
    marginRight: 4,
    marginBottom: 4,
    alignSelf: "center",
  },
  presetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: "#E6F7F8",
    borderRadius: 12,
    marginRight: 4,
    marginBottom: 4,
  },
  presetBtnText: {
    fontSize: 12,
    color: "#00b0b9",
    fontWeight: "600",
  },
  inputWithIcon: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    backgroundColor: "#F9FAFB",
  },
  inputInner: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: "#111827",
  },
  selectProductBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#00b0b9",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 4,
    flexShrink: 0,
  },
  selectProductBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
  },
  bulkDiscountBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0FDFA",
    borderWidth: 1,
    borderColor: "#CCFBF1",
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    marginBottom: 6,
  },
  bulkInput: {
    borderWidth: 1.5,
    borderColor: "#0D9488",
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
    width: 60,
    height: 38,
    textAlign: "center",
    fontSize: 15,
    fontWeight: "700",
    color: "#0D9488",
    paddingVertical: 0,
    paddingHorizontal: 6,
    includeFontPadding: false,
  },
  bulkApplyBtn: {
    backgroundColor: "#0D9488",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    flexShrink: 0,
  },
  bulkApplyBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
  emptySelectedContainer: {
    paddingVertical: 24,
    alignItems: "center",
  },
  emptySelectedText: {
    fontSize: 13,
    color: "#9CA3AF",
    marginTop: 6,
  },
  addFoodLinkBtn: {
    marginTop: 8,
  },
  addFoodLinkText: {
    color: "#00b0b9",
    fontSize: 13,
    fontWeight: "600",
  },
  selectedProductCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#F3F4F6",
  },
  productThumb: {
    width: 55,
    height: 55,
    borderRadius: 8,
    flexShrink: 0,
  },
  productName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
  },
  origPriceText: {
    fontSize: 12,
    color: "#9CA3AF",
    textDecorationLine: "line-through",
  },
  discountedPriceText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#00b0b9",
  },
  discountInput: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 6,
    backgroundColor: "#FFFFFF",
    width: 50,
    height: 32,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "700",
    color: "#111827",
    paddingVertical: 0,
    paddingHorizontal: 4,
    includeFontPadding: false,
  },
  removeProductBtn: {
    padding: 8,
    flexShrink: 0,
  },
  submitButton: {
    backgroundColor: "#00b0b9",
    borderRadius: 12,
    height: 50,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 20,
    ...Platform.select({
      ios: {
        shadowColor: "#00b0b9",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalContent: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    width: "100%",
    maxWidth: 320,
    overflow: "hidden",
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    color: "#111827",
  },
  modalOption: {
    paddingVertical: 14,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  modalOptionText: {
    fontSize: 15,
    color: "#00b0b9",
    fontWeight: "500",
  },
  productsModalWrapper: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  productsModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  productsModalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
  modalSearchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    marginHorizontal: 16,
    marginVertical: 10,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
  },
  modalSearchInput: {
    flex: 1,
    marginLeft: 6,
    fontSize: 14,
    color: "#111827",
  },
  productPickerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#F3F4F6",
  },
  productPickerRowSelected: {
    backgroundColor: "#F0FDFA",
    borderColor: "#00b0b9",
    borderWidth: 1.5,
    ...Platform.select({
      ios: {
        shadowColor: "#00b0b9",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  pickerThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    flexShrink: 0,
  },
  pickerName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
  },
  pickerNameSelected: {
    color: "#0F766E",
    fontWeight: "700",
  },
  pickerPrice: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
  },
  pickerPriceSelected: {
    color: "#00b0b9",
    fontWeight: "600",
  },
  uncheckCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: "#D1D5DB",
    backgroundColor: "#FFFFFF",
  },
  modalBottomBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    backgroundColor: "#FFFFFF",
  },
  doneBtn: {
    backgroundColor: "#00b0b9",
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 8,
    flexShrink: 0,
  },
  doneBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
