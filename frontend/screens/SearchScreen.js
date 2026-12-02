import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { View, StyleSheet, FlatList, TouchableOpacity, Text, ActivityIndicator, Dimensions, Platform } from 'react-native'
import SearchComponent from '../components/SearchComponent'
import FoodCard from '../components/FoodCard'
import Menu from '../components/Menu'
import HomeHeader from '../components/HomeHeader'
import { useBottomNavSpace } from '../components/BottomNavigation'
import { useCartState, useCartDispatch } from '../context/CartContext'
import { useFavourite } from '../context/FavouriteContext'
import { API_BASE_URL } from '../api/config'
import { colors } from '../global/styles'
import { useTranslation } from 'react-i18next'

const { width } = Dimensions.get('window');
const SCREEN_WIDTH = width;
const PADDING = 15; // Padding của container
const GAP = 10;     // Khoảng cách giữa 2 món ăn
const CARD_WIDTH = (SCREEN_WIDTH - (PADDING * 2) - GAP) / 2;
const WRAPPER_STYLE = { width: CARD_WIDTH };
const FULL_WIDTH_STYLE = { width: '100%' };

// Item kết quả tìm kiếm: React.memo + callback ổn định nên gõ phím/đổi yêu thích không render lại cả lưới
const SearchFoodItem = React.memo(({ item, isLiked, onLike, onAdd, onPress }) => {
    const product = item.product || item;
    const handleLike = useCallback(() => onLike(product), [product, onLike]);
    const handleAdd = useCallback(() => onAdd(product), [product, onAdd]);
    const handlePress = useCallback(() => onPress(product), [product, onPress]);
    const imageUri = useMemo(() => {
        if (!product.image_url) return "https://via.placeholder.com/150";
        return product.image_url.startsWith("http")
            ? product.image_url
            : `${API_BASE_URL}/${product.image_url.replace(/\\/g, '/')}`;
    }, [product.image_url]);

    return (
        <View style={WRAPPER_STYLE}>
            <FoodCard
                dishName={product.name}
                price={product.price || 0}
                discountPercent={product.discount_percent || 0}
                image={imageUri}
                liked={isLiked}
                onLike={handleLike}
                onAdd={handleAdd}
                onPress={handlePress}
                // Đảm bảo FoodCard chiếm hết 100% chiều rộng của View bao ngoài nó
                style={FULL_WIDTH_STYLE}
            />
        </View>
    );
});

