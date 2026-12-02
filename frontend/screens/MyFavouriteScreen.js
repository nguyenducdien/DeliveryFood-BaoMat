import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, FlatList, RefreshControl, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '../global/styles';
import HomeHeader from '../components/HomeHeader';
import { useBottomNavSpace } from '../components/BottomNavigation';
import Menu from '../components/Menu';
import { Icon } from 'react-native-elements';

import { useCartState, useCartDispatch } from '../context/CartContext';
import { useFavourite } from '../context/FavouriteContext';
import { API_BASE_URL } from '../api/config';
import { Image as ExpoImage } from 'expo-image';
import { getOptimizedImageUrl } from '../utils/imageOptimizer';

// Bộ định dạng tiền tạo một lần (tạo Intl.NumberFormat cho mỗi hàng rất tốn)
const currencyFormatter = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

function resolveImageUri(imageUrl) {
    if (!imageUrl) return 'https://via.placeholder.com/150';
    const cleanPath = imageUrl.replace(/\\/g, '/');
    if (cleanPath.startsWith('http')) return cleanPath;
    const baseUrl = API_BASE_URL.endsWith('/') ? API_BASE_URL.slice(0, -1) : API_BASE_URL;
    const path = cleanPath.startsWith('/') ? cleanPath.slice(1) : cleanPath;
    return `${baseUrl}/${path}`;
}

// Hàng yêu thích: React.memo + callback ổn định nên chỉ render lại khi dữ liệu món đổi
const FavouriteRow = React.memo(({ product, onPress, onRemove }) => {
    const { t } = useTranslation();
    const handlePress = useCallback(() => onPress(product), [product, onPress]);
    const handleRemove = useCallback(() => onRemove(product), [product, onRemove]);
    const imageSource = useMemo(
        () => ({ uri: getOptimizedImageUrl(resolveImageUri(product.image_url), 180, 180) }),
        [product.image_url]
    );
    const price = product.price ? Number(product.price) : 0;

    return (
        <TouchableOpacity style={styles.itemRow} onPress={handlePress} activeOpacity={0.9}>
            <ExpoImage
                source={imageSource}
                style={styles.itemImage}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={150}
            />
            <View style={styles.itemInfo}>
                <Text style={styles.itemName} numberOfLines={2}>{product.name}</Text>
                <Text style={styles.itemPrice}>{currencyFormatter.format(price)}</Text>
                {product.discount_percent > 0 ? (
                    <Text style={styles.discountText}>{t('product.discount_badge', { percent: product.discount_percent, defaultValue: `Giảm ${product.discount_percent}%` })}</Text>
                ) : (
                    <Text style={styles.itemMeta}>{t('favourite.daily_special', 'Món ngon mỗi ngày')}</Text>
                )}
            </View>
            <TouchableOpacity style={styles.removeButton} activeOpacity={0.7} onPress={handleRemove}>
                <Icon name="trash-can-outline" type="material-community" color="#ff4757" size={24} />
            </TouchableOpacity>
        </TouchableOpacity>
    );
});

