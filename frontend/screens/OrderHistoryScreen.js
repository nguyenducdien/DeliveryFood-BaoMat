import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, Alert, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors } from '../global/styles';
import { API_BASE_URL } from '../api/config';
import { useAuth } from '../context/AuthContext';
import { useFocusEffect } from '@react-navigation/native';
import { formatFriendlyAddress } from '../utils/locationUtils';
import { useBottomNavSpace } from '../components/BottomNavigation';

// Trạng thái -> màu (hàm thuần, đặt ngoài component để không tạo lại mỗi lần render)
function getStatusColor(status) {
    switch (status) {
        case 'pending': return '#F59E0B';
        case 'confirmed': return '#6366F1';
        case 'assigned': return '#0EA5E9';
        case 'delivering': return '#00b0b9';
        case 'deliveried': return '#10B981';
        case 'cancelled': return '#EF4444';
        default: return '#6B7280';
    }
}

const ACTIVE_STATUSES = ['pending', 'confirmed', 'assigned', 'delivering'];

// Thẻ đơn hàng: React.memo + dữ liệu hiển thị tính một lần (useMemo) nên cuộn/refresh không tính lại ngày, chuỗi tên món
const OrderCard = React.memo(({ item, onOpen, onTrack, onReview }) => {
    const { t } = useTranslation();

    const view = useMemo(() => {
        const created = new Date(item.createdAt);
        const date = created.toLocaleDateString('vi-VN') + ' ' + created.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
        const allItemNames = item.items?.map(orderItem => {
            return orderItem.food_id?.name || orderItem.name || t('order.dish', "Món ăn");
        }).join(', ');
        return {
            date,
            allItemNames,
            isDeliveringOrActive: ACTIVE_STATUSES.includes(item.status),
            isCompleted: item.status === 'deliveried',
        };
    }, [item, t]);
    const { date, allItemNames, isDeliveringOrActive, isCompleted } = view;

    const statusText = useMemo(() => {
        switch (item.status) {
            case 'pending': return t('order.status_pending', 'Chờ xác nhận');
            case 'confirmed': return t('order.status_confirmed', 'Quán đang chuẩn bị');
            case 'assigned': return t('order.status_assigned', 'Đã điều tài xế');
            case 'delivering': return t('order.status_delivering', 'Tài xế đang giao');
            case 'deliveried': return t('order.status_delivered', 'Đã nhận hàng');
            case 'cancelled': return t('order.status_cancelled', 'Đã hủy');
            default: return item.status;
        }
    }, [item.status, t]);

    const handleCardPress = useCallback(() => onOpen(item), [item, onOpen]);
    const handleTrack = useCallback(() => onTrack(item), [item, onTrack]);
    const handleReview = useCallback(() => onReview(item), [item, onReview]);

    return (
            <TouchableOpacity
                style={styles.card}
                activeOpacity={0.9}
                onPress={handleCardPress}
            >
                <View style={styles.cardHeader}>
                    <Text style={styles.dateText}>{date}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) + '20', flexDirection: 'row', alignItems: 'center' }]}>
                        {item.status === 'delivering' && (
                            <Ionicons name="car-outline" size={13} color={getStatusColor(item.status)} style={{ marginRight: 4 }} />
                        )}
                        <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>
                            {statusText}
                        </Text>
                    </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.cardBody}>
                    <Text style={styles.summaryText}>
                        {allItemNames}
                    </Text>
                    <Text style={styles.addressText} numberOfLines={2}>
                        <Ionicons name="location-outline" size={14} color="#666" /> {formatFriendlyAddress(item.shipping_address) || t('location.default_address', "Địa chỉ mặc định")}
                    </Text>
                </View>

                <View style={styles.cardFooter}>
                    <View>
                        <Text style={styles.totalLabel}>{t('order.total_amount', 'Tổng tiền')}:</Text>
                        <Text style={styles.totalValue}>{item.total_amount?.toLocaleString('vi-VN')} {t('common.currency', 'đ')}</Text>
                    </View>

                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                        {/* Chỉ hiển thị nút Theo dõi trên bản đồ khi đơn đang chờ/đang giao */}
                        {isDeliveringOrActive && (
                            <TouchableOpacity
                                style={styles.mapTrackBtn}
                                onPress={handleTrack}
                            >
                                <Ionicons name="map-outline" size={14} color="#fff" />
                                <Text style={styles.mapTrackBtnText}> {t('order.track_order', 'Theo dõi')}</Text>
                            </TouchableOpacity>
                        )}

                        {isCompleted && (
                            <TouchableOpacity
                                style={styles.reviewBtn}
                                onPress={handleReview}
                            >
                                <Ionicons name="star" size={13} color="#fff" style={{ marginRight: 4 }} />
                                <Text style={styles.reviewBtnText}>{t('order.review', 'Đánh giá')}</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>
            </TouchableOpacity>
        );
});