export default function SearchScreen({ navigation }) {
    const { t } = useTranslation()
    const bottomSpace = useBottomNavSpace()
    const [query, setQuery] = useState('')
    const [searchHistory, setSearchHistory] = useState([])
    const [isMenuVisible, setIsMenuVisible] = useState(false)
    const [foods, setFoods] = useState([])
    const [loading, setLoading] = useState(true)
    const { itemCount } = useCartState()
    const { addToCart } = useCartDispatch()
    const { toggleItem, isFavourite } = useFavourite()

    // Debounce 300ms: không gọi API cho từng phím gõ
    const [debouncedQuery, setDebouncedQuery] = useState('')
    useEffect(() => {
        const id = setTimeout(() => setDebouncedQuery(query.trim()), 300)
        return () => clearTimeout(id)
    }, [query])

    // Một nơi duy nhất tải dữ liệu (danh sách mặc định hoặc kết quả tìm kiếm).
    // AbortController hủy yêu cầu cũ để kết quả cũ không ghi đè kết quả mới.
    useEffect(() => {
        const controller = new AbortController()
        const load = async () => {
            try {
                setLoading(true)
                const url = debouncedQuery
                    ? `${API_BASE_URL}/search?keyword=${encodeURIComponent(debouncedQuery)}`
                    : `${API_BASE_URL}/foods`
                const response = await fetch(url, { signal: controller.signal })
                const data = await response.json()
                setFoods(Array.isArray(data) ? data : [])
                setLoading(false)
            } catch (error) {
                if (error.name !== 'AbortError') {
                    console.error('Error loading foods:', error)
                    setLoading(false)
                }
            }
        }
        load()
        return () => controller.abort()
    }, [debouncedQuery])

    const addToHistory = (text) => {
        const value = text.trim()
        if (!value) return
        setSearchHistory(prev => {
            const filtered = prev.filter(item => item !== value)
            return [value, ...filtered].slice(0, 10)
        })
    }


    const handleLike = useCallback((product) => toggleItem(product), [toggleItem])
    const handleAddToCart = useCallback((product) => addToCart(product), [addToCart])
    const handleOpenDetail = useCallback((product) => {
        navigation.navigate('ProductDetail', { product })
    }, [navigation])

    const renderItem = useCallback(({ item }) => {
        const product = item.product || item
        return (
            <SearchFoodItem
                item={item}
                isLiked={isFavourite(product)}
                onLike={handleLike}
                onAdd={handleAddToCart}
                onPress={handleOpenDetail}
            />
        )
    }, [isFavourite, handleLike, handleAddToCart, handleOpenDetail])

    const keyExtractor = useCallback((item, index) => String(item._id || item.id || index), [])

    return (
        <View style={styles.container}>
            <HomeHeader
                navigation={navigation}
                cartCount={itemCount}
                onMenuPress={() => navigation.navigate("Profile")}
                onCartPress={() => navigation.navigate("MyOrder")}
            />
            <SearchComponent
                query={query}
                onChangeQuery={(text) => {
                    setQuery(text)
                }}
                onSubmit={(text) => {
                    setQuery(text)
                    addToHistory(text)
                }}
            />

            {searchHistory.length > 0 && (
                <View style={styles.historySection}>
                    <View style={styles.historyHeaderRow}>
                        <Text style={styles.historyTitle}>{t('search.history_title', 'Lịch sử tìm kiếm')}</Text>
                        <TouchableOpacity onPress={() => setSearchHistory([])}>
                            <Text style={styles.clearHistoryText}>{t('search.clear_history', 'Xóa lịch sử')}</Text>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.historyContainer}>
                        {searchHistory.map(item => (
                            <TouchableOpacity
                                key={item}
                                style={styles.historyChipWrapper}
                                onPress={() => setQuery(item)}
                            >
                                <Text style={styles.historyChip}>{item}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>
            )}

            {loading ? (
                <ActivityIndicator size="large" color={colors.buttons} style={{ padding: 40 }} />
            ) : (
                <FlatList
                    key={2} // Ép key cố định là 2 để khớp với numColumns
                    data={foods}
                    keyExtractor={keyExtractor}
                    numColumns={2}
                    renderItem={renderItem}
                    contentContainerStyle={[styles.listContent, { paddingBottom: bottomSpace }]}
                    columnWrapperStyle={styles.row}
                    initialNumToRender={8}
                    maxToRenderPerBatch={8}
                    windowSize={5}
                    removeClippedSubviews={Platform.OS === 'android'}
                    ListEmptyComponent={
                        <Text style={styles.emptyText}>{t('search.no_foods_found', 'Không tìm thấy món ăn nào')}</Text>
                    }
                />
            )}
        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f5f8fb'
    },
    listContent: {
        paddingVertical: 12,
        paddingBottom: 80,
        paddingHorizontal: 12,
    },
    historySection: {
        paddingHorizontal: 16,
        paddingTop: 8,
    },
    historyHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 4,
    },
    historyTitle: {
        fontSize: 16,
        fontWeight: '600',
    },
    clearHistoryText: {
        fontSize: 14,
        color: '#ff3b30',
    },
    historyContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
    },
    historyChipWrapper: {
        marginRight: 8,
        marginBottom: 8,
        padding: 8,
        borderRadius: 16,
    },
    historyChip: {
        fontSize: 16,
    },
    row: {
        justifyContent: 'space-between',
        marginBottom: 12,
    },
    card: {
        flex: 1,
        marginHorizontal: 4,
    },
    emptyText: {
        textAlign: 'center',
        padding: 40,
        color: '#888',
        fontSize: 16,
    },
})