import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useCartDispatch } from '../context/CartContext';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../global/styles';

export default function CheckOutSuccess({ route }) {
    const { t } = useTranslation();
    const navigation = useNavigation();
    const { clearCart } = useCartDispatch();
    const orderId = route?.params?.orderId;

    const handleContinue = async () => {
        try {
            await clearCart();
            navigation.reset({
                index: 0,
                routes: [{ name: "Main" }],
            });
        } catch (error) {
            console.error("Lỗi khi clear giỏ hàng:", error);
            navigation.navigate("Main");
        }
    };

    const handleTrackOrder = async () => {
        try {
            await clearCart();
            if (orderId) {
                navigation.navigate("OrderTracking", { orderId });
            } else {
                navigation.navigate("Main", { screen: "OrderHistoryScreen" });
            }
        } catch (error) {
            navigation.navigate("Main");
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="dark-content" backgroundColor="#fff" />
            <View style={styles.content}>
                <View style={styles.iconCircle}>
                    <Text style={{ fontSize: 50 }}>🎉</Text>
                </View>

                <Text style={styles.thankYouText}>{t("checkout_success.title", "Đặt hàng thành công!")}</Text>

                <Text style={styles.confirmationText}>
                    {t("checkout_success.desc", "Đơn hàng của bạn đang được quán chuẩn bị và shipper sẽ sớm giao đến bạn!")}
                </Text>

                {/* Nút Theo dõi trên Bản đồ (ShopeeFood style) */}
                <TouchableOpacity
                    style={styles.trackButton}
                    onPress={handleTrackOrder}
                    activeOpacity={0.8}
                >
                    <Ionicons name="map-outline" size={20} color="#fff" style={{ marginRight: 8 }} />
                    <Text style={styles.trackButtonText}>{t("checkout_success.track_on_map", "Theo Dõi Đơn Hàng Trên Bản Đồ")}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.continueButton}
                    onPress={handleContinue}
                    activeOpacity={0.8}
                >
                    <Text style={styles.continueButtonText}>{t("checkout_success.continue_shopping", "Tiếp tục mua hàng")}</Text>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
    content: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    successImage: {
        width: '100%',
        height: 250,
        marginBottom: 30,
    },
    thankYouText: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#000',
        marginBottom: 15,
        textAlign: 'center',
    },
    confirmationText: {
        fontSize: 16,
        color: '#666',
        textAlign: 'center',
        marginBottom: 40,
        paddingHorizontal: 20,
        lineHeight: 24,
    },
    continueButton: {
        backgroundColor: '#f3f4f6',
        paddingVertical: 14,
        paddingHorizontal: 40,
        borderRadius: 12,
        width: '100%',
        alignItems: 'center',
    },
    continueButtonText: {
        color: '#4b5563',
        fontSize: 15,
        fontWeight: 'bold',
    },
    trackButton: {
        backgroundColor: colors.primary,
        paddingVertical: 15,
        paddingHorizontal: 20,
        borderRadius: 12,
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
        elevation: 3,
    },
    trackButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
    },
    iconCircle: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: '#fff7ed',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },
});