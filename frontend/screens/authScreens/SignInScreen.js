import React, { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    TextInput,
    Alert,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    ScrollView
} from 'react-native';
import { colors } from "../../global/styles";
import { Icon } from 'react-native-elements';
import * as Animatable from 'react-native-animatable';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { changeAppLanguage } from '../../i18n';
import CountryFlag from "react-native-country-flag";

export default function SignInScreen({ navigation }) {
    const insets = useSafeAreaInsets();
    const { t, i18n } = useTranslation();
    const currentLang = i18n.language || 'vi';
    const { login, isLoading } = useAuth();
    const [showPassword, setShowPassword] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [errors, setErrors] = useState({
        email: '',
        password: '',
        general: '',
    });

    const validateEmail = (value) => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(value.trim());
    };

    const handleEmailChange = (text) => {
        setEmail(text);
        if (errors.email || errors.general) {
            setErrors((prev) => ({ ...prev, email: '', general: '' }));
        }
    };

    const handlePasswordChange = (text) => {
        setPassword(text);
        if (errors.password || errors.general) {
            setErrors((prev) => ({ ...prev, password: '', general: '' }));
        }
    };

    const handleLogin = async () => {
        const trimmedEmail = email.trim();
        const trimmedPassword = password;
        const newErrors = { email: '', password: '', general: '' };
        let hasError = false;

        // 1. Kiểm tra Email trống hoặc sai định dạng
        if (!trimmedEmail) {
            newErrors.email = t('auth.email_required', 'Vui lòng nhập địa chỉ email.');
            hasError = true;
        } else if (!validateEmail(trimmedEmail)) {
            newErrors.email = t('auth.invalid_email', 'Email không đúng định dạng (ví dụ: user@example.com).');
            hasError = true;
        }

        // 2. Kiểm tra Mật khẩu trống hoặc quá ngắn
        if (!trimmedPassword) {
            newErrors.password = t('auth.password_required', 'Vui lòng nhập mật khẩu.');
            hasError = true;
        } else if (trimmedPassword.length < 6) {
            newErrors.password = t('auth.password_min_length', 'Mật khẩu phải có ít nhất 6 ký tự.');
            hasError = true;
        }

        if (hasError) {
            setErrors(newErrors);
            return;
        }

        setErrors({ email: '', password: '', general: '' });

        try {
            const result = await login(trimmedEmail, trimmedPassword);
            if (result?.success) {
                // Đăng nhập thành công, AuthContext sẽ tự động cập nhật userToken và điều hướng
            } else if (result?.error) {
                const errorText = result.error;
                const updatedErrors = { email: '', password: '', general: errorText };

                // Nhận diện lỗi tài khoản hoặc mật khẩu để bôi đỏ viền input tương ứng
                const lowerErr = errorText.toLowerCase();
                if (lowerErr.includes('mật khẩu') || lowerErr.includes('password')) {
                    updatedErrors.password = errorText;
                } else if (lowerErr.includes('tài khoản') || lowerErr.includes('email') || lowerErr.includes('account')) {
                    updatedErrors.email = errorText;
                }

                setErrors(updatedErrors);
                Alert.alert(t('auth.login_failed', 'Đăng nhập thất bại'), errorText);
            }
        } catch (error) {
            console.error('Login error:', error);
            const msg = error.message || t('common.server_error', 'Đã xảy ra sự cố không xác định khi đăng nhập.');
            setErrors((prev) => ({ ...prev, general: msg }));
            Alert.alert(t('common.error', 'Lỗi'), msg);
        }
    };

    return (
        <View style={styles.container}>
            <View style={[styles.topHeaderBar, { paddingTop: insets.top + 8 }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <Icon name="arrow-left" type="material-community" size={24} color="#ffffff" />
                </TouchableOpacity>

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
                <Text style={styles.title}>{t('auth.login_title', 'Đăng nhập')}</Text>
                <Text style={styles.subtitle}>{t('auth.welcome_back_subtitle', 'Chào mừng bạn quay trở lại với Delivery Food!')}</Text>
            </View>

            <Animatable.View
                animation="fadeInUpBig"
                style={styles.footer}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    keyboardVerticalOffset={Platform.OS === 'ios' ? 20 : 0}
                >
                    <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
                        {/* Thông báo lỗi tổng quát */}
                        {errors.general ? (
                            <Animatable.View animation="shake" duration={500} style={styles.generalErrorBanner}>
                                <Icon
                                    name="alert-circle"
                                    type="material-community"
                                    size={20}
                                    color="#d32f2f"
                                />
                                <Text style={styles.generalErrorText}>{errors.general}</Text>
                            </Animatable.View>
                        ) : null}

                        {/* Input Email */}
                        <View
                            style={[
                                styles.inputContainer,
                                errors.email ? styles.inputContainerError : null
                            ]}
                        >
                            <Icon
                                name="email"
                                type="material-community"
                                size={20}
                                color="#ffffff"
                                style={styles.icon}
                            />
                            <TextInput
                                placeholder={t('auth.email_placeholder', 'Email của bạn')}
                                placeholderTextColor="#86939e"
                                style={styles.input}
                                value={email}
                                onChangeText={handleEmailChange}
                                autoCapitalize="none"
                                keyboardType="email-address"
                                editable={!isLoading}
                            />
                        </View>
                        {errors.email ? (
                            <Text style={styles.fieldErrorText}>{errors.email}</Text>
                        ) : null}

                        {/* Input Mật khẩu */}
                        <View
                            style={[
                                styles.inputContainer,
                                errors.password ? styles.inputContainerError : null
                            ]}
                        >
                            <Icon
                                name="lock"
                                type="material-community"
                                size={20}
                                color="#ffffff"
                                style={styles.icon}
                            />
                            <TextInput
                                placeholder={t('auth.password_label', 'Mật khẩu')}
                                placeholderTextColor="#86939e"
                                style={styles.input}
                                secureTextEntry={!showPassword}
                                value={password}
                                onChangeText={handlePasswordChange}
                                editable={!isLoading}
                            />
                            <TouchableOpacity
                                onPress={() => setShowPassword(!showPassword)}
                                style={styles.eyeIcon}
                                activeOpacity={0.7}
                            >
                                <Icon
                                    name={showPassword ? 'eye-off' : 'eye'}
                                    type="material-community"
                                    size={22}
                                    color={colors.grey1}
                                />
                            </TouchableOpacity>
                        </View>
                        {errors.password ? (
                            <Text style={styles.fieldErrorText}>{errors.password}</Text>
                        ) : null}

                        {/* Nút Đăng nhập */}
                        <TouchableOpacity
                            style={[
                                styles.signInButton,
                                isLoading && styles.signInButtonDisabled
                            ]}
                            onPress={handleLogin}
                            disabled={isLoading}
                            activeOpacity={0.8}
                        >
                            {isLoading ? (
                                <ActivityIndicator color="#ffffff" />
                            ) : (
                                <Text style={styles.signInButtonText}>{t('auth.login_btn', 'ĐĂNG NHẬP')}</Text>
                            )}
                        </TouchableOpacity>

                        {/* Điều hướng Đăng ký */}
                        <View style={styles.signUpContainer}>
                            <Text style={styles.signUpText}>{t('auth.dont_have_account', 'Bạn chưa có tài khoản? ')}</Text>
                            <TouchableOpacity
                                onPress={() => navigation.navigate('SignUp')}
                                disabled={isLoading}
                            >
                                <Text style={styles.signUpLink}>{t('auth.register_now', 'Đăng ký ngay')}</Text>
                            </TouchableOpacity>
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </Animatable.View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#00b0b9',
    },
    topHeaderBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingBottom: 4,
    },
    backButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    langToggleContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.25)',
        borderRadius: 20,
        padding: 3,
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
        color: '#FFFFFF',
    },
    miniLangTextActive: {
        color: '#00b0b9',
        fontWeight: '700',
    },
    header: {
        flex: 1,
        justifyContent: 'flex-end',
        paddingHorizontal: 24,
        paddingBottom: 24,
    },
    title: {
        color: '#ffffff',
        fontSize: 32,
        fontWeight: 'bold',
        letterSpacing: 0.5,
    },
    subtitle: {
        color: 'rgba(255, 255, 255, 0.9)',
        fontSize: 14,
        marginTop: 6,
    },
    footer: {
        flex: 3,
        backgroundColor: '#ffffff',
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        paddingHorizontal: 24,
        paddingTop: 32,
        paddingBottom: 20,
    },
    generalErrorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#ffebee',
        borderColor: '#ffcdd2',
        borderWidth: 1,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        marginBottom: 18,
    },
    generalErrorText: {
        color: '#d32f2f',
        fontSize: 13,
        fontWeight: '600',
        marginLeft: 8,
        flex: 1,
    },
    inputContainer: {
        flexDirection: 'row',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderWidth: 1.5,
        borderColor: '#e2e8f0',
        marginBottom: 6,
        alignItems: 'center',
        backgroundColor: '#f8fafc',
        borderRadius: 12,
    },
    inputContainerError: {
        borderColor: '#ef4444',
        backgroundColor: '#fef2f2',
    },
    icon: {
        marginRight: 8,
        backgroundColor: '#00b0b9',
        borderRadius: 8,
        padding: 6,
    },
    input: {
        flex: 1,
        paddingLeft: 8,
        color: '#1f2937',
        fontSize: 15,
        height: 44,
    },
    eyeIcon: {
        padding: 6,
    },
    fieldErrorText: {
        color: '#ef4444',
        fontSize: 12,
        fontWeight: '500',
        marginBottom: 12,
        marginLeft: 6,
    },
    signInButton: {
        backgroundColor: '#00b0b9',
        height: 50,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 10,
        marginBottom: 20,
        shadowColor: '#00b0b9',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
        elevation: 3,
    },
    signInButtonDisabled: {
        opacity: 0.65,
    },
    signInButtonText: {
        color: '#ffffff',
        fontWeight: 'bold',
        fontSize: 16,
        letterSpacing: 0.5,
    },
    signUpContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 10,
        marginBottom: 20,
    },
    signUpText: {
        color: '#6b7280',
        fontSize: 14,
    },
    signUpLink: {
        color: '#00b0b9',
        fontWeight: 'bold',
        fontSize: 14,
    },
});