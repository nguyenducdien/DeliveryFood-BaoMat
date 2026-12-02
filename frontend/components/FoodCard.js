import React, { memo, useMemo } from "react";
import { Text, View, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from "expo-image";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { colors } from "../global/styles";
import i18n from "../i18n";
import { getOptimizedImageUrl } from "../utils/imageOptimizer";

// Lề dọc của thẻ (marginVertical); danh sách dùng hằng này để tính chiều cao một dòng
export const FOOD_CARD_VERTICAL_MARGIN = 8;

const FoodCard = ({
    dishName,
    price,
    discountPercent = 0,
    image,
    liked = false,
    onLike,
    onAdd,
    style,
    onPress,
    onLayout
}) => {
    const rawDiscount = Number(discountPercent) || 0;
    const hasDiscount = rawDiscount > 0;
    const discountRate = rawDiscount > 1 ? rawDiscount / 100 : rawDiscount;
    const displayPercent = Math.round(discountRate * 100);
    const salePrice = hasDiscount ? Math.round(price * (1 - discountRate)) : price;

    // Tối ưu Image Source: Tự động downsample qua CDN (220x220px); cache đệm do expo-image quản lý (cachePolicy)
    const optimizedImageSource = useMemo(() => {
        if (!image) return { uri: "https://via.placeholder.com/150" };
        if (typeof image === "string") {
            return { uri: getOptimizedImageUrl(image, 220, 220) };
        }
        if (image.uri) {
            return {
                ...image,
                uri: getOptimizedImageUrl(image.uri, 220, 220),
            };
        }
        return image; // Local require(...) image
    }, [image]);

    return (
        <TouchableOpacity
            activeOpacity={0.8} 
            onPress={onPress}
            onLayout={onLayout}
            style={[styles.externalContainer, style]} 
        >
            <View style={styles.cardInternal}>
                {/* Badge giảm giá */}
                {hasDiscount && (
                    <View style={styles.discountBadge}>
                        <Text style={styles.discountText}>-{displayPercent}%</Text>
                    </View>
                )}

                {/* Nút yêu thích */}
                <TouchableOpacity style={styles.heartButton} onPress={onLike}>
                    <MaterialCommunityIcons
                        name={liked ? "heart" : "heart-outline"}
                        color={liked ? "#ff4757" : "#cbd5e1"}
                        size={22}
                    />
                </TouchableOpacity>

                <Image
                    source={optimizedImageSource}
                    style={styles.image}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    transition={150}
                />

                <View style={styles.infoContainer}>
                    <Text style={styles.title} numberOfLines={2}>{dishName}</Text>
                    <View style={styles.footer}>
                        <View style={{ flex: 1, marginRight: 4 }}>
                            <Text style={styles.price}>{formatCurrency(salePrice)}</Text>
                            {hasDiscount && (
                                <Text style={styles.originalPrice}>{formatCurrency(price)}</Text>
                            )}
                        </View>
                        <TouchableOpacity style={styles.addButton} onPress={onAdd}>
                            <MaterialCommunityIcons name="plus" color="#fff" size={20} />
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </TouchableOpacity>
    );
};

const formatter = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });

function formatCurrency(v) {
    if (v === undefined || v === null) return `0 ${i18n.t('common.currency', 'đ')}`;
    try {
        return formatter.format(v);
    } catch {
        return `${v} ${i18n.t('common.currency', 'đ')}`;
    }
}

function arePropsEqual(prevProps, nextProps) {
    const prevImageUri = typeof prevProps.image === 'object' ? prevProps.image?.uri : prevProps.image;
    const nextImageUri = typeof nextProps.image === 'object' ? nextProps.image?.uri : nextProps.image;

    return (
        prevProps.dishName === nextProps.dishName &&
        prevProps.price === nextProps.price &&
        prevProps.discountPercent === nextProps.discountPercent &&
        prevProps.liked === nextProps.liked &&
        prevImageUri === nextImageUri &&
        prevProps.onPress === nextProps.onPress &&
        prevProps.onLike === nextProps.onLike &&
        prevProps.onAdd === nextProps.onAdd &&
        prevProps.onLayout === nextProps.onLayout
    );
}

export default memo(FoodCard, arePropsEqual);

const styles = StyleSheet.create({
    externalContainer: {
        backgroundColor: '#ffffff',
        borderRadius: 24,
        marginVertical: FOOD_CARD_VERTICAL_MARGIN,
        marginHorizontal: 5,
        // Không dùng shadow/elevation (giảm GPU Overdraw); viền mảnh giữ thẻ tách khỏi nền
        borderWidth: 1,
        borderColor: '#eceff3',
    },
    cardInternal: {
        padding: 12,
        alignItems: 'center',
        width: '100%',
        overflow: 'hidden', 
        position: 'relative',
    },
    discountBadge: {
        position: 'absolute',
        top: 12,
        left: 12,
        zIndex: 10,
        backgroundColor: '#ff4757',
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 8,
    },
    discountText: {
        color: '#ffffff',
        fontSize: 11,
        fontWeight: '800',
    },
    heartButton: {
        position: 'absolute',
        top: 12,
        right: 12,
        zIndex: 10,
        backgroundColor: 'rgba(255,255,255,0.85)',
        borderRadius: 15,
        padding: 4,
    },
    // Làm phẳng: gộp lớp bọc ảnh vào chính <Image> (bớt 1 View, bớt 1 lớp vẽ), không shadow
    image: {
        width: 110,
        height: 110,
        borderRadius: 55,
        marginTop: 15,
        marginBottom: 10,
    },
    infoContainer: {
        width: '100%',
        paddingHorizontal: 5,
        paddingBottom: 5,
        alignItems: 'flex-start'
    },
    title: {
        fontSize: 15,
        fontWeight: '700',
        color: '#1e293b',
        marginBottom: 6,
        height: 38,
    },
    footer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        // Chiều cao tối thiểu cố định: thẻ có/không có giá gốc gạch ngang vẫn cao bằng nhau (dòng của danh sách có chiều cao ổn định)
        minHeight: 34,
    },
    price: {
        fontSize: 15,
        fontWeight: 'bold',
        color: colors.buttons,
    },
    originalPrice: {
        fontSize: 11,
        color: '#94a3b8',
        textDecorationLine: 'line-through',
        marginTop: 1,
    },
    addButton: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: colors.buttons,
        alignItems: 'center',
        justifyContent: 'center',
    }
});
