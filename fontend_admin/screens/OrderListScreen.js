import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  StyleSheet,
  Platform,
  Modal,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
} from 'react-native';
import { Image } from "expo-image";
import { getOptimizedImageUrl } from "../utils/imageOptimizer";
import { useAuth } from '../context/AuthContext';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { API_BASE_URL } from "../config/api";
import { registerForPushNotificationsAsync } from '../utils/notifications';
import {
  TruckIcon,
  UserPlusIcon,
  BoltIcon,
  XMarkIcon,
  UserGroupIcon,
  CheckCircleIcon,
  UserIcon,
  MapPinIcon,
  PhoneIcon,
  DocumentTextIcon,
  CameraIcon,
} from "react-native-heroicons/outline";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";

const mapStatusToFE = (status) => {
  const statusMap = {
    pending: 'Chờ xác nhận',
    confirmed: 'Quán đã nhận',
    assigned: 'Đã đẩy cho Shipper',
    delivering: 'Shipper đang giao',
    deliveried: 'Đã giao',
  };
  return statusMap[status] || status;
};

const mapStatusToBE = (status) => {
  const statusMap = {
    'Quán đã nhận': 'confirmed',
    'Đang xử lý': 'confirmed',
  };
  return statusMap[status] || status;
};

export default function OrderListScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const { userToken, rfToken } = useAuth();
  const isFocused = useIsFocused();

  const getStatusDisplay = (rawStatus, currentStatus) => {
    const map = {
      pending: t('shipper.status_pending', 'Chờ xác nhận'),
      confirmed: t('shipper.status_confirmed', 'Quán đã nhận'),
      assigned: t('shipper.status_assigned', 'Đã đẩy cho Shipper'),
      delivering: t('shipper.status_delivering', 'Shipper đang giao'),
      deliveried: t('shipper.status_deliveried', 'Đã giao'),
    };
    return map[rawStatus] || currentStatus;
  };

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // Quản lý đội ngũ Shipper của quán
  const [shippers, setShippers] = useState([]);
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedShipper, setSelectedShipper] = useState(null);
  const [createShipperModalVisible, setCreateShipperModalVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);

  // Form tạo shipper mới cho quán
  const [newShipper, setNewShipper] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    vehicle: 'Honda Wave Alpha',
    vehicle_number: '29-X1 888.88',
  });

  const fetchOrders = async () => {
    if (!userToken) return;
    try {
      const response = await fetch(`${API_BASE_URL}/admin/order`, {
        headers: { Authorization: `Bearer ${rfToken}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || t('admin.cannot_load_orders', 'Không thể tải đơn hàng'));

      const sortedData = data.sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      );

      const mappedOrders = sortedData.map((order) => ({
        id: order._id,
        customerName: order.user_id?.name || t('admin.customer', 'Khách vãng lai'),
        customerPhone:
          order.user_id?.phone || order.phone || t('shipper.no_customer_phone', 'Không có số điện thoại'),
        customerAddress: order.shipping_address || t('shipper.default_address', 'Không có địa chỉ'),
        note: order.note || order.customer_note || '',
        items: order.items || [],
        total: order.total_amount,
        status: mapStatusToFE(order.status),
        rawStatus: order.status,
        shipperId: order.shipper_id?._id,
        shipperName: order.shipper_id?.name,
        shipperPhone: order.shipper_id?.phone,
        shipperVehicle: order.shipper_id?.vehicle,
        shipperPlate: order.shipper_id?.vehicle_number,
        deliveryProofImage: order.delivery_proof_image,
      }));

      setOrders(mappedOrders);
    } catch (error) {
      console.error('Lỗi tải đơn hàng:', error);
      Alert.alert(t('common.error', 'Lỗi'), error.message);
    } finally {
      setLoading(false);
    }
  };

  // Tải danh sách Shipper nội bộ của Quán
  const fetchShippers = async () => {
    if (!rfToken) return;
    try {
      const response = await fetch(`${API_BASE_URL}/admin/shippers`, {
        headers: { Authorization: `Bearer ${rfToken}` },
      });
      if (response.ok) {
        const data = await response.json();
        setShippers(data);
      }
    } catch (err) {
      console.log('Lỗi fetchShippers:', err);
    }
  };

  useEffect(() => {
    if (isFocused && userToken) {
      setLoading(true);
      Promise.all([fetchOrders(), fetchShippers()]).finally(() => setLoading(false));
      registerForPushNotificationsAsync(userToken, rfToken);
    }
  }, [isFocused, userToken, rfToken]);

  // Quán bấm xác nhận chuẩn bị món
  const handleUpdateStatus = async (id, newFeStatus) => {
    const newBeStatus = newFeStatus === 'confirmed' ? 'confirmed' : mapStatusToBE(newFeStatus);

    if (newBeStatus !== 'confirmed') {
      Alert.alert(t('common.error', 'Lỗi'), t('admin.action_unsupported', 'Hành động không được hỗ trợ.'));
      return;
    }

    const endpoint = `/order/confirm/${id}`;

    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${rfToken}`,
        },
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || t('admin.update_failed', 'Cập nhật thất bại'));
      }

      fetchOrders();
    } catch (error) {
      console.error('Lỗi cập nhật:', error);
      Alert.alert(t('common.error', 'Lỗi'), error.message);
    }
  };

  // Quán điều/phân công một Shipper cụ thể
  const handleAssignShipper = async (orderId, shipperId) => {
    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/assign/${orderId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${rfToken}`,
        },
        body: JSON.stringify({ shipperId }),
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert(t('common.error', 'Lỗi'), data.message || t('admin.cannot_assign', 'Không thể giao đơn cho tài xế'));
        return;
      }
      Alert.alert(t('common.success', 'Thành công'), data.message || t('admin.assigned_success', 'Đã giao đơn cho shipper của quán'));
      setAssignModalVisible(false);
      setSelectedOrder(null);
      fetchOrders();
      fetchShippers();
    } catch (e) {
      Alert.alert(t('common.error', 'Lỗi'), t('common.network_error', 'Không thể kết nối máy chủ'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Gán nhanh cho tài xế của quán đang rảnh nhất
  const handleAutoAssign = (order) => {
    if (shippers.length === 0) {
      Alert.alert(
        t('admin.no_shippers_alert_title', 'Chưa có Shipper'),
        t('admin.no_shippers_alert_msg', 'Quán chưa có nhân viên giao hàng nào. Vui lòng bấm "Thêm Shipper" để tạo tài khoản cho nhân viên của quán!'),
        [
          { text: t('common.cancel', 'Để sau'), style: 'cancel' },
          { text: t('admin.create_shipper_for_store', 'Thêm ngay'), onPress: () => setCreateShipperModalVisible(true) },
        ]
      );
      return;
    }

    // Ưu tiên tài xế có số đơn active ít nhất (đang rảnh)
    const sorted = [...shippers].sort(
      (a, b) => (a.activeOrdersCount || 0) - (b.activeOrdersCount || 0)
    );
    const bestShipper = sorted[0];

    Alert.alert(
      t('admin.quick_assign', 'Giao nhanh cho Shipper rảnh nhất ⚡'),
      t('admin.confirm_quick_assign', { id: order.id.slice(-6), name: bestShipper.name, count: bestShipper.activeOrdersCount || 0, defaultValue: `Giao đơn #${order.id.slice(-6)} cho tài xế ${bestShipper.name} (${bestShipper.activeOrdersCount || 0} đơn đang giao)?` }),
      [
        { text: t('common.cancel', 'Hủy'), style: 'cancel' },
        { text: t('common.confirm', 'Đồng ý'), onPress: () => handleAssignShipper(order.id, bestShipper._id) },
      ]
    );
  };

  // Quán tạo mới nhân viên Shipper nội bộ
  const handleCreateShipperSubmit = async () => {
    if (!newShipper.name.trim() || !newShipper.email.trim() || !newShipper.password.trim()) {
      Alert.alert(t('common.error', 'Lỗi'), t('auth.email_required', 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu cho nhân viên.'));
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/shippers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${rfToken}`,
        },
        body: JSON.stringify(newShipper),
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert(t('common.error', 'Lỗi'), data.message || t('admin.create_shipper_failed', 'Không thể tạo tài khoản shipper'));
        return;
      }
      Alert.alert(t('common.success', 'Thành công! 🎉'), t('admin.create_shipper_success', { name: data.shipper?.name, defaultValue: `Đã thêm tài xế "${data.shipper?.name}" vào đội ngũ của quán.` }));
      setCreateShipperModalVisible(false);
      setNewShipper({
        name: '',
        email: '',
        phone: '',
        password: '',
        vehicle: 'Honda Wave Alpha',
        vehicle_number: '29-X1 888.88',
      });
      fetchShippers();
    } catch (e) {
      Alert.alert(t('common.error', 'Lỗi'), t('admin.create_shipper_failed', 'Không thể tạo tài khoản shipper'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Nút hành động theo từng trạng thái đơn hàng
  const renderActionButtons = (item) => {
    const raw = item.rawStatus || (item.status === 'Chờ xác nhận' ? 'pending' : item.status === 'Quán đã nhận' ? 'confirmed' : item.status === 'Đã đẩy cho Shipper' ? 'assigned' : item.status === 'Shipper đang giao' ? 'delivering' : item.status === 'Đã giao' ? 'deliveried' : item.status);
    switch (raw) {
      case 'pending':
      case 'Chờ xác nhận':
        return (
          <TouchableOpacity
            className="w-full bg-emerald-600 p-3.5 rounded-xl mt-3 active:opacity-80"
            onPress={() => handleUpdateStatus(item.id, 'confirmed')}
          >
            <View className="flex-row items-center justify-center">
              <CheckCircleIcon size={18} color="#fff" />
              <Text className="text-white font-bold text-center text-sm ml-1.5">
                {t("admin.confirm_order_prep", "Xác nhận đơn (Quán chuẩn bị món)")}
              </Text>
            </View>
          </TouchableOpacity>
        );

      case 'confirmed':
      case 'Quán đã nhận':
        return (
          <View className="mt-3 gap-2">
            <View className="flex-row gap-2">
              <TouchableOpacity
                className="flex-1 bg-[#00b0b9] py-3 px-3 rounded-xl flex-row justify-center items-center active:opacity-85 shadow-sm"
                onPress={() => {
                  setSelectedOrder(item);
                  setAssignModalVisible(true);
                }}
              >
                <TruckIcon size={18} color="#fff" />
                <Text className="text-white font-bold text-xs ml-1.5">
                  {t("admin.push_to_shipper", "Đẩy Đơn Cho Shipper")}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                className="bg-teal-50 border border-teal-300 py-3 px-3 rounded-xl flex-row justify-center items-center active:opacity-85"
                onPress={() => handleAutoAssign(item)}
              >
                <BoltIcon size={18} color="#008e96" />
                <Text className="text-[#008e96] font-bold text-xs ml-1">
                  {t("admin.quick_assign", "Gán Nhanh")}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        );

      case 'assigned':
      case 'Đã đẩy cho Shipper':
        return (
          <View className="mt-3 p-3 bg-amber-50 rounded-xl border border-amber-200">
            <View className="flex-row items-center justify-center">
              <TruckIcon size={16} color="#d97706" />
              <Text className="text-amber-800 font-bold text-center text-xs ml-1.5">
                {t("admin.pushed_to_shipper", { name: item.shipperName ? item.shipperName.toUpperCase() : 'SHIPPER CỦA QUÁN', defaultValue: `ĐÃ ĐẨY ĐƠN CHO: ${item.shipperName ? item.shipperName.toUpperCase() : 'SHIPPER CỦA QUÁN'} (CHỜ NHẬN)` })}
              </Text>
            </View>
            {item.shipperPhone ? (
              <Text className="text-amber-700 text-center text-xs mt-0.5">
                {t("admin.contact_phone", { phone: item.shipperPhone, defaultValue: `SĐT liên hệ: ${item.shipperPhone}` })}
              </Text>
            ) : null}
            <TouchableOpacity
              className="mt-2 bg-amber-100 border border-amber-300 py-2 px-3 rounded-xl flex-row justify-center items-center active:opacity-80"
              onPress={() => {
                setSelectedOrder(item);
                setAssignModalVisible(true);
              }}
            >
              <Text className="text-amber-900 font-bold text-xs">{t("admin.change_shipper", "Đổi sang Shipper khác")}</Text>
            </TouchableOpacity>
          </View>
        );

      case 'delivering':
      case 'Shipper đang giao':
        return (
          <View className="mt-3 p-3 bg-blue-50 rounded-xl border border-blue-200">
            <View className="flex-row items-center justify-center">
              <TruckIcon size={16} color="#1e40af" />
              <Text className="text-blue-800 font-bold text-center text-xs ml-1.5">
                {t("admin.shipper_delivering", { name: item.shipperName ? item.shipperName.toUpperCase() : 'TÀI XẾ NỘI BỘ', defaultValue: `SHIPPER CỦA QUÁN ĐANG GIAO: ${item.shipperName ? item.shipperName.toUpperCase() : 'TÀI XẾ NỘI BỘ'}` })}
              </Text>
            </View>
            {item.shipperPhone ? (
              <Text className="text-blue-600 text-center text-xs mt-0.5">
                {t("admin.contact_phone", { phone: item.shipperPhone, defaultValue: `SĐT liên hệ: ${item.shipperPhone}` })}
              </Text>
            ) : null}
          </View>
        );

      case 'deliveried':
      case 'Đã giao':
        return (
          <View className="mt-3 p-3 bg-emerald-50 rounded-xl border border-emerald-200">
            <View className="flex-row items-center justify-center">
              <CheckCircleIcon size={16} color="#047857" />
              <Text className="text-emerald-700 font-bold text-center text-xs ml-1.5">
                {t("admin.delivered_success", "ĐÃ GIAO THÀNH CÔNG")}
              </Text>
            </View>

            {item.deliveryProofImage ? (
              <View className="mt-2.5 pt-2 border-t border-emerald-200/70">
                <View className="flex-row items-center justify-between mb-1.5">
                  <View className="flex-row items-center">
                    <Ionicons name="camera-outline" size={15} color="#047857" />
                    <Text className="text-xs font-bold text-emerald-800 ml-1">
                      {t("admin.shipper_proof_photo", "Ảnh xác nhận của Shipper:")}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setPreviewImage(item.deliveryProofImage)}
                    className="bg-emerald-600 px-2 py-0.5 rounded-md active:opacity-80"
                  >
                    <Text className="text-white text-[10px] font-bold">{t("admin.view_large", "Xem to")}</Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => setPreviewImage(item.deliveryProofImage)}
                >
                  <Image
                    source={{ uri: getOptimizedImageUrl(item.deliveryProofImage, 600, 288) }}
                    style={{ width: "100%", height: 144, borderRadius: 8, backgroundColor: "#E5E7EB" }}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    transition={150}
                  />
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        );

      default:
        return null;
    }
  };

  const renderItem = useCallback(({ item }) => {
    const raw = item.rawStatus || (item.status === 'Chờ xác nhận' ? 'pending' : item.status === 'Quán đã nhận' ? 'confirmed' : item.status === 'Đã đẩy cho Shipper' ? 'assigned' : item.status === 'Shipper đang giao' ? 'delivering' : item.status === 'Đã giao' ? 'deliveried' : item.status);
    let statusColor = 'text-yellow-600';
    let statusBg = 'bg-yellow-50 border-yellow-200';
    if (raw === 'deliveried' || item.status === 'Đã giao') {
      statusColor = 'text-emerald-600';
      statusBg = 'bg-emerald-50 border-emerald-200';
    }
    if (raw === 'confirmed' || item.status === 'Quán đã nhận') {
      statusColor = 'text-[#008e96]';
      statusBg = 'bg-teal-50 border-teal-200';
    }
    if (raw === 'assigned' || item.status === 'Đã đẩy cho Shipper') {
      statusColor = 'text-amber-600';
      statusBg = 'bg-amber-50 border-amber-200';
    }
    if (raw === 'delivering' || item.status === 'Shipper đang giao') {
      statusColor = 'text-blue-600';
      statusBg = 'bg-blue-50 border-blue-200';
    }

    return (
      <View style={[styles.cardShadow]} className="bg-white p-4 m-3.5 rounded-2xl border border-gray-100">
        <View className="flex-row justify-between items-center pb-2.5 border-b border-gray-100">
          <View className="flex-row items-center">
            <Text className="text-base font-black text-gray-800">
              {t("admin.order_number", { id: item.id.substring(item.id.length - 6).toUpperCase(), defaultValue: `Đơn #${item.id.substring(item.id.length - 6).toUpperCase()}` })}
            </Text>
          </View>
          <View className={`px-2.5 py-1 rounded-full border ${statusBg}`}>
            <Text className={`text-xs font-bold ${statusColor}`}>
              {getStatusDisplay(item.rawStatus, item.status).toUpperCase()}
            </Text>
          </View>
        </View>

        <View className="py-2.5">
          <View className="flex-row items-center mb-1">
            <UserIcon size={14} color="#6b7280" />
            <Text className="text-sm text-gray-700 font-semibold ml-1.5">
              {t("admin.customer", "Khách:")} <Text className="font-normal">{item.customerName} ({item.customerPhone})</Text>
            </Text>
          </View>
          <View className="flex-row items-center mb-1">
            <MapPinIcon size={14} color="#6b7280" />
            <Text className="text-sm text-gray-700 font-semibold ml-1.5">
              {t("admin.deliver_to", "Giao đến:")} <Text className="font-normal text-gray-600">{item.customerAddress}</Text>
            </Text>
          </View>

          {item.shipperName ? (
            <View className="flex-row items-center mb-1">
              <TruckIcon size={14} color="#008e96" />
              <Text className="text-sm text-[#008e96] font-bold ml-1.5">
                {t("admin.store_shipper", "Shipper Quán:")} {item.shipperName} {item.shipperPhone ? `(${item.shipperPhone})` : ''}
              </Text>
            </View>
          ) : null}

          {item.note && item.note !== 'Không có ghi chú' && item.note !== t('admin.no_note', 'Không có ghi chú') ? (
            <View className="flex-row items-center bg-teal-50 p-2 rounded-lg mt-1 border border-teal-100">
              <DocumentTextIcon size={14} color="#0f766e" />
              <Text className="text-xs italic text-teal-800 ml-1.5">
                {t("admin.note", "Ghi chú:")} {item.note}
              </Text>
            </View>
          ) : null}

          {item.items?.length > 0 && (
            <View className="mt-2 bg-gray-50 p-2.5 rounded-xl">
              <Text className="text-xs font-bold text-gray-500 mb-1">{t("admin.dishes", "MÓN ĂN:")}</Text>
              {item.items.map((food, idx) => (
                <Text key={idx} className="text-xs text-gray-700 ml-1">
                  • {food.food_id?.name || t("admin.dish_default", "Món ăn")} × {food.quantity || 1}
                </Text>
              ))}
            </View>
          )}
        </View>

        <View className="flex-row justify-between items-center pt-2.5 border-t border-gray-100">
          <Text className="text-xs text-gray-500">{t("admin.total_payment", "Tổng thanh toán:")}</Text>
          <Text className="text-base font-black text-[#00b0b9]">
            {item.total?.toLocaleString('vi-VN') || 0} {t("common.currency", "đ")}
          </Text>
        </View>

        {renderActionButtons(item)}
      </View>
    );
  }, [t, shippers]);

  const availableShippersCount = shippers.filter(s => (s.activeOrdersCount || 0) === 0).length;
  const busyShippersCount = shippers.filter(s => (s.activeOrdersCount || 0) > 0).length;

  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-white">
        <ActivityIndicator size="large" color="#00b0b9" />
        <Text className="mt-3 text-gray-500 text-xs">{t("admin.loading_admin", "Đang tải danh sách đơn hàng...")}</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-100">
      {/* Thanh thông tin đội ngũ Shipper của Quán */}
      <View className="bg-white px-4 py-3 border-b border-gray-200">
        <View className="flex-row items-center">
          <UserGroupIcon size={18} color="#00b0b9" />
          <Text className="text-xs font-bold text-[#008e96] ml-1 uppercase">
            {t("admin.store_shippers_team", "Đội Ngũ Shipper Của Quán")}
          </Text>
        </View>
        <Text className="text-xs text-gray-500 mt-0.5">
          {t("admin.shippers_status_summary", { total: shippers.length, free: availableShippersCount, busy: busyShippersCount, defaultValue: `${shippers.length} nhân viên • ${availableShippersCount} đang rảnh • ${busyShippersCount} đang giao` })}
        </Text>
      </View>

      <FlatList
        data={orders}
        renderItem={renderItem}
        keyExtractor={(item) => String(item.id || item._id)}
        initialNumToRender={6}
        maxToRenderPerBatch={8}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        ListEmptyComponent={
          <View className="items-center justify-center py-20">
            <TruckIcon size={64} color="#d1d5db" />
            <Text className="text-gray-500 font-semibold mt-3 text-base">
              {t("admin.no_orders_yet", "Chưa có đơn hàng nào")}
            </Text>
          </View>
        }
        contentContainerStyle={{ paddingBottom: 30 }}
      />

      {/* MODAL 1: CHỌN SHIPPER CỦA QUÁN ĐỂ PHÂN CÔNG */}
      <Modal
        visible={assignModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setAssignModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white rounded-t-3xl p-5 max-h-[80%]">
            <View className="flex-row justify-between items-center pb-3 border-b border-gray-100">
              <View>
                <View className="flex-row items-center">
                  <TruckIcon size={18} color="#008e96" />
                  <Text className="text-base font-black text-gray-800 ml-1.5">
                    {t("admin.assign_shipper_modal_title", "Phân Công Shipper Của Quán")}
                  </Text>
                </View>
                <Text className="text-xs text-gray-500 mt-0.5">
                  {t("admin.order_number", { id: selectedOrder?.id?.slice(-6).toUpperCase(), defaultValue: `Đơn #${selectedOrder?.id?.slice(-6).toUpperCase()}` })} • {t("admin.customer", "Khách:")} {selectedOrder?.customerName}
                </Text>
              </View>
              <TouchableOpacity
                className="p-1 bg-gray-100 rounded-full"
                onPress={() => setAssignModalVisible(false)}
              >
                <XMarkIcon size={20} color="#4b5563" />
              </TouchableOpacity>
            </View>

            <ScrollView className="mt-3">
              {shippers.length === 0 ? (
                <View className="py-8 items-center">
                  <Text className="text-gray-500 text-sm text-center">
                    {t("admin.no_shippers_yet", "Quán chưa có tài khoản shipper nào.")}
                  </Text>
                  <TouchableOpacity
                    className="mt-3 bg-[#00b0b9] px-4 py-2 rounded-xl"
                    onPress={() => {
                      setAssignModalVisible(false);
                      setCreateShipperModalVisible(true);
                    }}
                  >
                    <Text className="text-white font-bold text-xs">{t("admin.create_shipper_for_store", "+ Tạo tài khoản Shipper cho quán")}</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                shippers.map((shipper) => {
                  const isBusy = (shipper.activeOrdersCount || 0) > 0;
                  return (
                    <View
                      key={shipper._id}
                      className="p-3 mb-2.5 bg-gray-50 rounded-xl border border-gray-200 flex-row justify-between items-center"
                    >
                      <View className="flex-1 mr-2">
                        <View className="flex-row items-center">
                          <Text className="text-sm font-bold text-gray-800">
                            {shipper.name}
                          </Text>
                          <View
                            className={`ml-2 px-2 py-0.5 rounded-full ${isBusy ? 'bg-slate-100' : 'bg-emerald-100'
                              }`}
                          >
                            <Text
                              className={`text-[10px] font-bold ${isBusy ? 'text-slate-700' : 'text-emerald-800'
                                }`}
                            >
                              {isBusy ? t("admin.status_busy", { count: shipper.activeOrdersCount, defaultValue: `Đang giao (${shipper.activeOrdersCount})` }) : t("admin.status_free", "Đang rảnh")}
                            </Text>
                          </View>
                        </View>

                        <View className="flex-row items-center mt-1">
                          <PhoneIcon size={12} color="#6b7280" />
                          <Text className="text-xs text-gray-500 ml-1">
                            {shipper.phone || '---'}
                          </Text>
                        </View>
                      </View>

                      <TouchableOpacity
                        className={`px-3 py-2 rounded-xl active:opacity-85 ${isBusy ? 'bg-slate-400' : 'bg-[#00b0b9]'
                          }`}
                        onPress={() => {
                          setSelectedShipper(shipper._id);
                          handleAssignShipper(selectedOrder.id, shipper._id)
                        }}
                        disabled={isSubmitting}
                      >
                        <Text className="text-white font-bold text-xs">
                          {isSubmitting && selectedShipper === shipper._id ? t("admin.assigning", "Đang gán...") : t("admin.assign_order_btn", "Giao Đơn")}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* MODAL 2: THÊM SHIPPER MỚI CHO QUÁN */}
      <Modal
        visible={createShipperModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setCreateShipperModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1 justify-end bg-black/50"
        >
          <View className="bg-white rounded-t-3xl p-5 max-h-[90%]">
            <View className="flex-row justify-between items-center pb-3 border-b border-gray-100">
              <View>
                <View className="flex-row items-center">
                  <UserPlusIcon size={18} color="#008e96" />
                  <Text className="text-base font-black text-gray-800 ml-1.5">
                    {t("admin.add_shipper_title", "Thêm Shipper Của Quán")}
                  </Text>
                </View>
                <Text className="text-xs text-gray-500 mt-0.5">
                  {t("admin.add_shipper_desc", "Tạo tài khoản đăng nhập cho nhân viên giao hàng nội bộ")}
                </Text>
              </View>
              <TouchableOpacity
                className="p-1 bg-gray-100 rounded-full"
                onPress={() => setCreateShipperModalVisible(false)}
              >
                <XMarkIcon size={20} color="#4b5563" />
              </TouchableOpacity>
            </View>

            <ScrollView className="mt-3">
              <View className="mb-3">
                <Text className="text-xs font-bold text-gray-700 mb-1">{t("admin.shipper_name_label", "Họ và tên nhân viên *")}</Text>
                <TextInput
                  className="bg-[#f0fdfa] border border-[#b2ebf2] rounded-xl px-3 py-2.5 text-sm text-gray-800"
                  placeholder={t("admin.shipper_name_placeholder", "Ví dụ: Nguyễn Văn Hùng")}
                  placeholderTextColor="#9ca3af"
                  value={newShipper.name}
                  onChangeText={(text) => setNewShipper({ ...newShipper, name: text })}
                />
              </View>

              <View className="mb-3">
                <Text className="text-xs font-bold text-gray-700 mb-1">{t("admin.shipper_email_label", "Email đăng nhập *")}</Text>
                <TextInput
                  className="bg-[#f0fdfa] border border-[#b2ebf2] rounded-xl px-3 py-2.5 text-sm text-gray-800"
                  placeholder={t("admin.shipper_email_placeholder", "Ví dụ: shipper1@quan.vn")}
                  placeholderTextColor="#9ca3af"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={newShipper.email}
                  onChangeText={(text) => setNewShipper({ ...newShipper, email: text })}
                />
              </View>

              <View className="mb-3">
                <Text className="text-xs font-bold text-gray-700 mb-1">{t("admin.shipper_phone_label", "Số điện thoại *")}</Text>
                <TextInput
                  className="bg-[#f0fdfa] border border-[#b2ebf2] rounded-xl px-3 py-2.5 text-sm text-gray-800"
                  placeholder={t("admin.shipper_phone_placeholder", "Ví dụ: 0987654321")}
                  placeholderTextColor="#9ca3af"
                  keyboardType="phone-pad"
                  value={newShipper.phone}
                  onChangeText={(text) => setNewShipper({ ...newShipper, phone: text })}
                />
              </View>

              <View className="mb-3">
                <Text className="text-xs font-bold text-gray-700 mb-1">{t("admin.shipper_password_label", "Mật khẩu đăng nhập *")}</Text>
                <TextInput
                  className="bg-[#f0fdfa] border border-[#b2ebf2] rounded-xl px-3 py-2.5 text-sm text-gray-800"
                  placeholder={t("admin.shipper_password_placeholder", "Nhập mật khẩu cho tài xế")}
                  placeholderTextColor="#9ca3af"
                  secureTextEntry={true}
                  value={newShipper.password}
                  onChangeText={(text) => setNewShipper({ ...newShipper, password: text })}
                />
              </View>

              <TouchableOpacity
                className="bg-[#00b0b9] py-3.5 rounded-xl items-center active:opacity-85 shadow-sm mb-4"
                onPress={handleCreateShipperSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text className="text-white font-bold text-sm">
                    {t("admin.create_shipper_submit", "Tạo Tài Khoản Shipper Quán")}
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal xem to ảnh xác nhận giao hàng của Shipper cho Admin */}
      <Modal
        visible={!!previewImage}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewImage(null)}
      >
        <View style={styles.imageModalOverlay}>
          <View style={styles.imageModalContent}>
            <View style={styles.imageModalHeader}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <CheckCircleIcon size={20} color="#059669" />
                <Text style={styles.imageModalTitle}>{t("admin.proof_modal_title", "Ảnh xác nhận đã giao hàng")}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setPreviewImage(null)}
                style={styles.closeImageBtn}
              >
                <XMarkIcon size={22} color="#4B5563" />
              </TouchableOpacity>
            </View>
            {previewImage ? (
              <Image
                source={{ uri: previewImage }}
                style={styles.fullPreviewImage}
                contentFit="contain"
                cachePolicy="memory-disk"
              />
            ) : null}
            <TouchableOpacity
              onPress={() => setPreviewImage(null)}
              style={styles.closeModalBottomBtn}
              activeOpacity={0.8}
            >
              <Text style={styles.closeModalBottomBtnText}>{t("admin.close", "Đóng")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  cardShadow: Platform.select({
    ios: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 5,
    },
    android: { elevation: 3 },
  }),
  imageModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.75)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  imageModalContent: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },
  imageModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  imageModalTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#111827",
    marginLeft: 6,
  },
  closeImageBtn: {
    padding: 4,
  },
  fullPreviewImage: {
    width: "100%",
    height: 320,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
  },
  closeModalBottomBtn: {
    backgroundColor: "#00B0B9",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 14,
  },
  closeModalBottomBtnText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 14,
  },
});