export default function OrderHistoryScreen({ navigation }) {
    const { t } = useTranslation();
    const insets = useSafeAreaInsets();
    const bottomSpace = useBottomNavSpace();
    const { userToken, rfToken } = useAuth();
    const authToken = userToken || rfToken;

    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const fetchOrders = async () => {
        if (!authToken) {
            setLoading(false);
            return;
        }
        try {
            const response = await fetch(`${API_BASE_URL}/order`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${authToken}`
                }
            });
            const data = await response.json();
            if (response.ok) {
                // createdAt là chuỗi ISO-8601 nên so sánh chuỗi cho đúng thứ tự thời gian, tránh tạo Date cho mỗi lần so sánh
                const sortedOrders = data.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
                setOrders(sortedOrders);
            }
        } catch (error) {
            console.error("Lỗi mạng:", error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchOrders();
        }, [authToken])
    );

    const onRefresh = () => {
        setRefreshing(true);
        fetchOrders();
    };

    const handleOpen = useCallback((item) => {
        if (ACTIVE_STATUSES.includes(item.status)) {
            navigation.navigate('OrderTracking', { orderId: item._id });
        } else if (item.status === 'deliveried') {
            const firstItem = item.items?.[0]?.food_id;
            if (firstItem) {
                navigation.navigate('ProductDetail', { product: firstItem, orderId: item._id });
            }
        }
    }, [navigation]);

    const handleTrack = useCallback((item) => {
        navigation.navigate('OrderTracking', { orderId: item._id });
    }, [navigation]);

    const handleReview = useCallback((item) => {
        const firstItem = item.items?.[0]?.food_id;
        if (firstItem) {
            navigation.navigate('ProductDetail', { product: firstItem, orderId: item._id });
        } else {
            Alert.alert(t('common.alert', 'Thông báo'), t('order.no_food_to_review', "Không tìm thấy thông tin món ăn để đánh giá."));
        }
    }, [navigation, t]);

    const renderOrderItem = useCallback(({ item }) => (
        <OrderCard item={item} onOpen={handleOpen} onTrack={handleTrack} onReview={handleReview} />
    ), [handleOpen, handleTrack, handleReview]);

    const keyExtractor = useCallback((item) => item._id, []);

    return (
        <View style={styles.container}>
            <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
                <Text style={styles.headerTitle}>{t('order.order_history', 'Lịch sử đơn hàng')}</Text>
            </View>

            {loading ? (
                <ActivityIndicator size="large" color={colors.buttons} style={{ marginTop: 50 }} />
            ) : (
                <FlatList
                    data={orders}
                    keyExtractor={keyExtractor}
                    renderItem={renderOrderItem}
                    contentContainerStyle={[styles.listContent, { paddingBottom: bottomSpace }]}
                    initialNumToRender={6}
                    maxToRenderPerBatch={8}
                    windowSize={5}
                    removeClippedSubviews={Platform.OS === 'android'}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <Ionicons name="receipt-outline" size={60} color="#ccc" />
                            <Text style={styles.emptyText}>{t('order.empty_history', 'Bạn chưa có đơn hàng nào')}</Text>
                        </View>
                    }
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8f9fa' },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
        paddingVertical: 14,
        backgroundColor: '#fff',
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: '#e5e7eb',
    },
    headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#111827', textAlign: 'center' },
    listContent: { padding: 16, paddingBottom: 100 },

    card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#eceff3' },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    dateText: { fontSize: 14, color: '#666' },
    statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
    statusText: { fontSize: 12, fontWeight: 'bold' },

    divider: { height: 1, backgroundColor: '#eee', marginBottom: 12 },

    cardBody: { marginBottom: 12 },
    summaryText: { fontSize: 16, fontWeight: '600', color: '#333', marginBottom: 6, lineHeight: 22 },
    addressText: { fontSize: 13, color: '#666' },

    cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    totalLabel: { fontSize: 12, color: '#666' },
    totalValue: { fontSize: 16, fontWeight: 'bold', color: colors.buttons },

    emptyContainer: { alignItems: 'center', marginTop: 100 },
    emptyText: { marginTop: 16, fontSize: 16, color: '#999' },

    mapTrackBtn: { backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 },
    mapTrackBtnText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
    reviewBtn: { backgroundColor: colors.buttons, flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, minWidth: 80, alignItems: 'center', justifyContent: 'center' },
    reviewBtnText: { color: '#fff', fontSize: 12, fontWeight: 'bold' }
});