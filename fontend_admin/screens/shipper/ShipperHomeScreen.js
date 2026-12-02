import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  Image,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Linking,
  StyleSheet,
  Platform,
  Modal,
  AppState,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../context/AuthContext";
import { API_BASE_URL } from "../../config/api";
import {
  TruckIcon,
  PhoneIcon,
  MapPinIcon,
  CheckCircleIcon,
  BuildingStorefrontIcon,
  DocumentTextIcon,
  CameraIcon,
  PhotoIcon,
} from "react-native-heroicons/outline";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import io from "socket.io-client";
import { useTranslation } from "react-i18next";
import { registerForPushNotificationsAsync } from "../../utils/notifications";

export default function ShipperHomeScreen({ navigation }) {
  const { t } = useTranslation();
  const { rfToken, userToken, userInfo } = useAuth();
  const token = rfToken || userToken;

  useEffect(() => {
    if (token) {
      registerForPushNotificationsAsync(userToken, rfToken);
    }
  }, [token, userToken, rfToken]);

  const [activeTab, setActiveTab] = useState("delivering"); // 'available' | 'delivering'
  const [availableOrders, setAvailableOrders] = useState([]);
  const [myOrders, setMyOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [completingOrderId, setCompletingOrderId] = useState(null);
  const [deliveryImage, setDeliveryImage] = useState(null);
  const [isCompleting, setIsCompleting] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [hasLocationPermission, setHasLocationPermission] = useState(null);
  const lastLocationRef = useRef(null);
  const activeIntervalsRef = useRef({});
  const socketRef = useRef(null);
  const [, setTick] = useState(0);

  // Kiểm tra quyền vị trí
  const checkLocationPermission = useCallback(async () => {
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      const granted = status === "granted";
      setHasLocationPermission(granted);
      return granted;
    } catch (err) {
      console.log("Lỗi kiểm tra quyền GPS shipper:", err);
      return false;
    }
  }, []);

  // Yêu cầu cấp quyền vị trí, nếu từ chối sẽ hiển thị popup mở Cài đặt
  const requestLocationPermission = async () => {
    try {
      let { status } = await Location.getForegroundPermissionsAsync();
      if (status !== "granted") {
        const req = await Location.requestForegroundPermissionsAsync();
        status = req.status;
      }
      const granted = status === "granted";
      setHasLocationPermission(granted);
      if (!granted) {
        Alert.alert(
          t("shipper.location_permission_required_title", "Cần cấp quyền vị trí"),
          t(
            "shipper.location_permission_required_msg",
            "Bạn phải cấp quyền truy cập vị trí (GPS) để có thể nhận đơn và chia sẻ lộ trình cho khách hàng."
          ),
          [
            { text: t("common.cancel", "Hủy"), style: "cancel" },
            {
              text: t("shipper.open_settings", "Mở cài đặt"),
              onPress: () => Linking.openSettings(),
            },
          ]
        );
      }
      return granted;
    } catch (err) {
      console.log("Lỗi xin quyền vị trí:", err);
      return false;
    }
  };

  // Kiểm tra quyền khi khởi động và tự động kiểm tra lại khi Shipper quay lại app từ màn Cài đặt
  useEffect(() => {
    checkLocationPermission();

    const subscription = AppState.addEventListener("change", (nextAppState) => {
      if (nextAppState === "active") {
        checkLocationPermission();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [checkLocationPermission]);

  useEffect(() => {
    socketRef.current = io(API_BASE_URL, { transports: ["websocket", "polling"] });

    // Lắng nghe khi quán phân công / đẩy đơn cho shipper này
    socketRef.current.on("order_assigned", (data) => {
      const myId = userInfo?._id || userInfo?.id;
      if (!data?.shipperId || !myId || String(data.shipperId) === String(myId)) {
        fetchData();
        Alert.alert(
          t("shipper.new_order_alert_title", "Đơn hàng mới từ Quán! 🛵"),
          t("shipper.new_order_alert_body", "Quán vừa đẩy đơn hàng mới cho bạn. Hãy vào tab 'Đơn Quán Giao' để xác nhận và nhận món nhé!")
        );
      }
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [token, userInfo]);

  // Helper format giờ an toàn trên mọi thiết bị
  const formatTime = (dateStr) => {
    if (!dateStr) return "--:--";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return "--:--";
      const hours = String(d.getHours()).padStart(2, "0");
      const minutes = String(d.getMinutes()).padStart(2, "0");
      return `${hours}:${minutes}`;
    } catch (e) {
      return "--:--";
    }
  };

  // Helper format tiền an toàn
  const formatCurrency = (val) => {
    const num = Number(val || 0);
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " " + t("common.currency", "đ");
  };

  // Tải đơn hàng
  const fetchData = async () => {
    if (!token) return;
    try {
      setLoading(true);
      // 1. Tải đơn sẵn sàng nhận (được quán chuẩn bị xong)
      const resAvail = await fetch(`${API_BASE_URL}/shipper/available`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resAvail.ok) {
        const dataAvail = await resAvail.json();
        setAvailableOrders(Array.isArray(dataAvail) ? dataAvail : []);
      }

      // 2. Tải đơn đang giao của tôi
      const resMy = await fetch(`${API_BASE_URL}/shipper/my-orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resMy.ok) {
        const dataMy = await resMy.json();
        setMyOrders(Array.isArray(dataMy) ? dataMy : []);
      }
    } catch (e) {
      console.error("Lỗi fetch đơn shipper:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
    return () => {
      Object.values(activeIntervalsRef.current).forEach((interval) => clearInterval(interval));
      activeIntervalsRef.current = {};
    };
  }, [token]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  // Nhận đơn hàng từ quán
  const handleAcceptOrder = async (orderId) => {
    // 1. Chặn nhận đơn nếu chưa cấp quyền vị trí
    let hasPermission = hasLocationPermission;
    if (hasPermission !== true) {
      hasPermission = await requestLocationPermission();
      if (!hasPermission) {
        return;
      }
    }

    try {
      const res = await fetch(`${API_BASE_URL}/shipper/accept/${orderId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert(t("common.error", "Lỗi"), data.message || t("shipper.cannot_accept", "Không thể nhận đơn"));
        return;
      }
      Alert.alert(
        t("shipper.accept_success_title", "Nhận đơn thành công! 🎉"),
        t("shipper.accept_success_body", "Bạn đã nhận đơn hàng. Hãy đến bếp lấy món và bắt đầu đi giao nhé!")
      );
      setActiveTab("delivering");
      fetchData();
    } catch (error) {
      Alert.alert(t("common.error", "Lỗi"), t("common.network_error", "Không thể kết nối đến máy chủ"));
    }
  };

  // Mở modal xác nhận hoàn tất đơn hàng
  const handleCompleteOrder = (orderId) => {
    setDeliveryImage(null);
    setCompletingOrderId(orderId);
  };

  const handleCloseModal = () => {
    if (!isCompleting) {
      setCompletingOrderId(null);
      setDeliveryImage(null);
    }
  };

  const handleTakePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          t("shipper.permission_title", "Quyền truy cập"),
          t("shipper.camera_permission_msg", "Ứng dụng cần quyền sử dụng máy ảnh để chụp ảnh xác nhận đã giao hàng.")
        );
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 0.7,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setDeliveryImage(result.assets[0].uri);
      }
    } catch (e) {
      console.error("Lỗi chụp ảnh:", e);
      Alert.alert(t("common.error", "Lỗi"), t("shipper.camera_error", "Không thể mở máy ảnh."));
    }
  };

  const handlePickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          t("shipper.permission_title", "Quyền truy cập"),
          t("shipper.library_permission_msg", "Ứng dụng cần quyền truy cập thư viện ảnh.")
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 0.7,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setDeliveryImage(result.assets[0].uri);
      }
    } catch (e) {
      console.error("Lỗi chọn ảnh:", e);
      Alert.alert(t("common.error", "Lỗi"), t("shipper.library_error", "Không thể mở thư viện ảnh."));
    }
  };

  const confirmCompleteOrder = async (orderId) => {
    if (!orderId) return;
    setIsCompleting(true);
    if (activeIntervalsRef.current[orderId]) {
      clearInterval(activeIntervalsRef.current[orderId]);
      delete activeIntervalsRef.current[orderId];
    }

    try {
      let finalImageUrl = null;
      if (deliveryImage) {
        setIsUploadingPhoto(true);
        const formData = new FormData();
        const filename = deliveryImage.split("/").pop() || "delivery_proof.jpg";
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : `image/jpeg`;

        formData.append("image", {
          uri: deliveryImage,
          name: filename,
          type: type,
        });

        const uploadRes = await fetch(`${API_BASE_URL}/api/upload`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        });

        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          finalImageUrl = uploadData.imageUrl;
        }
      }

      const res = await fetch(`${API_BASE_URL}/shipper/complete/${orderId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          delivery_proof_image: finalImageUrl,
        }),
      });
      if (res.ok) {
        setCompletingOrderId(null);
        setDeliveryImage(null);
        Alert.alert(
          t("common.success", "Thành công"),
          t("shipper.complete_success_msg", "Đơn hàng đã hoàn thành xuất sắc. Doanh thu và ảnh xác nhận đã được ghi nhận!")
        );
        fetchData();
      } else {
        const err = await res.json();
        Alert.alert(t("common.error", "Lỗi"), err.message || t("shipper.cannot_complete", "Không thể hoàn thành đơn"));
      }
    } catch (e) {
      console.error("Lỗi hoàn thành đơn:", e);
      Alert.alert(t("common.error", "Lỗi"), t("shipper.complete_error", "Có lỗi xảy ra khi cập nhật đơn"));
    } finally {
      setIsCompleting(false);
      setIsUploadingPhoto(false);
    }
  };

  // Che giấu 4 số giữa của SĐT khách hàng (PII Masking)
  const maskPhoneNumber = (phone) => {
    if (!phone || typeof phone !== "string") return "";
    return phone.trim().replace(/(\d{3})\d{4}(\d{2,4})/, "$1****$2");
  };

  // Gọi điện cho khách hàng
  const handleCallCustomer = (phone) => {
    if (!phone || String(phone).includes("*")) {
      Alert.alert(
        t("common.alert", "Thông báo"),
        t("shipper.phone_masked_notice", "Số điện thoại khách hàng đã được ẩn bảo mật (PII Masking) khi chưa ở trạng thái đang giao!")
      );
      return;
    }
    Linking.openURL(`tel:${phone}`);
  };

  // Gọi điện cho Quán
  const handleCallStore = (phone) => {
    const storePhone = phone || "0988888888";
    Linking.openURL(`tel:${storePhone}`);
  };

  // Mở Google Maps chỉ đường
  const handleOpenMap = (address) => {
    if (!address) return;
    const url = Platform.select({
      ios: `maps:0,0?q=${encodeURIComponent(address)}`,
      android: `geo:0,0?q=${encodeURIComponent(address)}`,
    });
    Linking.openURL(url).catch(() => {
      Linking.openURL(
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
      );
    });
  };

  // Tính góc xoay giữa 2 toạ độ
  const getHeading = (lat1, lon1, lat2, lon2) => {
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const y = Math.sin(dLon) * Math.cos((lat2 * Math.PI) / 180);
    const x =
      Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
      Math.sin((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.cos(dLon);
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  };

  // Tự động phát toạ độ GPS cho đơn hàng đang giao (Chỉ phát toạ độ GPS thực tế từ máy, không fake toạ độ)
  const startTrackingForOrder = useCallback(async (order) => {
    if (!order?._id || activeIntervalsRef.current[order._id]) return;

    // Yêu cầu quyền vị trí thiết bị nếu chưa có
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setHasLocationPermission(status === "granted");
    } catch (e) {
      console.log("GPS permission check error:", e);
    }

    activeIntervalsRef.current[order._id] = setInterval(async () => {
      // Đọc toạ độ GPS thực tế từ cảm biến phần cứng của thiết bị
      try {
        const deviceLocation = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (deviceLocation && deviceLocation.coords) {
          const currentLat = deviceLocation.coords.latitude;
          const currentLng = deviceLocation.coords.longitude;
          let heading = 0;

          if (typeof deviceLocation.coords.heading === "number" && deviceLocation.coords.heading >= 0) {
            heading = deviceLocation.coords.heading;
          } else if (lastLocationRef.current) {
            heading = getHeading(
              lastLocationRef.current.latitude,
              lastLocationRef.current.longitude,
              currentLat,
              currentLng
            );
          }
          lastLocationRef.current = { latitude: currentLat, longitude: currentLng };

          if (socketRef.current) {
            // Bắn toạ độ GPS thực tế của máy qua Socket.IO
            socketRef.current.emit("shipper_location", {
              orderId: order._id,
              latitude: currentLat,
              longitude: currentLng,
              heading,
              isRealGps: true,
            });
          }
        }
      } catch (gpsError) {
        // Nếu không lấy được GPS máy, tuyệt đối không fake toạ độ ảo làm sai lệch cơ sở dữ liệu
      }
    }, 10000);
    setTick((t) => t + 1);
  }, [token]);

  // Tự động kích hoạt GPS phát vị trí cho mọi đơn hàng đang giao
  useEffect(() => {
    const deliveringOrders = myOrders.filter((o) => o.status === "delivering");
    deliveringOrders.forEach((order) => {
      startTrackingForOrder(order);
    });

    const deliveringIds = new Set(deliveringOrders.map((o) => o._id));
    Object.keys(activeIntervalsRef.current).forEach((orderId) => {
      if (!deliveringIds.has(orderId)) {
        clearInterval(activeIntervalsRef.current[orderId]);
        delete activeIntervalsRef.current[orderId];
      }
    });
  }, [myOrders, startTrackingForOrder]);

  // Render từng thẻ đơn
  const renderOrderItem = ({ item }) => {
    const isDelivering = item.status === "delivering";
    const orderShortId = String(item._id || "").slice(-6).toUpperCase();

    return (
      <View style={styles.orderCard}>
        {/* Header thẻ đơn */}
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View style={styles.truckIconBadge}>
              <TruckIcon size={20} color="#00b0b9" />
            </View>
            <View style={styles.orderIdCol}>
              <Text style={styles.orderIdText}>{t("admin.order_number", { id: orderShortId, defaultValue: `Đơn #${orderShortId}` })}</Text>
              <Text style={styles.orderTimeText}>{formatTime(item.createdAt)}</Text>
            </View>
          </View>

          <View
            style={[
              styles.statusBadge,
              isDelivering ? styles.statusBadgeDelivering : styles.statusBadgeAvailable,
            ]}
          >
            <Text
              style={[
                styles.statusBadgeText,
                isDelivering ? styles.statusTextDelivering : styles.statusTextAvailable,
              ]}
              numberOfLines={1}
            >
              {isDelivering ? t("shipper.status_delivering_badge", "ĐANG GIAO HÀNG") : t("shipper.status_available_badge", "ĐƠN QUÁN GIAO • CHỜ NHẬN")}
            </Text>
          </View>
        </View>

        {/* Lộ trình Giao Nhận của Quán */}
        <View style={styles.routeSection}>
          <View style={styles.routeContainer}>
            {/* Điểm 1: Bếp Quán */}
            <View style={styles.routePointRow}>
              <View style={[styles.routeIconWrapper, { backgroundColor: "#ECFDF5" }]}>
                <BuildingStorefrontIcon size={13} color="#059669" />
              </View>
              <View style={styles.routePointTextCol}>
                <Text style={styles.storeNameText}>
                  {t("shipper.pickup_at_kitchen", "LẤY TẠI BẾP")}: {item.store_location?.name || t("shipper.store_kitchen_default", "Bếp Quán Ăn")}
                </Text>
                <Text style={styles.storeAddressText}>
                  {item.store_location?.address || t("shipper.store_address_default", "Địa chỉ đăng ký của Quán")}
                </Text>
              </View>
            </View>

            {/* Dấu nối lộ trình */}
            <View style={styles.routeConnector} />

            {/* Điểm 2: Khách Hàng */}
            <View style={styles.routePointRow}>
              <View style={[styles.routeIconWrapper, { backgroundColor: "#FEF2F2" }]}>
                <MapPinIcon size={13} color="#EF4444" />
              </View>
              <View style={styles.routePointTextCol}>
                <Text style={styles.customerNameText}>
                  {t("shipper.deliver_to_customer", "GIAO ĐẾN KHÁCH")}: {item.user_id?.name || t("admin.customer", "Khách hàng")}
                  {item.user_id?.phone ? ` (${maskPhoneNumber(item.user_id.phone)})` : ""}
                </Text>
                <Text style={styles.customerAddressText}>
                  {item.shipping_address || t("shipper.customer_address_default", "Địa chỉ khách hàng")}
                </Text>
              </View>
            </View>
          </View>

          {item.note ? (
            <View style={styles.noteBox}>
              <DocumentTextIcon size={14} color="#0D9488" style={{ marginRight: 6 }} />
              <Text style={styles.noteText}>{t("admin.note", "Ghi chú")}: {item.note}</Text>
            </View>
          ) : null}

          {/* Danh sách món ăn */}
          <View style={styles.itemsBox}>
            <Text style={styles.itemsBoxTitle}>{t("shipper.items_to_pickup", "MÓN ĂN CẦN LẤY TỪ BẾP:")}</Text>
            {Array.isArray(item.items) &&
              item.items.map((it, idx) => {
                const foodName = it?.food_id?.name || it?.name || t("admin.food", "Món ăn");
                const qty = it?.quantity || 1;
                return (
                  <Text key={idx} style={styles.foodItemText}>
                    • {foodName} × {qty}
                  </Text>
                );
              })}
          </View>
        </View>

        {/* Tổng tiền thu COD */}
        <View style={styles.codRow}>
          <Text style={styles.codLabel}>{t("shipper.cod_label", "Tiền thu hộ khách (COD):")}</Text>
          <Text style={styles.codAmount}>{formatCurrency(item.total_amount)}</Text>
        </View>

        {/* Hành động */}
        {isDelivering ? (
          <View style={styles.actionCol}>
            {/* Hàng nút Gọi Khách, Gọi Quán, Chỉ Đường */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[styles.smallActionBtn, styles.callCustomerBtn]}
                onPress={() => handleCallCustomer(item.user_id?.phone)}
                activeOpacity={0.7}
              >
                <PhoneIcon size={15} color="#059669" />
                <Text style={styles.callCustomerText} numberOfLines={1} adjustsFontSizeToFit>{t("shipper.call_customer", "Gọi Khách")}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.smallActionBtn, styles.callStoreBtn]}
                onPress={() => handleCallStore(item.store_location?.phone)}
                activeOpacity={0.7}
              >
                <BuildingStorefrontIcon size={15} color="#D97706" />
                <Text style={styles.callStoreText} numberOfLines={1} adjustsFontSizeToFit>{t("shipper.call_store", "Gọi Quán")}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.smallActionBtn, styles.mapBtn]}
                onPress={() => navigation.navigate("ShipperMap", { item })}
                activeOpacity={0.7}
              >
                <MapPinIcon size={15} color="#2563EB" />
                <Text style={styles.mapText} numberOfLines={1} adjustsFontSizeToFit>{t("shipper.open_map", "Mở bản đồ")}</Text>
              </TouchableOpacity>
            </View>

            {/* Trạng thái GPS tự động & Bắt buộc */}
            <View style={styles.autoGpsStatusBox}>
              <View style={styles.pulseGreenCircleSmall} />
              <Ionicons name="navigate-circle" size={15} color="#059669" style={{ marginRight: 4 }} />
              <Text style={styles.autoGpsStatusText}>
                {t("shipper.gps_auto_status", "GPS tự động phát trực tiếp • Khách đang theo dõi vị trí xe")}
              </Text>
            </View>

            {/* Nút hoàn tất giao hàng */}
            <TouchableOpacity
              style={styles.completeOrderBtn}
              onPress={() => handleCompleteOrder(item._id)}
              activeOpacity={0.8}
            >
              <CheckCircleIcon size={18} color="#FFFFFF" />
              <Text style={styles.completeOrderText} numberOfLines={1}>
                {t("shipper.confirm_delivered_btn", "Đã Giao Hàng Thành Công")}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.acceptOrderWrap}>
            {hasLocationPermission !== true && (
              <TouchableOpacity
                style={styles.gpsDisabledHint}
                activeOpacity={0.8}
                onPress={requestLocationPermission}
              >
                <Ionicons name="warning-outline" size={14} color="#D97706" style={{ marginRight: 6, flexShrink: 0 }} />
                <Text style={styles.gpsDisabledHintText} numberOfLines={2}>
                  {t("shipper.enable_gps_to_accept_hint", "Cần cấp quyền GPS để nhận đơn hàng này")}
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[
                styles.acceptOrderBtn,
                hasLocationPermission !== true && styles.acceptOrderBtnDisabled,
              ]}
              onPress={() => handleAcceptOrder(item._id)}
              activeOpacity={0.8}
            >
              <TruckIcon size={18} color="#FFFFFF" />
              <Text style={styles.acceptOrderText} numberOfLines={1}>
                {hasLocationPermission !== true
                  ? t("shipper.enable_gps_to_accept_btn", "Bật GPS để nhận đơn")
                  : t("shipper.accept_and_deliver_btn", "Xác Nhận Nhận Đơn & Bắt Đầu Giao")}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  const displayingOrders =
    activeTab === "delivering"
      ? myOrders.filter((o) => o.status === "delivering")
      : availableOrders;

  const deliveringCount = myOrders.filter((o) => o.status === "delivering").length;
  const availableCount = availableOrders.length;

  return (
    <SafeAreaView edges={["top"]} style={styles.container}>
      {/* Header Shipper */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.headerProfileCol}>
            <View style={styles.badgeRow}>
              <View style={styles.greenDot} />
              <Text style={styles.roleSubtext}>{t("shipper.store_shippers_badge", "ĐỘI NGŨ SHIPPER CỦA QUÁN")}</Text>
            </View>
            <Text style={styles.userNameText} numberOfLines={1}>
              {userInfo?.name || t("shipper.default_driver_name", "Nhân viên giao hàng")}
            </Text>
          </View>
          <View style={[styles.ratingBadge, { flexDirection: "row", alignItems: "center" }]}>
            <Ionicons name="star" size={13} color="#f59e0b" style={{ marginRight: 3 }} />
            <Text style={styles.ratingText}>{userInfo?.rating || "5.0"}</Text>
          </View>
        </View>

        {/* Banner GPS bắt buộc tự động */}
        <View style={styles.gpsAutoBanner}>
          <View style={[styles.pulseGreenCircle, hasLocationPermission === false && { backgroundColor: "#f59e0b" }]} />
          <View style={{ flex: 1, marginLeft: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={styles.gpsAutoTitle} numberOfLines={1}>
                {t("shipper.gps_title", "GPS Trực Tuyến: Tự Động & Bắt Buộc")}
              </Text>
              {hasLocationPermission === true ? (
                <View style={styles.gpsBadgeReal}>
                  <Ionicons name="navigate-circle" size={12} color="#059669" style={{ marginRight: 2 }} />
                  <Text style={styles.gpsBadgeRealText}>{t("shipper.gps_on", "GPS: Bật")}</Text>
                </View>
              ) : hasLocationPermission === false ? (
                <TouchableOpacity
                  onPress={requestLocationPermission}
                  style={styles.gpsBadgeWarn}
                  activeOpacity={0.8}
                >
                  <Text style={styles.gpsBadgeWarnText}>{t("shipper.grant_gps", "Cấp quyền GPS")}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <Text style={styles.gpsAutoSub}>
              {deliveringCount > 0
                ? t("shipper.gps_sub_active", { count: deliveringCount, defaultValue: `Đang tự động phát vị trí xe theo thời gian thực cho ${deliveringCount} đơn hàng` })
                : t("shipper.gps_sub_idle", "Sẵn sàng tự động truyền vị trí xe ngay khi có đơn mới")}
            </Text>
          </View>
        </View>

        {/* Tab chuyển đổi */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[
              styles.tabButton,
              activeTab === "delivering" && styles.tabButtonActive,
            ]}
            onPress={() => setActiveTab("delivering")}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === "delivering" && styles.tabTextActive,
              ]}
            >
              {t("shipper.tab_delivering", { count: deliveringCount, defaultValue: `Đang Giao (${deliveringCount})` })}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tabButton,
              activeTab === "available" && styles.tabButtonActive,
            ]}
            onPress={() => setActiveTab("available")}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === "available" && styles.tabTextActive,
              ]}
            >
              {t("shipper.tab_available", { count: availableCount, defaultValue: `Đơn Quán Giao (${availableCount})` })}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Danh sách đơn */}
      {loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#00b0b9" />
          <Text style={styles.loadingText}>{t("shipper.loading_orders", "Đang tải danh sách đơn...")}</Text>
        </View>
      ) : (
        <FlatList
          data={displayingOrders}
          keyExtractor={(item, index) => item._id || String(index)}
          renderItem={renderOrderItem}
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
              <TruckIcon size={64} color="#D1D5DB" />
              <Text style={styles.emptyTitle}>
                {activeTab === "delivering"
                  ? t("shipper.empty_delivering_title", "Bạn chưa có đơn hàng nào đang giao")
                  : t("shipper.empty_available_title", "Chưa có đơn hàng nào được quán giao")}
              </Text>
              <Text style={styles.emptySubtitle}>
                {activeTab === "delivering"
                  ? t("shipper.empty_delivering_sub", "Hãy chuyển sang tab 'Đơn Quán Giao' để nhận đơn từ bếp nhé!")
                  : t("shipper.empty_available_sub", "Kéo xuống để kiểm tra đơn hàng mới do quán phân công.")}
              </Text>
            </View>
          }
        />
      )}

      {/* Modal xác nhận giao hàng thành công tùy chỉnh */}
      <Modal
        visible={!!completingOrderId}
        transparent
        animationType="fade"
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIconWrap}>
              <CheckCircleIcon size={38} color="#059669" />
            </View>
            <Text style={styles.modalTitle}>{t("shipper.confirm_modal_title", "Xác nhận giao hàng thành công")}</Text>
            <Text style={styles.modalSubtitle}>
              {t("shipper.confirm_modal_sub", "Bạn đã giao tận tay khách hàng và thu đủ tiền?")}
            </Text>

            {/* Khung chụp ảnh bằng chứng giao hàng (Proof of Delivery) */}
            <View style={styles.proofContainer}>
              <View style={styles.proofHeaderRow}>
                <Ionicons name="camera-outline" size={16} color="#059669" style={{ marginRight: 5 }} />
                <Text style={styles.proofLabel}>{t("shipper.proof_label", "Ảnh chụp đã giao (khuyến nghị):")}</Text>
              </View>

              {deliveryImage ? (
                <View style={styles.previewImageCard}>
                  <Image source={{ uri: deliveryImage }} style={styles.previewImage} resizeMode="cover" />
                  <View style={styles.previewInfo}>
                    <View style={styles.previewBadgeRow}>
                      <Ionicons name="checkmark-circle" size={15} color="#059669" />
                      <Text style={styles.previewSuccessText}>{t("shipper.photo_taken", "Đã chụp/chọn ảnh")}</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.retakeBtn}
                      onPress={() => setDeliveryImage(null)}
                      disabled={isCompleting}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="trash-outline" size={14} color="#EF4444" style={{ marginRight: 4 }} />
                      <Text style={styles.retakeBtnText}>{t("shipper.retake_delete", "Chụp lại / Xóa")}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View style={styles.proofButtonsRow}>
                  <TouchableOpacity
                    style={styles.cameraBtn}
                    onPress={handleTakePhoto}
                    disabled={isCompleting}
                    activeOpacity={0.7}
                  >
                    <CameraIcon size={18} color="#00B0B9" />
                    <Text style={styles.cameraBtnText}>{t("shipper.take_photo_btn", "Chụp ảnh")}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.galleryBtn}
                    onPress={handlePickImage}
                    disabled={isCompleting}
                    activeOpacity={0.7}
                  >
                    <PhotoIcon size={18} color="#4B5563" />
                    <Text style={styles.galleryBtnText}>{t("shipper.gallery_btn", "Thư viện")}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            <View style={styles.modalButtonsRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={handleCloseModal}
                disabled={isCompleting}
                activeOpacity={0.7}
              >
                <Text style={styles.modalCancelBtnText}>{t("shipper.not_delivered_yet", "Chưa giao")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalConfirmBtn}
                onPress={() => confirmCompleteOrder(completingOrderId)}
                disabled={isCompleting}
                activeOpacity={0.8}
              >
                {isCompleting ? (
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <ActivityIndicator color="#fff" size="small" style={{ marginRight: 6 }} />
                    <Text style={styles.modalConfirmBtnText}>
                      {isUploadingPhoto ? t("shipper.uploading_photo", "Đang tải ảnh...") : t("shipper.processing", "Đang xử lý...")}
                    </Text>
                  </View>
                ) : (
                  <Text
                    style={styles.modalConfirmBtnText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {t("shipper.confirm_delivered_final", "Đã giao thành công")}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  header: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerProfileCol: {
    flex: 1,
    marginRight: 12,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  greenDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#10B981",
    marginRight: 6,
  },
  roleSubtext: {
    fontSize: 11,
    fontWeight: "700",
    color: "#047857",
    letterSpacing: 0.5,
  },
  userNameText: {
    fontSize: 20,
    fontWeight: "900",
    color: "#1F2937",
    marginTop: 2,
  },
  vehicleText: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
  },
  ratingBadge: {
    backgroundColor: "#F0FDFA",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#99F6E4",
    flexShrink: 0,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#008E96",
  },
  tabContainer: {
    flexDirection: "row",
    backgroundColor: "#F3F4F6",
    padding: 4,
    borderRadius: 12,
    marginTop: 14,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: "center",
  },
  tabButtonActive: {
    backgroundColor: "#FFFFFF",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  tabText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6B7280",
  },
  tabTextActive: {
    color: "#00B0B9",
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
  loadingText: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 8,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#4B5563",
    marginTop: 14,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 6,
    textAlign: "center",
    lineHeight: 18,
  },
  orderCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#F3F4F6",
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
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    rowGap: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  cardHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 8,
    flexShrink: 1,
  },
  orderIdCol: {
    justifyContent: "center",
  },
  truckIconBadge: {
    backgroundColor: "#c1ecd7CC",
    padding: 8,
    borderRadius: 12,
    marginRight: 10,
    flexShrink: 0,
  },
  orderIdText: {
    fontSize: 16,
    fontWeight: "900",
    color: "#1F2937",
  },
  orderTimeText: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 1,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    flexShrink: 0,
    alignSelf: "flex-start",
  },
  statusBadgeDelivering: {
    backgroundColor: "#EFF6FF",
    borderColor: "#BFDBFE",
  },
  statusBadgeAvailable: {
    backgroundColor: "#ECFDF5",
    borderColor: "#A7F3D0",
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "800",
  },
  statusTextDelivering: {
    color: "#1D4ED8",
  },
  statusTextAvailable: {
    color: "#047857",
  },
  routeSection: {
    paddingVertical: 12,
  },
  routeContainer: {
    backgroundColor: "#F0FDFA",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#CCFBF1",
    marginBottom: 10,
  },
  routePointRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  routeIconWrapper: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
    marginTop: 1,
    flexShrink: 0,
  },
  routePointTextCol: {
    flex: 1,
  },
  storeNameText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#0F766E",
  },
  storeAddressText: {
    fontSize: 12,
    color: "#4B5563",
    marginTop: 2,
    lineHeight: 16,
  },
  routeConnector: {
    height: 14,
    borderLeftWidth: 2,
    borderLeftColor: "#99F6E4",
    borderStyle: "dashed",
    marginLeft: 10,
    marginVertical: 3,
  },
  customerNameText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#111827",
  },
  customerAddressText: {
    fontSize: 12,
    color: "#4B5563",
    marginTop: 2,
    lineHeight: 16,
  },
  noteBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0FDFA",
    borderWidth: 1,
    borderColor: "#99F6E4",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 10,
  },
  noteText: {
    fontSize: 12,
    fontStyle: "italic",
    color: "#0F766E",
    flex: 1,
  },
  itemsBox: {
    backgroundColor: "#F9FAFB",
    padding: 12,
    borderRadius: 12,
  },
  itemsBoxTitle: {
    fontSize: 11,
    fontWeight: "800",
    color: "#6B7280",
    marginBottom: 4,
    letterSpacing: 0.3,
  },
  foodItemText: {
    fontSize: 12,
    color: "#374151",
    marginLeft: 4,
    lineHeight: 18,
  },
  codRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    marginBottom: 10,
  },
  codLabel: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "500",
    flex: 1,
    marginRight: 8,
  },
  codAmount: {
    fontSize: 17,
    fontWeight: "900",
    color: "#00B0B9",
    flexShrink: 0,
  },
  actionCol: {
    gap: 8,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
  },
  smallActionBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
  },
  callCustomerBtn: {
    backgroundColor: "#ECFDF5",
    borderColor: "#A7F3D0",
  },
  callCustomerText: {
    color: "#047857",
    fontWeight: "700",
    fontSize: 11,
    marginLeft: 4,
    flexShrink: 1,
  },
  callStoreBtn: {
    backgroundColor: "#FFFBEB",
    borderColor: "#FDE68A",
  },
  callStoreText: {
    color: "#B45309",
    fontWeight: "700",
    fontSize: 11,
    marginLeft: 4,
    flexShrink: 1,
  },
  mapBtn: {
    backgroundColor: "#EFF6FF",
    borderColor: "#BFDBFE",
  },
  mapText: {
    color: "#1D4ED8",
    fontWeight: "700",
    fontSize: 11,
    marginLeft: 4,
    flexShrink: 1,
  },
  gpsAutoBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 12,
  },
  pulseGreenCircle: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#10B981",
  },
  gpsAutoTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: "#065F46",
    flex: 1,
    marginRight: 8,
  },
  gpsAutoSub: {
    fontSize: 11,
    color: "#047857",
    marginTop: 1,
  },
  gpsBadgeReal: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ecfdf5",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#a7f3d0",
    flexShrink: 0,
  },
  gpsBadgeRealText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#059669",
  },
  gpsBadgeWarn: {
    backgroundColor: "#fef3c7",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#fde68a",
    flexShrink: 0,
  },
  gpsBadgeWarnText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#d97706",
  },
  autoGpsStatusBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    justifyContent: "center",
  },
  pulseGreenCircleSmall: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#10B981",
    marginRight: 6,
    flexShrink: 0,
  },
  autoGpsStatusText: {
    color: "#065F46",
    fontWeight: "700",
    fontSize: 11,
    flex: 1,
  },
  completeOrderBtn: {
    backgroundColor: "#059669",
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 2,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  completeOrderText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 13.5,
    marginLeft: 8,
  },
  acceptOrderWrap: {
    marginTop: 6,
  },
  gpsDisabledHint: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF3C7",
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 6,
  },
  gpsDisabledHintText: {
    color: "#B45309",
    fontSize: 11.5,
    fontWeight: "600",
    flex: 1,
  },
  acceptOrderBtn: {
    backgroundColor: "#00B0B9",
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  acceptOrderBtnDisabled: {
    backgroundColor: "#9CA3AF",
  },
  acceptOrderText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
    marginLeft: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  modalContent: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    paddingVertical: 26,
    paddingHorizontal: 20,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 14,
    elevation: 10,
  },
  modalIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#ECFDF5",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#111827",
    textAlign: "center",
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  modalSubtitle: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  modalButtonsRow: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    marginTop: 4,
  },
  modalCancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  modalCancelBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#4B5563",
    textAlign: "center",
  },
  modalConfirmBtn: {
    flex: 1.45,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#00B0B9",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  modalConfirmBtnText: {
    fontSize: 13.5,
    fontWeight: "bold",
    color: "#FFFFFF",
    textAlign: "center",
  },
  proofContainer: {
    width: "100%",
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 14,
    padding: 12,
    marginBottom: 20,
  },
  proofHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  proofLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#374151",
  },
  proofButtonsRow: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
  },
  cameraBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#059669",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  cameraBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#059669",
    marginLeft: 6,
  },
  galleryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  galleryBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#4B5563",
    marginLeft: 6,
  },
  previewImageCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  previewImage: {
    width: 52,
    height: 52,
    borderRadius: 8,
    backgroundColor: "#E5E7EB",
  },
  previewInfo: {
    flex: 1,
    marginLeft: 12,
    justifyContent: "center",
  },
  previewBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  previewSuccessText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#059669",
    marginLeft: 4,
  },
  retakeBtn: {
    flexDirection: "row",
    alignItems: "center",
  },
  retakeBtnText: {
    fontSize: 12,
    color: "#EF4444",
    fontWeight: "600",
  },
});