export default function MyFavouriteScreen({ navigation }) {
    const { t } = useTranslation();
    const bottomSpace = useBottomNavSpace();
    const [isMenuVisible, setIsMenuVisible] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const { itemCount } = useCartState();
    const { addToCart } = useCartDispatch();
    const cartCount = itemCount;
    // Lấy favourites đã được làm sạch từ Context
    const { favourites, toggleItem, loadFavourites } = useFavourite();

    useEffect(() => {
        const unsubscribe = navigation.addListener('focus', () => {
            loadFavourites();
        });
        return unsubscribe;
    }, [navigation]);

    const onRefresh = async () => {
        setRefreshing(true);
        await loadFavourites();
        setRefreshing(false);
    };

    const handleOpenDetail = useCallback((product) => {
        navigation.navigate("ProductDetail", { product });
    }, [navigation]);

    const renderFavouriteItem = useCallback(({ item }) => (
        <FavouriteRow product={item} onPress={handleOpenDetail} onRemove={toggleItem} />
    ), [handleOpenDetail, toggleItem]);

    // Không dùng getItemLayout: chiều cao hàng phụ thuộc nội dung (tên 1-2 dòng, nhãn giảm giá), giá trị cố định sẽ sai lệch.

    const hasItems = Array.isArray(favourites) && favourites.length > 0;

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
                    <View style={styles.listContainer}>
                        <Text style={styles.listTitle}>{t("favourite.title", "Danh sách yêu thích")} ({favourites.length})</Text>
                        <FlatList
                            data={favourites}
                            keyExtractor={(item, index) => String(item._id || item.id || index)}
                            renderItem={renderFavouriteItem}
                            contentContainerStyle={[styles.listContent, { paddingBottom: bottomSpace }]}
                            showsVerticalScrollIndicator={false}
                            initialNumToRender={8}
                            maxToRenderPerBatch={8}
                            windowSize={5}
                            removeClippedSubviews={Platform.OS === 'android'}
                            refreshControl={
                                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                            }
                        />
                    </View>
                ) : (
                    <View style={styles.emptyContainer}>
                        <Image
                            source={require('../assets/images/14.jpg')}
                            style={styles.emptyImage}
                            resizeMode="contain"
                        />
                        <Text style={styles.title}>{t("favourite.empty", "Danh sách trống!")}</Text>
                        <Text style={styles.subtitle}>
                            {t("favourite.empty_subtitle", "Hãy thả tim các món ăn bạn thích để lưu vào đây nhé.")}
                        </Text>
                        <TouchableOpacity
                            style={styles.shopButton}
                            onPress={() => navigation.navigate('Home')}
                        >
                            <Text style={styles.shopButtonText}>{t("favourite.explore", "Khám phá món ăn")}</Text>
                        </TouchableOpacity>
                    </View>
                )}
            </View>
        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1, backgroundColor: '#fcfdfd'
    },
    content: {
        flex: 1, paddingHorizontal: 20, paddingTop: 10
    },
    listContainer: {
        flex: 1
    },
    listTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: colors.grey1,
        marginBottom: 15,
        marginTop: 10
    },
    listContent:
    {
        paddingBottom: 80
    },
    itemRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'white',
        borderRadius: 16,
        padding: 12,
        marginBottom: 12,
        // Không dùng shadow/elevation (giảm GPU Overdraw)
        borderWidth: 1,
        borderColor: '#eceff3',
    },
    itemImage: {
        width: 70,
        height: 70,
        borderRadius: 12,
        marginRight: 15,
    },
    itemInfo: {
        flex: 1,
        justifyContent: 'center'
    },
    itemName: {
        fontSize: 16,
        fontWeight: '700',
        color: colors.grey1,
        marginBottom: 4
    },
    itemPrice: {
        fontSize: 15,
        fontWeight: 'bold',
        color: colors.buttons,
        marginBottom: 2
    },
    itemMeta: {
        fontSize: 12,
        color: colors.grey3
    },
    discountText: {
        fontSize: 12,
        color: 'green',
        fontWeight: '600'
    },
    removeButton: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#FFF0F0',
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: 10
    },
    emptyContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: -50
    },
    emptyImage: {
        width: 200,
        height: 200,
        marginBottom: 20,
        opacity: 0.8
    },
    title: {
        fontSize: 22,
        fontWeight: '700',
        color: colors.grey1,
        marginBottom: 10
    },
    subtitle: {
        fontSize: 15,
        color: colors.grey3,
        textAlign: 'center',
        lineHeight: 22,
        paddingHorizontal: 40,
        marginBottom: 30
    },
    shopButton: {
        backgroundColor: colors.buttons,
        paddingVertical: 14,
        paddingHorizontal: 30,
        borderRadius: 25,
        elevation: 5
    },
    shopButtonText: {
        color: 'white',
        fontSize: 16,
        fontWeight: 'bold'
    },
});