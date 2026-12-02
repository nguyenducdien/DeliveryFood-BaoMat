import React from 'react'
import { View, Text, StyleSheet, Image, TouchableOpacity, Dimensions } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { colors } from "../../global/styles"
import Swiper from 'react-native-swiper'
import { useTranslation } from 'react-i18next'
import { changeAppLanguage } from "../../i18n"
import CountryFlag from "react-native-country-flag"

export default function SignWelcomeScreen({ navigation }) {
    const { t, i18n } = useTranslation();
    const currentLang = i18n.language || 'vi';

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }} edges={['top', 'bottom']}>
            {/* Top Bar with Language Selector */}
            <View style={styles.topBar}>
                <View style={styles.langToggleContainer}>
                    <TouchableOpacity
                        style={[styles.miniLangBtn, currentLang.startsWith('vi') && styles.miniLangBtnActive]}
                        onPress={() => changeAppLanguage('vi')}
                        activeOpacity={0.8}
                    >
                        <CountryFlag isoCode="vn" size={11} style={styles.miniFlag} />
                        <Text style={[styles.miniLangText, currentLang.startsWith('vi') && styles.miniLangTextActive]}>VI</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.miniLangBtn, currentLang.startsWith('en') && styles.miniLangBtnActive]}
                        onPress={() => changeAppLanguage('en')}
                        activeOpacity={0.8}
                    >
                        <CountryFlag isoCode="gb" size={11} style={styles.miniFlag} />
                        <Text style={[styles.miniLangText, currentLang.startsWith('en') && styles.miniLangTextActive]}>EN</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.miniLangBtn, currentLang.startsWith('zh') && styles.miniLangBtnActive]}
                        onPress={() => changeAppLanguage('zh')}
                        activeOpacity={0.8}
                    >
                        <CountryFlag isoCode="cn" size={11} style={styles.miniFlag} />
                        <Text style={[styles.miniLangText, currentLang.startsWith('zh') && styles.miniLangTextActive]}>ZH</Text>
                    </TouchableOpacity>
                </View>
            </View>

            <View style={styles.header}>
                <Text style={styles.title}>{t('welcome.title', 'Chào mừng đến với Food Delivery')}</Text>
                <Text style={styles.subtitle}>{t('welcome.subtitle', 'Đặt món nhanh chóng • Giao hàng tận nơi')}</Text>
            </View>

            <View style={styles.swiperWrapper}>
                <Swiper
                    showsPagination
                    loop
                    autoplay
                    autoplayTimeout={3.5}
                    dotStyle={styles.dot}
                    activeDotStyle={styles.activeDot}
                    paginationStyle={styles.pagination}
                >
                    <View style={styles.slideCard}>
                        <Image
                            source={{ uri: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?q=80&w=781&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D' }}
                            style={styles.slideImage}
                            resizeMode="cover"
                        />
                    </View>

                    <View style={styles.slideCard}>
                        <Image
                            source={{ uri: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=640&h=400&fit=crop' }}
                            style={styles.slideImage}
                            resizeMode="cover"
                        />
                    </View>

                    <View style={styles.slideCard}>
                        <Image
                            source={{ uri: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=640&h=400&fit=crop' }}
                            style={styles.slideImage}
                            resizeMode="cover"
                        />
                    </View>
                </Swiper>
            </View>

            <View style={styles.actions}>
                <TouchableOpacity
                    style={styles.primaryButton}
                    onPress={() => navigation.navigate('SignIn')}
                >
                    <Text style={styles.primaryButtonText}>{t('welcome.login', 'ĐĂNG NHẬP')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={styles.secondaryButton}
                    onPress={() => navigation.navigate('SignUp')}
                >
                    <Text style={styles.secondaryButtonText}>{t('welcome.register', 'ĐĂNG KÝ')}</Text>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    )
}

const styles = StyleSheet.create({
    topBar: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        paddingHorizontal: 20,
        paddingTop: 10,
    },
    langToggleContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F3F4F6',
        borderRadius: 20,
        padding: 3,
        borderWidth: 1,
        borderColor: '#E5E7EB',
    },
    miniLangBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 14,
    },
    miniLangBtnActive: {
        backgroundColor: '#FFFFFF',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 1,
    },
    miniFlag: {
        borderRadius: 2,
        marginRight: 4,
    },
    miniLangText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#6B7280',
    },
    miniLangTextActive: {
        color: '#00b0b9',
        fontWeight: '700',
    },
    header: {
        paddingTop: 20,
        paddingHorizontal: 20,
        alignItems: 'center'
    },
    title: {
        fontSize: 24,
        color: colors.buttons,
        fontWeight: 'bold',
        textAlign: 'center'
    },
    subtitle: {
        marginTop: 8,
        fontSize: 14,
        color: '#6B7280',
        textAlign: 'center'
    },
    swiperWrapper: {
        flex: 1,
        paddingHorizontal: 20,
        paddingTop: 16
    },
    slideCard: {
        height: 220,
        borderRadius: 16,
        overflow: 'hidden',
        backgroundColor: '#f2f2f2',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.12,
        shadowRadius: 6,
        elevation: 4,
        marginHorizontal: 2
    },
    slideImage: {
        width: '100%',
        height: '100%',
        resizeMode: 'cover'
    },
    dot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: '#E5E7EB',
        marginHorizontal: 4
    },
    activeDot: {
        width: 16,
        height: 6,
        borderRadius: 3,
        backgroundColor: colors.buttons,
        marginHorizontal: 4
    },
    pagination: {
        bottom: -20
    },
    actions: {
        paddingHorizontal: 20,
        paddingBottom: 24,
        gap: 12
    },
    primaryButton: {
        backgroundColor: colors.buttons,
        height: 50,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
        shadowColor: colors.buttons,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 6
    },
    primaryButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold'
    },
    secondaryButton: {
        borderWidth: 1,
        borderColor: colors.buttons,
        height: 50,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#fff'
    },
    secondaryButtonText: {
        color: colors.buttons,
        fontSize: 16,
        fontWeight: 'bold'
    }
})