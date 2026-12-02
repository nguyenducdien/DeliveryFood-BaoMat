import React, { memo } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, StyleSheet, TouchableOpacity, Image, Platform, StatusBar, Text } from 'react-native';
import { Icon } from 'react-native-elements';
import { useTranslation } from 'react-i18next';
import { colors } from '../global/styles';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../api/config';

const HomeHeader = ({ navigation, cartCount = 0, onMenuPress, onCartPress }) => {
    const { t } = useTranslation();
    const { userInfo } = useAuth();
    const insets = useSafeAreaInsets();

    const guestText = t('header.guest', 'Khách');
    const displayName = userInfo?.name
        ? (userInfo.name.length > 12 ? userInfo.name.substring(0, 12) + '...' : userInfo.name)
        : guestText;

    let avatarSource = { uri: 'https://cdn-icons-png.flaticon.com/512/149/149071.png' };

    if (userInfo?.image_url) {
        const cleanPath = userInfo.image_url.replace(/\\/g, '/');
        if (cleanPath.startsWith('http')) {
            avatarSource = { uri: cleanPath };
        } else {
            const baseUrl = API_BASE_URL.endsWith('/') ? API_BASE_URL.slice(0, -1) : API_BASE_URL;
            const path = cleanPath.startsWith('/') ? cleanPath.slice(1) : cleanPath;
            avatarSource = { uri: `${baseUrl}/${path}` };
        }
    }

    return (
        <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
            <StatusBar barStyle="dark-content" backgroundColor="#fff" />

            <View style={styles.contentContainer}>
                <View style={styles.topRow}>
                    {/* Left: Avatar (like Admin's HeaderLeftButton) */}
                    <TouchableOpacity
                        onPress={onMenuPress}
                        activeOpacity={0.7}
                        style={styles.avatarWrapper}
                    >
                        <Image
                            source={avatarSource}
                            style={styles.avatar}
                            onError={(e) => console.log("Lỗi load ảnh header:", e.nativeEvent.error)}
                        />
                    </TouchableOpacity>

                    {/* Center: Title (like Admin's CustomHeaderTitle) */}
                    <View style={styles.centerTitleContainer}>
                        <Text style={styles.greetingText}>
                            {t('header.greeting', { name: displayName, defaultValue: `Xin chào, ${displayName}!` })}
                        </Text>
                        <Text style={styles.screenTitleText}>
                            Delivery Food
                        </Text>
                    </View>

                    {/* Right: Cart Button (like Admin's HeaderRightButton style but with Cart) */}
                    <TouchableOpacity
                        onPress={onCartPress}
                        activeOpacity={0.7}
                        style={styles.cartButtonWrapper}
                    >
                        <View style={styles.cartContainer}>
                            <Icon
                                type="material-community"
                                name="cart"
                                size={26}
                                color={colors.buttons}
                            />
                            {cartCount > 0 && (
                                <View style={styles.badgeContainer}>
                                    <Text style={styles.badgeText}>
                                        {cartCount > 99 ? '99+' : cartCount}
                                    </Text>
                                </View>
                            )}
                        </View>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#fff',
        paddingBottom: 12,
        // Không dùng shadow/elevation (giảm GPU Overdraw): đã có viền dưới mảnh bên dưới
        zIndex: 100,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: '#e5e7eb',
    },
    contentContainer: {
        paddingHorizontal: 16,
    },
    topRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    avatarWrapper: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatar: {
        width: 34,
        height: 34,
        borderRadius: 17,
        borderWidth: 1,
        borderColor: '#e5e7eb',
    },
    centerTitleContainer: {
        alignItems: 'center',
        flex: 1,
    },
    greetingText: {
        fontSize: 12,
        color: '#6b7280',
        fontWeight: '500',
    },
    screenTitleText: {
        fontSize: 18,
        fontWeight: '700',
        color: '#111827',
    },
    cartButtonWrapper: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    cartContainer: {
        position: 'relative',
        padding: 4,
    },
    badgeContainer: {
        position: 'absolute',
        top: -4,
        right: -4,
        backgroundColor: 'red',
        borderRadius: 8,
        minWidth: 16,
        height: 16,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 2,
        zIndex: 10,
    },
    badgeText: {
        color: '#fff',
        fontSize: 9,
        fontWeight: 'bold',
        textAlign: 'center',
    },
});

export default memo(HomeHeader);