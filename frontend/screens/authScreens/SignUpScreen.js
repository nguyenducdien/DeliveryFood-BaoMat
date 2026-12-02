import React, { useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, } from 'react-native'
import { colors, parameters, title } from "../../global/styles"
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { Icon } from 'react-native-elements'
import * as Animatable from 'react-native-animatable'
import Header from '../../components/Header'
import { API_BASE_URL } from '../../api/config';
import { useTranslation } from 'react-i18next';
import { changeAppLanguage } from '../../i18n';
import CountryFlag from "react-native-country-flag";

export default function SignUpScreen({ navigation }) {
    const insets = useSafeAreaInsets();
    const { t, i18n } = useTranslation();
    const currentLang = i18n.language || 'vi';
    const [isLoading, setIsLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false)
    const [showConfirmPassword, setShowConfirmPassword] = useState(false)
    const [formData, setFormData] = useState({
        phone: '',
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        confirmPassword: ''
    })
    const [errors, setErrors] = useState({})
    const [touched, setTouched] = useState({})

    const validateEmail = (email) => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        return emailRegex.test(email)
    }

    const validatePhone = (phone) => {
        const phoneRegex = /^[0-9]{10}$/
        return phoneRegex.test(phone.replace(/\s/g, ''))
    }

    const validateForm = () => {
        const newErrors = {}

        if (!formData.phone.trim()) {
            newErrors.phone = t('signup.phone_required', 'Vui lòng nhập số điện thoại')
        } else if (!validatePhone(formData.phone)) {
            newErrors.phone = t('signup.phone_digits', 'Số điện thoại phải có 10 chữ số')
        }

        if (!formData.firstName.trim()) {
            newErrors.firstName = t('signup.first_name_required', 'Vui lòng nhập họ')
        }

        if (!formData.lastName.trim()) {
            newErrors.lastName = t('signup.last_name_required', 'Vui lòng nhập tên')
        }

        if (!formData.email.trim()) {
            newErrors.email = t('signup.email_required', 'Vui lòng nhập email')
        } else if (!validateEmail(formData.email)) {
            newErrors.email = t('signup.invalid_email', 'Email không hợp lệ')
        }

        if (!formData.password) {
            newErrors.password = t('signup.password_required', 'Vui lòng nhập mật khẩu')
        } else if (formData.password.length < 6) {
            newErrors.password = t('signup.password_min', 'Mật khẩu phải có ít nhất 6 ký tự')
        }

        if (!formData.confirmPassword) {
            newErrors.confirmPassword = t('signup.confirm_password_required', 'Vui lòng xác nhận mật khẩu')
        } else if (formData.password !== formData.confirmPassword) {
            newErrors.confirmPassword = t('signup.password_mismatch', 'Mật khẩu không khớp')
        }

        setErrors(newErrors)
        return Object.keys(newErrors).length === 0
    }

    const handleSignUp = async () => {
        if (!validateForm()) return;

        setIsLoading(true);

        try {
            const response = await fetch(`${API_BASE_URL}/auth/register`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    phone: formData.phone,
                    firstName: formData.firstName,
                    lastName: formData.lastName,
                    email: formData.email,
                    password: formData.password
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || t('auth.register_failed', 'Đăng ký thất bại. Vui lòng thử lại.'));
            }

            // Registration successful
            Alert.alert(
                t('signup.success_title', 'Thành công'),
                t('signup.success_desc', 'Đăng ký tài khoản thành công! Vui lòng đăng nhập để tiếp tục.'),
                [
                    {
                        text: t('common.ok', 'Đồng ý'),
                        onPress: () => navigation.navigate('SignIn')
                    }
                ]
            );
        } catch (error) {
            console.error('Signup error:', error);
            Alert.alert(t('common.error', 'Lỗi'), error.message || t('common.server_error', 'Có lỗi xảy ra khi đăng ký. Vui lòng thử lại sau.'));
        } finally {
            setIsLoading(false);
        }
    }

    const handleBlur = (field) => {
        setTouched(prev => ({
            ...prev,
            [field]: true
        }))

        // Validate single field
        const newErrors = { ...errors }

        if (field === 'phone') {
            if (!formData.phone.trim()) {
                newErrors.phone = t('signup.phone_required', 'Vui lòng nhập số điện thoại')
            } else if (!validatePhone(formData.phone)) {
                newErrors.phone = t('signup.phone_digits', 'Số điện thoại phải có 10 chữ số')
            } else {
                delete newErrors.phone
            }
        } else if (field === 'email') {
            if (!formData.email.trim()) {
                newErrors.email = t('signup.email_required', 'Vui lòng nhập email')
            } else if (!validateEmail(formData.email)) {
                newErrors.email = t('signup.invalid_email', 'Email không hợp lệ')
            } else {
                delete newErrors.email
            }
        } else if (field === 'password') {
            if (!formData.password) {
                newErrors.password = t('signup.password_required', 'Vui lòng nhập mật khẩu')
            } else if (formData.password.length < 6) {
                newErrors.password = t('signup.password_min', 'Mật khẩu phải có ít nhất 6 ký tự')
            } else {
                delete newErrors.password
            }
        } else if (field === 'confirmPassword') {
            if (!formData.confirmPassword) {
                newErrors.confirmPassword = t('signup.confirm_password_required', 'Vui lòng xác nhận mật khẩu')
            } else if (formData.password !== formData.confirmPassword) {
                newErrors.confirmPassword = t('signup.password_mismatch', 'Mật khẩu không khớp')
            } else {
                delete newErrors.confirmPassword
            }
        } else if (field === 'firstName' || field === 'lastName') {
            if (!formData[field].trim()) {
                newErrors[field] = field === 'firstName' ? t('signup.first_name_required', 'Vui lòng nhập họ') : t('signup.last_name_required', 'Vui lòng nhập tên')
            } else {
                delete newErrors[field]
            }
        }

        setErrors(newErrors)
    }

    const isFormValid = () => {
        return formData.phone.trim() &&
            formData.firstName.trim() &&
            formData.lastName.trim() &&
            validateEmail(formData.email) &&
            formData.password.length >= 6 &&
            formData.password === formData.confirmPassword &&
            Object.keys(errors).length === 0
    }

    return (
        <View style={styles.container}>
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                style={{ flex: 1 }}
            >
                <View style={[styles.topHeaderBar, { paddingTop: insets.top + 8 }]}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                        <Icon name="arrow-left" type="material-community" size={24} color="#00b0b9" />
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

                <ScrollView showsVerticalScrollIndicator={false}>
                    <View style={styles.content}>
                        <Animatable.View animation="fadeInDown" duration={500}>
                            <View style={styles.titleContainer}>
                                <Text style={title}>{t('signup.title', 'Đăng ký')}</Text>
                            </View>
                        </Animatable.View>

                        <View style={styles.formContainer}>
                            <Animatable.View animation="fadeInLeft" duration={600} delay={100}>
                                <View>
                                    <View style={[
                                        styles.inputContainer,
                                        errors.phone && touched.phone && styles.inputContainerError
                                    ]}>
                                        <Icon
                                            name="phone"
                                            style={styles.icon}
                                            type="material"
                                            size={20}
                                            color="white"
                                        />
                                        <TextInput
                                            style={styles.textInput}
                                            placeholder={t('signup.phone', 'Số điện thoại')}
                                            placeholderTextColor={colors.grey3}
                                            keyboardType="phone-pad"
                                            value={formData.phone}
                                            onChangeText={(value) => setFormData({ ...formData, phone: value })}
                                            onBlur={() => handleBlur('phone')}
                                        />
                                    </View>
                                    {errors.phone && touched.phone && (
                                        <Text style={styles.errorText}>{errors.phone}</Text>
                                    )}
                                </View>
                            </Animatable.View>

                            <Animatable.View animation="fadeInLeft" duration={600} delay={150}>
                                <View>
                                    <View style={[
                                        styles.inputContainer,
                                        errors.firstName && touched.firstName && styles.inputContainerError
                                    ]}>
                                        <Icon
                                            name="person"
                                            style={styles.icon}
                                            type="material"
                                            size={20}
                                            color="white"
                                        />
                                        <TextInput
                                            style={styles.textInput}
                                            placeholder={t('signup.first_name', 'Họ')}
                                            placeholderTextColor={colors.grey3}
                                            value={formData.firstName}
                                            onChangeText={(value) => setFormData({ ...formData, firstName: value })}
                                            onBlur={() => handleBlur('firstName')}
                                        />
                                    </View>
                                    {errors.firstName && touched.firstName && (
                                        <Text style={styles.errorText}>{errors.firstName}</Text>
                                    )}
                                </View>
                            </Animatable.View>

                            <Animatable.View animation="fadeInLeft" duration={600} delay={200}>
                                <View>
                                    <View style={[
                                        styles.inputContainer,
                                        errors.lastName && touched.lastName && styles.inputContainerError
                                    ]}>
                                        <Icon
                                            name="person-outline"
                                            style={styles.icon}
                                            type="material"
                                            size={20}
                                            color="white"
                                        />
                                        <TextInput
                                            style={styles.textInput}
                                            placeholder={t('signup.last_name', 'Tên')}
                                            placeholderTextColor={colors.grey3}
                                            value={formData.lastName}
                                            onChangeText={(value) => setFormData({ ...formData, lastName: value })}
                                            onBlur={() => handleBlur('lastName')}
                                        />
                                    </View>
                                    {errors.lastName && touched.lastName && (
                                        <Text style={styles.errorText}>{errors.lastName}</Text>
                                    )}
                                </View>
                            </Animatable.View>

                            <Animatable.View animation="fadeInLeft" duration={600} delay={250}>
                                <View>
                                    <View style={[
                                        styles.inputContainer,
                                        errors.email && touched.email && styles.inputContainerError
                                    ]}>
                                        <Icon
                                            name="email"
                                            style={styles.icon}
                                            type="material"
                                            size={20}
                                            color="white"
                                        />
                                        <TextInput
                                            style={styles.textInput}
                                            placeholder={t('signup.email', 'Email')}
                                            placeholderTextColor={colors.grey3}
                                            keyboardType="email-address"
                                            autoCapitalize="none"
                                            value={formData.email}
                                            onChangeText={(value) => setFormData({ ...formData, email: value })}
                                            onBlur={() => handleBlur('email')}
                                        />
                                    </View>
                                    {errors.email && touched.email && (
                                        <Text style={styles.errorText}>{errors.email}</Text>
                                    )}
                                </View>
                            </Animatable.View>

                            <Animatable.View animation="fadeInLeft" duration={600} delay={300}>
                                <View>
                                    <View style={[
                                        styles.inputContainer,
                                        errors.password && touched.password && styles.inputContainerError
                                    ]}>
                                        <Icon
                                            name="lock"
                                            style={styles.icon}
                                            type="material"
                                            size={20}
                                            color="white"
                                        />
                                        <TextInput
                                            style={styles.textInput}
                                            placeholder={t('signup.password', 'Mật khẩu')}
                                            placeholderTextColor={colors.grey3}
                                            secureTextEntry={!showPassword}
                                            value={formData.password}
                                            onChangeText={(value) => setFormData({ ...formData, password: value })}
                                            onBlur={() => handleBlur('password')}
                                        />
                                        <TouchableOpacity
                                            onPress={() => setShowPassword(!showPassword)}
                                            style={styles.eyeIcon}
                                        >
                                            <Icon
                                                name={showPassword ? "visibility" : "visibility-off"}
                                                iconStyle={{ color: colors.grey3 }}
                                                type="material"
                                                size={20}
                                            />
                                        </TouchableOpacity>
                                    </View>
                                    {errors.password && touched.password && (
                                        <Text style={styles.errorText}>{errors.password}</Text>
                                    )}
                                </View>
                            </Animatable.View>

                            <Animatable.View animation="fadeInLeft" duration={600} delay={350}>
                                <View>
                                    <View style={[
                                        styles.inputContainer,
                                        errors.confirmPassword && touched.confirmPassword && styles.inputContainerError
                                    ]}>
                                        <Icon
                                            name="lock-outline"
                                            style={styles.icon}
                                            type="material"
                                            size={20}
                                            color="white"
                                        />
                                        <TextInput
                                            style={styles.textInput}
                                            placeholder={t('signup.confirm_password', 'Gõ lại mật khẩu')}
                                            placeholderTextColor={colors.grey3}
                                            secureTextEntry={!showConfirmPassword}
                                            value={formData.confirmPassword}
                                            onChangeText={(value) => setFormData({ ...formData, confirmPassword: value })}
                                            onBlur={() => handleBlur('confirmPassword')}
                                        />
                                        <TouchableOpacity
                                            onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                                            style={styles.eyeIcon}
                                        >
                                            <Icon
                                                name={showConfirmPassword ? "visibility" : "visibility-off"}
                                                iconStyle={{ color: colors.grey3 }}
                                                type="material"
                                                size={20}
                                            />
                                        </TouchableOpacity>
                                    </View>
                                    {errors.confirmPassword && touched.confirmPassword && (
                                        <Text style={styles.errorText}>{errors.confirmPassword}</Text>
                                    )}
                                </View>
                            </Animatable.View>

                            <Animatable.View animation="fadeInUp" duration={600} delay={400}>
                                <TouchableOpacity
                                    style={[styles.button, (!isFormValid() || isLoading) && styles.buttonDisabled]}
                                    onPress={handleSignUp}
                                    disabled={!isFormValid() || isLoading}
                                >
                                    {isLoading ? (
                                        <ActivityIndicator color="#ffffffff" />
                                    ) : (
                                        <Text style={styles.buttonText}>{t('signup.submit', 'ĐĂNG KÝ')}</Text>
                                    )}
                                </TouchableOpacity>
                            </Animatable.View>

                            <View style={styles.signInContainer}>
                                <Text style={styles.signInText}>{t('signup.already_have_account', 'Đã có tài khoản? ')}</Text>
                                <TouchableOpacity onPress={() => navigation.navigate('SignIn')}>
                                    <Text style={styles.signInLink}>{t('signup.login_now', 'Đăng nhập')}</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff'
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
        backgroundColor: '#F3F4F6',
        alignItems: 'center',
        justifyContent: 'center',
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
    content: {
        paddingHorizontal: 20,
        paddingTop: 10
    },
    titleContainer: {
        marginTop: 10,
        marginBottom: 10
    },
    subtitleContainer: {
        marginBottom: 30
    },
    text1: {
        color: colors.grey2,
        fontSize: 16,
        lineHeight: 22
    },
    formContainer: {
        marginTop: 10
    },
    buttonText: {
        color: '#ffffffff',
        textAlign: 'center',
        fontSize: 16,
        fontWeight: 'bold',
        width: '100%',
    },
    inputContainer: {
        flexDirection: 'row',
        paddingTop: 10,
        paddingLeft: 15,
        paddingRight: 10,
        borderBottomWidth: 1,
        borderBottomColor: colors.grey4,
        paddingBottom: 10,
        marginBottom: 25,
        alignItems: 'center',
        backgroundColor: '#e9f3f6',
        borderRadius: 12
    },

    icon: {
        marginRight: 10,
        backgroundColor: '#00b0b9',
        color: '#ffffff',
        borderRadius: 5,
        padding: 5
    },
    errorText: {
        color: '#ff4444',
        fontSize: 12,
        marginLeft: 15,
        marginBottom: 10,
        marginTop: 2
    },
    textInput: {
        flex: 1,
        paddingLeft: 10,
        fontSize: 16,
        color: colors.grey1,
        backgroundColor: '#e9f3f6'
    },
    eyeIcon: {
        padding: 5
    },
    button: {
        backgroundColor: '#00b0b9',
        padding: 15,
        borderRadius: 10,
        alignItems: 'center',
        marginBottom: 20,
    },
    buttonDisabled: {
        opacity: 0.6,
        shadowOpacity: 0,
        elevation: 0,
    },
    signUpButtonText: {
        color: '#ffffff',
        fontWeight: 'bold',
        fontSize: 16,
    },
    signUpButtonTextDisabled: {
        color: colors.grey3,
    },
    signInContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 10,
        marginBottom: 30
    },
    signInText: {
        color: colors.grey2,
        fontSize: 14
    },
    signInLink: {
        color: colors.buttons,
        fontSize: 14,
        fontWeight: 'bold'
    }
})

