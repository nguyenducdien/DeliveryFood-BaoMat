import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Dimensions, Platform } from 'react-native';
import { Icon } from 'react-native-elements';
import { useTranslation } from 'react-i18next';
import { colors } from '../../global/styles';
import FoodCard, { FOOD_CARD_VERTICAL_MARGIN } from '../../components/FoodCard';
import { API_BASE_URL } from '../../api/config';
import { useCartDispatch } from '../../context/CartContext';
import { useFavourite } from '../../context/FavouriteContext';

const SCREEN_WIDTH = Dimensions.get("window").width;
const CARD_SPACING = 12;
const CARD_WIDTH = (SCREEN_WIDTH - 40 - CARD_SPACING) / 2;
// Chiều cao ước lượng ban đầu của một DÒNG (2 thẻ); giá trị thật được đo từ thẻ đầu tiên bằng onLayout
const ESTIMATED_ROW_HEIGHT = 262;

const FoodListItem = React.memo(
    ({ item, isLiked, onLike, onAdd, onPress, onMeasure }) => {
        const product = item.product || item;
        const handleLayout = useCallback(
            (e) => onMeasure(e.nativeEvent.layout.height + FOOD_CARD_VERTICAL_MARGIN * 2),
            [onMeasure],
        );
        const handleLike = useCallback(() => onLike(product), [product, onLike]);
        const handleAdd = useCallback(() => onAdd(product), [product, onAdd]);
        const handlePress = useCallback(() => onPress(product), [product, onPress]);
        const cardStyle = { width: CARD_WIDTH, marginHorizontal: 0 };
        const imageUri = product.image_url
            ? product.image_url.startsWith('http')
                ? product.image_url
                : `${API_BASE_URL}/${product.image_url}`
            : 'https://via.placeholder.com/150';

        return (
            <FoodCard
                dishName={product.name}
                price={product.price || 0}
                discountPercent={product.discount_percent || 0}
                image={imageUri}
                liked={isLiked}
                onLike={handleLike}
                onAdd={handleAdd}
                style={cardStyle}
                onPress={handlePress}
                onLayout={onMeasure ? handleLayout : undefined}
            />
        );
    },
    (prevProps, nextProps) => {
        const prevProd = prevProps.item.product || prevProps.item;
        const nextProd = nextProps.item.product || nextProps.item;
        return prevProd._id === nextProd._id && prevProps.isLiked === nextProps.isLiked;
    },
);


export default function FoodListScreen({ navigation, route }) {
    const { t } = useTranslation();
    const insets = useSafeAreaInsets();
    const { title, apiPath } = route.params || {};
    const { addToCart } = useCartDispatch();
    const { toggleItem, isFavourite } = useFavourite();
    const [foods, setFoods] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;
        const fetchData = async () => {
            try {
                setLoading(true);
                const response = await fetch(`${API_BASE_URL}/${apiPath}`);
                const data = await response.json();
                if (isMounted) setFoods(data || []);
            } catch (error) {
                console.error("Lỗi lấy dữ liệu:", error);
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        fetchData();
        return () => { isMounted = false; };
    }, [apiPath]);

    const handleLike = useCallback((product) => {
        toggleItem(product);
    }, [toggleItem]);

    const handleAddToCart = useCallback((product) => {
        addToCart(product);
    }, [addToCart]);

    const handleNavigateDetail = useCallback((product) => {
        navigation.navigate('ProductDetail', { product });
    }, [navigation]);

    // Chiều cao thật của một dòng, đo từ thẻ đầu tiên
    const [rowHeight, setRowHeight] = useState(ESTIMATED_ROW_HEIGHT);
    const handleMeasure = useCallback((height) => {
        const h = Math.round(height);
        setRowHeight((prev) => (Math.abs(prev - h) < 1 ? prev : h));
    }, []);

    const renderItem = useCallback(({ item, index }) => {
        const product = item.product || item;
        const liked = isFavourite(product);
        return (
            <FoodListItem
                item={item}
                isLiked={liked}
                onLike={handleLike}
                onAdd={handleAddToCart}
                onPress={handleNavigateDetail}
                onMeasure={index === 0 ? handleMeasure : undefined}
            />
        );
    }, [isFavourite, handleLike, handleAddToCart, handleNavigateDetail, handleMeasure]);

    const keyExtractor = useCallback((item, index) => {
        return String(item._id || item.id || index);
    }, []);

    // Với numColumns={2}, FlatList coi mỗi DÒNG (2 món) là một item: index ở đây là chỉ số dòng, không phải chỉ số món
    const getItemLayout = useCallback((data, index) => ({
        length: rowHeight,
        offset: rowHeight * index,
        index,
    }), [rowHeight]);

    return (
        <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
            {/* --- HEADER --- */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <Icon name="arrow-left" type="material-community" color={colors.grey1} size={28} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{title || ""}</Text>
                <View style={{ width: 28 }} />
            </View>

            {/* --- LIST --- */}
            {loading ? (
                <ActivityIndicator size="large" color={colors.buttons} style={{ marginTop: 50 }} />
            ) : (
                <FlatList
                    data={foods}
                    keyExtractor={keyExtractor}
                    numColumns={2}
                    renderItem={renderItem}
                    contentContainerStyle={styles.listContent}
                    columnWrapperStyle={styles.columnWrapper}
                    // Đơn vị là DÒNG (mỗi dòng 2 thẻ): dựng ít dòng mỗi đợt để không chiếm quá một frame khi lướt nhanh
                    initialNumToRender={6}
                    maxToRenderPerBatch={4}
                    updateCellsBatchingPeriod={30}
                    windowSize={7}
                    removeClippedSubviews={Platform.OS === 'android'}
                    getItemLayout={getItemLayout}
                    ListEmptyComponent={
                        <View style={styles.center}>
                            <Text>{t("product.empty_list", "Không có món ăn nào.")}</Text>
                        </View>
                    }
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8f9fa',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingBottom: 15,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: colors.grey1,
    },
    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 50
    },
    columnWrapper: {
        justifyContent: 'flex-start',
        paddingHorizontal: 20,
        gap: CARD_SPACING,
    },
    listContent: {
        paddingBottom: 20,
    }
});
