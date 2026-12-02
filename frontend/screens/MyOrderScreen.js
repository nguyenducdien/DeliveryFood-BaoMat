import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { View, Text, StyleSheet, Image, TouchableOpacity, FlatList, Dimensions, Alert, TouchableNativeFeedback, Platform } from 'react-native'
import { Icon } from 'react-native-elements'
import { useTranslation } from 'react-i18next'
import { colors } from '../global/styles'
import HomeHeader from '../components/HomeHeader'
import { useCartState, useCartDispatch } from '../context/CartContext'
import { API_BASE_URL } from '../api/config'
import { Image as ExpoImage } from 'expo-image'
import { getOptimizedImageUrl } from '../utils/imageOptimizer'

const { width } = Dimensions.get('window');

const CartItemRow = React.memo(({ item, onUpdateQuantity, onDelete, onPress }) => {
    const { t } = useTranslation();
    const product = item.food_id;
    if (!product) return null;

    let imageUri = 'https://via.placeholder.com/100';
    if (product.image_url) {
        imageUri = product.image_url.startsWith('http') ? product.image_url : `${API_BASE_URL}/${product.image_url}`;
    }

    const handleSub = useCallback(() => onUpdateQuantity(product._id, 'sub'), [product._id, onUpdateQuantity]);
    const handleAdd = useCallback(() => onUpdateQuantity(product._id, 'add'), [product._id, onUpdateQuantity]);
    const handleDelete = useCallback(() => onDelete(product._id), [product._id, onDelete]);
    const handlePress = useCallback(() => onPress(product), [product, onPress]);

    return (
        <TouchableNativeFeedback onPress={handlePress}>
            <View style={styles.itemRow}>
                <ExpoImage source={{ uri: getOptimizedImageUrl(imageUri, 160, 160) }} style={styles.itemImage} contentFit="cover" cachePolicy="memory-disk" transition={150} />
                <View style={styles.itemInfo}>
                    <Text style={[
                        styles.itemName,
                        !product.is_available && styles.textDisabled
                    ]} numberOfLines={2}>{product.name}</Text>
                    <Text style={[
                        styles.itemPrice,
                        !product.is_available && styles.textDisabled
                    ]}>{item.price?.toLocaleString('vi-VN')} {t("common.currency", "đ")}</Text>
                    <View style={styles.quantityControl}>
                        <TouchableOpacity style={styles.qtyBtn} onPress={handleSub} disabled={!product.is_available}>
                            <Icon name="minus" type="material-community" size={16} color={colors.grey1} />
                        </TouchableOpacity>
                        <Text style={styles.qtyText}>{item.quantity}</Text>
                        <TouchableOpacity style={styles.qtyBtn} onPress={handleAdd} disabled={!product.is_available}>
                            <Icon name="plus" type="material-community" size={16} color={colors.grey1} />
                        </TouchableOpacity>
                    </View>
                </View>
                <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
                    <Icon name="trash-can-outline" type="material-community" color="#ff4757" size={24} />
                </TouchableOpacity>
            </View>
        </TouchableNativeFeedback>
    );
});

