import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, ActivityIndicator, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors } from '../global/styles';
import { useCartState, useCartDispatch } from '../context/CartContext';
import { useAuth } from '../context/AuthContext'; // 1. Import AuthContext
import LocationPickerModal from '../components/LocationPickerModal';
import { usePreventScreenCapture } from '../utils/screenSecurity';

// Sinh mã Idempotency Key chuẩn UUIDv4 chống trừ tiền / đặt đơn trùng lặp
function generateUuidV4() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.floor(Math.random() * 16);
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

export default function CheckOutScreen({ navigation }) {
    usePreventScreenCapture('checkout_screen');
    const { t } = useTranslation();
    const insets = useSafeAreaInsets();
    const { cartItems } = useCartState();
    const { checkout } = useCartDispatch();
    const { userInfo } = useAuth(); // 2. Lấy thông tin User thật
    
    const [loading, setLoading] = useState(false);
    const idempotencyKeyRef = useRef(generateUuidV4());

    const [address, setAddress] = useState(
        userInfo?.address && !userInfo.address.startsWith("Toạ độ:") && !userInfo.address.startsWith("Tọa độ:")
            ? userInfo.address
            : ""
    );
    const [customerCoords, setCustomerCoords] = useState(
        userInfo?.latitude && userInfo?.longitude
            ? { latitude: userInfo.latitude, longitude: userInfo.longitude }
            : null
    );
    const [showMapPicker, setShowMapPicker] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState("Thanh toán khi nhận hàng");
    const [note, setNote] = useState("");

    const validItems = Array.isArray(cartItems) ? cartItems : [];
    const subtotal = validItems.reduce((sum, item) => sum + (item.price || 0) * (item.quantity || 1), 0);
    const delivery = subtotal > 0 ? 15000 : 0;
    const total = subtotal + delivery;

    const handlePayment = async () => {
        if (loading || validItems.length === 0) return;

        // Validate: Bắt buộc phải có địa chỉ
        if (!address || address.trim() === "") {
            Alert.alert(t("common.required", "Thiếu thông tin"), t("checkout.shipping_address", "Vui lòng nhập địa chỉ giao hàng"));
            return;
        }

        setLoading(true);
        
        const cleanAddress = address.replace(/[\r\n]+/g, " ").trim();
        const result = await checkout({
            address: cleanAddress, // Gửi địa chỉ người dùng đã nhập/chọn trên bản đồ
            customerLocation: customerCoords, // Gửi toạ độ GPS chính xác đã chấm trên bản đồ
            paymentMethod: paymentMethod,
            note: note, // Gửi ghi chú người dùng đã nhập
            idempotencyKey: idempotencyKeyRef.current
        });

        setLoading(false);

        if (result && result.success) {
            idempotencyKeyRef.current = generateUuidV4();
            const createdOrderId = result.data?.order?._id;
            navigation.navigate("CheckOutSuccess", { orderId: createdOrderId });
        } else {
            Alert.alert(t("common.error", "Lỗi"), result?.message || t("checkout.order_failed", "Đặt hàng thất bại"));
        }
    };

    return (
        <KeyboardAvoidingView style={styles.container} behavior="padding">
            <View style={[styles.header, { paddingTop: 16 + insets.top }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color="#000" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{t("checkout.title", "Thanh toán")}</Text>
                <View style={{ width: 30 }} />
            </View>

            <ScrollView style={styles.content} keyboardShouldPersistTaps="handled">
                <View style={styles.orderSection}>
                    <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>{t("order.my_orders", "Đơn hàng của tôi")}</Text></View>
                    {validItems.map((item, index) => {
                        const product = item.food_id || item;
                        return (
                            <View key={item._id || index} style={styles.orderItem}>
                                <Text style={styles.itemName} numberOfLines={1}>{product.name}</Text>
                                <Text style={styles.itemPrice}>{item.quantity} x {item.price?.toLocaleString('vi-VN')} {t("common.currency", "đ")}</Text>
                            </View>
                        );
                    })}
                    <View style={styles.divider} />
                    <View style={styles.summaryRow}><Text style={styles.summaryLabel}>{t("checkout.shipping_fee", "Phí vận chuyển")}</Text><Text style={styles.summaryValue}>{delivery.toLocaleString('vi-VN')} {t("common.currency", "đ")}</Text></View>
                    <View style={[styles.summaryRow, { marginTop: 8 }]}><Text style={styles.summaryLabel}>{t("checkout.total_payment", "Tổng thanh toán")}</Text><Text style={[styles.summaryValue, { fontWeight: 'bold', color: colors.buttons }]}>{total.toLocaleString('vi-VN')} {t("common.currency", "đ")}</Text></View>
                </View>

                {/* --- ĐỊA CHỈ (Cho phép nhập tay HOẶC Chấm trực tiếp trên bản đồ) --- */}
                <View style={styles.infoSection}>
                    <View style={styles.sectionHeader}>
                        <View style={{ flexDirection: "row", alignItems: "center" }}>
                            <Ionicons name="location-outline" size={18} color={colors.buttons} style={{ marginRight: 4 }} />
                            <Text style={styles.sectionTitle}>{t("checkout.shipping_address", "Địa chỉ nhận hàng")}</Text>
                        </View>
                        <TouchableOpacity 
                            style={styles.pickMapButton}
                            onPress={() => setShowMapPicker(true)}
                            activeOpacity={0.7}
                        >
                            <Ionicons name="map" size={14} color="#ff5722" style={{ marginRight: 4 }} />
                            <Text style={styles.pickMapButtonText}>{t("profile.choose_on_map", "Chấm trên bản đồ")}</Text>
                        </TouchableOpacity>
                    </View>
                    <TextInput
                        style={styles.input}
                        value={address}
                        onChangeText={(val) => {
                            setAddress(val);
                            // Nếu người dùng gõ tay sửa lại, reset toạ độ đã ghim
                            setCustomerCoords(null);
                        }}
                        placeholder={t("profile.enter_address", "Nhập địa chỉ hoặc bấm 'Chấm trên bản đồ'")}
                        multiline
                    />
                    {customerCoords ? (
                        <View style={styles.pinnedNotice}>
                            <Ionicons name="checkmark-circle" size={15} color="#10b981" style={{ marginRight: 4 }} />
                            <Text style={styles.pinnedNoticeText}>
                                {t("location.pinned_accurate", "Đã ghim vị trí giao hàng chính xác trên bản đồ")}
                            </Text>
                        </View>
                    ) : null}
                </View>

                 {/* --- GHI CHÚ (Thêm mới) --- */}
                 <View style={styles.infoSection}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>{t("checkout.order_notes", "Ghi chú đơn hàng")}</Text>
                    </View>
                    <TextInput
                        style={styles.input}
                        value={note}
                        onChangeText={setNote}
                        placeholder={t("checkout.notes_placeholder", "Ví dụ: Giao giờ hành chính, ít cay...")}
                        multiline
                    />
                </View>

                <TouchableOpacity style={styles.infoSection}>
                    <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>{t("checkout.payment_method", "Phương thức thanh toán")}</Text></View>
                    <Text style={styles.detailText}>{paymentMethod === "Thanh toán khi nhận hàng" ? t("checkout.cod", paymentMethod) : paymentMethod}</Text>
                </TouchableOpacity>
            </ScrollView>

            <View style={[styles.footer, { paddingBottom: Math.max(30, insets.bottom + 16) }]}>
                <TouchableOpacity style={[styles.confirmButton, loading && { opacity: 0.7 }]} onPress={handlePayment} disabled={loading}>
                    {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.confirmButtonText}>{t("checkout.place_order", "Xác nhận thanh toán")}</Text>}
                </TouchableOpacity>
            </View>

            {/* Modal chọn vị trí trên bản đồ tương tác (Grab / ShopeeFood style) */}
            <LocationPickerModal
                visible={showMapPicker}
                onClose={() => setShowMapPicker(false)}
                initialAddress={address}
                initialLocation={customerCoords}
                title={t("location.title", "Chọn vị trí nhận hàng")}
                onSelectLocation={({ address: pickedAddr, latitude, longitude }) => {
                    if (pickedAddr) setAddress(pickedAddr);
                    setCustomerCoords({ latitude, longitude });
                }}
            />
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f5f8fb' },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: '#f5f8fb', borderBottomWidth: 1, borderBottomColor: '#eee' },
    backButton: { padding: 4 },
    headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#000' },
    content: { flex: 1, padding: 16 },
    orderSection: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#e0f2f1' },
    infoSection: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16 },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#000' },
    pickMapButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff1ee',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#ffccbc',
    },
    pickMapButtonText: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#ff5722',
    },
    pinnedNotice: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#ecfdf5',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        marginTop: 8,
    },
    pinnedNoticeText: {
        fontSize: 12,
        color: '#059669',
        fontWeight: '500',
    },
    orderItem: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    itemName: { fontSize: 14, color: '#333', flex: 1, marginRight: 10 },
    itemPrice: { fontSize: 14, color: '#666', fontWeight: '500' },
    divider: { height: 1, backgroundColor: '#eee', marginVertical: 10 },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
    summaryLabel: { fontSize: 14, color: '#666' },
    summaryValue: { fontSize: 14, color: '#333', fontWeight: '500' },
    detailText: { fontSize: 14, color: '#555', lineHeight: 20 },
    input: { fontSize: 14, color: '#333', borderBottomWidth: 1, borderBottomColor: '#eee', paddingVertical: 8, lineHeight: 20 },
    footer: { padding: 16, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#eee', paddingBottom: 30 },
    confirmButton: { backgroundColor: colors.buttons, borderRadius: 12, padding: 16, alignItems: 'center', shadowColor: colors.buttons, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 5, elevation: 5 },
    confirmButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
});