export default function MyOrderScreen({ navigation }) {
    const { t } = useTranslation();
    // Lấy hàm getCartAPI để load lại khi vào màn hình
    const { cartItems, itemCount } = useCartState();
    const { updateQuantity, deleteItem, getCartAPI } = useCartDispatch();

    useEffect(() => {
        const unsubscribe = navigation.addListener('focus', () => {
            getCartAPI();
        });
        return unsubscribe;
    }, [navigation, getCartAPI]);

    const validItems = useMemo(() => Array.isArray(cartItems) ? cartItems : [], [cartItems]);
    
    const subtotal = useMemo(() => {
        return validItems.reduce((sum, item) => {
            if (item.food_id?.is_available === false) {
                return sum;
            }
            return sum + (item.price || 0) * (item.quantity || 1);
        }, 0);
    }, [validItems]);

    const hasUnavailableItem = useMemo(() => {
        return validItems.some(item => item.food_id?.is_available === false);
    }, [validItems]);

    const delivery = useMemo(() => subtotal > 0 ? 15000 : 0, [subtotal]);
    const total = useMemo(() => subtotal + delivery, [subtotal, delivery]);

    // --- HÀM CHUYỂN TRANG ---
    const handleCheckout = useCallback(() => {
        if (validItems.length === 0) {
            Alert.alert(t("cart.empty", "Giỏ hàng trống"), t("order.empty_cart", "Vui lòng chọn món ăn"));
            return;
        }
        if (hasUnavailableItem) {
            Alert.alert(
                t("common.alert", "Thông báo"),
                t("cart.has_unavailable_items", "Trong giỏ hàng của bạn có sản phẩm đã hết hàng. Vui lòng bỏ sản phẩm trước khi đặt hàng."),
                [
                    { text: t("common.ok", "OK"), style: "cancel" }
                ]
            );
        } else {
            navigation.navigate('CheckOutScreen');
        }
    }, [navigation, validItems, hasUnavailableItem, t]);



    const handleUpdateQuantity = useCallback((id, action) => {
        updateQuantity(id, action);
    }, [updateQuantity]);

    const handleDeleteItem = useCallback((id) => {
        deleteItem(id);
    }, [deleteItem]);

    const handlePressItem = useCallback((product) => {
        navigation.navigate('ProductDetail', { product });
    }, [navigation]);

    const renderCartItem = useCallback(({ item }) => {
        return (
            <CartItemRow
                item={item}
                onUpdateQuantity={handleUpdateQuantity}
                onDelete={handleDeleteItem}
                onPress={handlePressItem}
            />
        );
    }, [handleUpdateQuantity, handleDeleteItem, handlePressItem]);

    const renderListFooter = useCallback(() => {
        return (
            <View style={styles.orderSummarySection}>
                <View style={styles.summaryCard}>
                    <Text style={styles.summaryTitle}>{t("checkout.title", "Chi tiết thanh toán")}</Text>
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>{t("checkout.subtotal", "Tạm tính")}</Text>
                        <Text style={styles.summaryValue}>{subtotal.toLocaleString('vi-VN')} {t("common.currency", "đ")}</Text>
                    </View>
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>{t("checkout.shipping_fee", "Phí giao hàng")}</Text>
                        <Text style={styles.summaryValue}>{delivery.toLocaleString('vi-VN')} {t("common.currency", "đ")}</Text>
                    </View>
                    <View style={styles.divider} />
                    <View style={styles.summaryRow}>
                        <Text style={styles.totalLabel}>{t("order.total", "Tổng cộng")}</Text>
                        <Text style={styles.totalValue}>{total.toLocaleString('vi-VN')} {t("common.currency", "đ")}</Text>
                    </View>
                </View>

                <TouchableOpacity
                    style={styles.checkoutButton}
                    activeOpacity={0.85}
                    onPress={handleCheckout}
                >
                    <Text style={styles.checkoutButtonText}>{t("checkout.place_order", "Đặt hàng ngay")}</Text>
                </TouchableOpacity>
            </View>
        );
    }, [subtotal, delivery, total, handleCheckout, t]);

    const hasItems = validItems.length > 0;

    return (
        <View style={styles.container}>
            <HomeHeader
                navigation={navigation}
                cartCount={itemCount}
                onMenuPress={() => navigation.navigate("Profile")}
                onCartPress={() => navigation.navigate("MyOrder")}
            />
            <View style={styles.content}>
                {hasItems ? (
                    <FlatList
                        data={validItems}
                        keyExtractor={(item) => item._id}
                        renderItem={renderCartItem}
                        ListHeaderComponent={
                            <View style={styles.headerRow}>
                                <Text style={styles.pageTitle}>{t("cart.title", "Giỏ hàng")} ({itemCount})</Text>
                            </View>
                        }
                        ListFooterComponent={renderListFooter}
                        contentContainerStyle={styles.listContent}
                        showsVerticalScrollIndicator={false}
                        initialNumToRender={8}
                        maxToRenderPerBatch={10}
                        windowSize={5}
                        removeClippedSubviews={Platform.OS === 'android'}
                    />
                ) : (
                    <View style={styles.emptyStateContainer}>
                        <Image source={require('../assets/images/13.jpg')} style={styles.emptyImage} resizeMode="contain" />
                        <Text style={styles.emptyTitle}>{t("cart.empty", "Giỏ hàng trống!")}</Text>
                        <TouchableOpacity style={styles.shopNowButton} onPress={() => navigation.navigate('Main', { screen: 'Home' })}>
                            <Text style={styles.shopNowText}>{t("cart.explore_foods", "Khám phá món ăn")}</Text>
                        </TouchableOpacity>
                    </View>
                )}
            </View>
        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#fcfdfd' },
    content: { flex: 1 },
    listContent: { paddingHorizontal: 20, paddingBottom: 40 },
    headerRow: { paddingTop: 15, paddingBottom: 15 },
    pageTitle: { fontSize: 24, fontWeight: 'bold', color: colors.grey1 },
    itemRow: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 16, padding: 12, marginBottom: 12, alignItems: 'center', borderWidth: 1, borderColor: '#eceff3' },
    itemImage: { width: 70, height: 70, borderRadius: 12 },
    itemInfo: { flex: 1, marginLeft: 15, justifyContent: 'center' },
    itemName: { fontSize: 16, fontWeight: '600', color: '#1a1a1a', marginBottom: 4 },
    itemPrice: { fontSize: 15, fontWeight: '700', color: colors.buttons, marginBottom: 8 },
    textDisabled: { textDecorationLine: 'line-through', color: 'gray' },
    quantityControl: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f3f4f6', borderRadius: 8, alignSelf: 'flex-start', padding: 2 },
    qtyBtn: { width: 28, height: 28, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff', borderRadius: 6, borderWidth: 1, borderColor: '#eceff3' },
    qtyText: { marginHorizontal: 12, fontSize: 14, fontWeight: 'bold', color: colors.grey1 },
    deleteButton: { padding: 8, backgroundColor: '#fff0f1', borderRadius: 10, marginLeft: 10 },
    orderSummarySection: {
        marginTop: 10,
        marginBottom: 20,
    },
    summaryCard: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 18,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: '#f0f0f0',
    },
    summaryTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: colors.grey1,
        marginBottom: 14,
    },
    summaryRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    summaryLabel: {
        fontSize: 14,
        color: colors.grey2,
    },
    summaryValue: {
        fontSize: 14,
        color: colors.grey1,
        fontWeight: '600',
    },
    divider: {
        height: 1,
        backgroundColor: '#edf2f7',
        marginVertical: 8,
    },
    totalLabel: {
        fontSize: 16,
        fontWeight: 'bold',
        color: colors.grey1,
    },
    totalValue: {
        fontSize: 18,
        fontWeight: 'bold',
        color: colors.buttons,
    },
    checkoutButton: {
        backgroundColor: colors.buttons,
        borderRadius: 16,
        paddingVertical: 16,
        alignItems: 'center',
        shadowColor: colors.buttons,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 4,
    },
    checkoutButtonText: {
        color: '#fff',
        fontSize: 17,
        fontWeight: 'bold',
    },
    emptyStateContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40, marginTop: -50 },
    emptyImage: { width: width * 0.6, height: width * 0.6, marginBottom: 20 },
    emptyTitle: { fontSize: 22, fontWeight: 'bold', color: colors.grey1, marginBottom: 10 },
    shopNowButton: { backgroundColor: colors.buttons, paddingHorizontal: 30, paddingVertical: 14, borderRadius: 30 },
    shopNowText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
});