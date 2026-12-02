import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
  Keyboard,
  LayoutAnimation,
  UIManager,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { useTranslation } from "react-i18next";
import { changeAppLanguage } from "../i18n";
import CountryFlag from "react-native-country-flag";
import {
  EnvelopeIcon,
  KeyIcon,
  TruckIcon,
  ShieldCheckIcon,
  EyeIcon,
  EyeSlashIcon,
  ExclamationCircleIcon,
} from "react-native-heroicons/outline";

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function LoginScreen() {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language || "vi";
  const [role, setRole] = useState("admin"); // 'admin' | 'shipper'
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({
    email: "",
    password: "",
    general: "",
  });
  const [loading, setLoading] = useState(false);
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);

  const scrollViewRef = useRef(null);
  const { login } = useAuth();

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, () => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setKeyboardVisible(true);
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setKeyboardVisible(false);
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const validateEmail = (value) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(value.trim());
  };

  const handleEmailChange = (text) => {
    setEmail(text);
    if (errors.email || errors.general) {
      setErrors((prev) => ({ ...prev, email: "", general: "" }));
    }
  };

  const handlePasswordChange = (text) => {
    setPassword(text);
    if (errors.password || errors.general) {
      setErrors((prev) => ({ ...prev, password: "", general: "" }));
    }
  };

  const handleRoleChange = (newRole) => {
    setRole(newRole);
    setErrors({ email: "", password: "", general: "" });
  };

  const handleLogin = async () => {
    const trimmedEmail = email.trim();
    const trimmedPassword = password;
    const newErrors = { email: "", password: "", general: "" };
    let hasError = false;

    // 1. Kiểm tra Email
    if (!trimmedEmail) {
      newErrors.email = t("auth.email_required", "Vui lòng nhập địa chỉ email.");
      hasError = true;
    } else if (!validateEmail(trimmedEmail)) {
      newErrors.email = t("auth.invalid_email", "Email không đúng định dạng (ví dụ: admin@domain.com).");
      hasError = true;
    }

    // 2. Kiểm tra Mật khẩu
    if (!trimmedPassword) {
      newErrors.password = t("auth.password_required", "Vui lòng nhập mật khẩu.");
      hasError = true;
    } else if (trimmedPassword.length < 6) {
      newErrors.password = t("auth.password_min_length", "Mật khẩu phải có ít nhất 6 ký tự.");
      hasError = true;
    }

    if (hasError) {
      setErrors(newErrors);
      return;
    }

    setErrors({ email: "", password: "", general: "" });
    setLoading(true);

    try {
      await login(trimmedEmail, trimmedPassword, role);
    } catch (err) {
      const errorMsg = err.message || t("auth.login_error_general", "Đã xảy ra lỗi đăng nhập. Vui lòng thử lại.");
      const updatedErrors = { email: "", password: "", general: errorMsg };

      const lowerErr = errorMsg.toLowerCase();
      if (lowerErr.includes("mật khẩu") || lowerErr.includes("password")) {
        updatedErrors.password = errorMsg;
      } else if (lowerErr.includes("tài khoản") || lowerErr.includes("email") || lowerErr.includes("account")) {
        updatedErrors.email = errorMsg;
      }

      setErrors(updatedErrors);
      Alert.alert(t("auth.login_failed", "Đăng nhập thất bại"), errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const isShipper = role === "shipper";
  const themeColor = "#00b0b9";
  const themeBgLight = "rgba(0, 176, 185, 0.1)";

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Language Switcher Bar */}
      <View style={styles.topLangBar}>
        <View style={styles.langToggleContainer}>
          <TouchableOpacity
            style={[styles.miniLangBtn, currentLang.startsWith("vi") && styles.miniLangBtnActive]}
            onPress={() => changeAppLanguage("vi")}
            activeOpacity={0.8}
          >
            <CountryFlag isoCode="vn" size={11} style={styles.miniFlag} />
            <Text style={[styles.miniLangText, currentLang.startsWith("vi") && styles.miniLangTextActive]}>VI</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.miniLangBtn, currentLang.startsWith("en") && styles.miniLangBtnActive]}
            onPress={() => changeAppLanguage("en")}
            activeOpacity={0.8}
          >
            <CountryFlag isoCode="gb" size={11} style={styles.miniFlag} />
            <Text style={[styles.miniLangText, currentLang.startsWith("en") && styles.miniLangTextActive]}>EN</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.miniLangBtn, currentLang.startsWith("zh") && styles.miniLangBtnActive]}
            onPress={() => changeAppLanguage("zh")}
            activeOpacity={0.8}
          >
            <CountryFlag isoCode="cn" size={11} style={styles.miniFlag} />
            <Text style={[styles.miniLangText, currentLang.startsWith("zh") && styles.miniLangTextActive]}>ZH</Text>
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 10 : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={[
            styles.scrollContent,
            isKeyboardVisible
              ? styles.scrollContentActive
              : styles.scrollContentCentered,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Icon đầu trang */}
          <View style={[styles.topIconWrap, { backgroundColor: themeBgLight }]}>
            {isShipper ? (
              <TruckIcon size={38} color={themeColor} />
            ) : (
              <ShieldCheckIcon size={38} color={themeColor} />
            )}
          </View>

          <Text style={styles.title}>{t("admin.title", "HỆ THỐNG QUẢN VẬN")}</Text>
          <Text style={styles.subtitle}>
            {isShipper
              ? t("shipper.title", "Cổng điều phối dành cho Tài xế Shipper")
              : t("auth.admin_desc", "Cổng quản trị dành cho Quản trị viên (Admin)")}
          </Text>

          {/* Switch chuyển đổi vai trò Admin / Shipper */}
          <View style={styles.switchContainer}>
            <TouchableOpacity
              style={[styles.switchTab, !isShipper && styles.switchTabActive]}
              onPress={() => handleRoleChange("admin")}
              activeOpacity={0.8}
              disabled={loading}
            >
              <ShieldCheckIcon size={18} color={!isShipper ? "#00b0b9" : "#6b7280"} />
              <Text style={[styles.switchTabText, !isShipper && styles.switchTabTextActiveAdmin]}>
                {t("auth.role_admin", "Quản trị viên")}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.switchTab, isShipper && styles.switchTabActive]}
              onPress={() => handleRoleChange("shipper")}
              activeOpacity={0.8}
              disabled={loading}
            >
              <TruckIcon size={18} color={isShipper ? "#00b0b9" : "#6b7280"} />
              <Text style={[styles.switchTabText, isShipper && styles.switchTabTextActiveShipper]}>
                {t("auth.role_shipper", "Tài xế (Shipper)")}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Thông báo lỗi tổng quát */}
          {errors.general ? (
            <View style={styles.generalErrorBanner}>
              <ExclamationCircleIcon size={20} color="#ef4444" />
              <Text style={styles.generalErrorText}>{errors.general}</Text>
            </View>
          ) : null}

          {/* Input Email */}
          <View
            style={[
              styles.inputWrap,
              errors.email ? styles.inputWrapError : null,
            ]}
          >
            <EnvelopeIcon size={20} color={errors.email ? "#ef4444" : themeColor} />
            <TextInput
              style={styles.textInput}
              placeholder={isShipper ? t("auth.email_shipper", "Email Tài xế (Shipper)") : t("auth.email_admin", "Email Admin")}
              placeholderTextColor="#9ca3af"
              value={email}
              onChangeText={handleEmailChange}
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!loading}
              onFocus={() => {
                if (!isKeyboardVisible) {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setKeyboardVisible(true);
                }
                scrollViewRef.current?.scrollTo({ y: 0, animated: true });
              }}
            />
          </View>
          {errors.email ? (
            <Text style={styles.fieldErrorText}>{errors.email}</Text>
          ) : null}

          {/* Input Mật khẩu */}
          <View
            style={[
              styles.inputWrap,
              errors.password ? styles.inputWrapError : null,
            ]}
          >
            <KeyIcon size={20} color={errors.password ? "#ef4444" : themeColor} />
            <TextInput
              style={styles.textInput}
              placeholder={t("auth.password_label", "Mật khẩu")}
              placeholderTextColor="#9ca3af"
              value={password}
              onChangeText={handlePasswordChange}
              secureTextEntry={!showPassword}
              editable={!loading}
              onFocus={() => {
                if (!isKeyboardVisible) {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setKeyboardVisible(true);
                }
                scrollViewRef.current?.scrollTo({ y: 50, animated: true });
              }}
              onBlur={() => {
                scrollViewRef.current?.scrollTo({ y: 0, animated: true });
              }}
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={{ padding: 4 }}
              disabled={loading}
            >
              {showPassword ? (
                <EyeSlashIcon size={20} color="#6b7280" />
              ) : (
                <EyeIcon size={20} color="#6b7280" />
              )}
            </TouchableOpacity>
          </View>
          {errors.password ? (
            <Text style={styles.fieldErrorText}>{errors.password}</Text>
          ) : null}

          {/* Nút Đăng nhập */}
          <TouchableOpacity
            style={[
              styles.loginBtn,
              { backgroundColor: themeColor },
              loading && styles.loginBtnDisabled,
            ]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.loginBtnText}>
                {t("common.login", "Đăng nhập") + " " + (isShipper ? t("auth.role_shipper", "Tài xế (Shipper)") : "Admin")}
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  topLangBar: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 4,
  },
  langToggleContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    borderRadius: 20,
    padding: 3,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  miniLangBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 14,
  },
  miniLangBtnActive: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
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
    fontWeight: "600",
    color: "#6B7280",
  },
  miniLangTextActive: {
    color: "#00b0b9",
    fontWeight: "700",
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: "center",
    paddingHorizontal: 24,
  },
  scrollContentCentered: {
    justifyContent: "center",
    paddingTop: 10,
    paddingBottom: 24,
  },
  scrollContentActive: {
    justifyContent: "flex-start",
    paddingTop: Platform.OS === "android" ? 32 : 20,
    paddingBottom: 40,
  },
  topIconWrap: {
    marginBottom: 8,
    padding: 10,
    borderRadius: 50,
  },
  title: {
    fontSize: 22,
    fontWeight: "900",
    color: "#1f2937",
    marginBottom: 4,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13,
    fontWeight: "500",
    color: "#6b7280",
    marginBottom: 16,
    textAlign: "center",
  },
  switchContainer: {
    width: "100%",
    flexDirection: "row",
    backgroundColor: "#e5e7eb",
    padding: 4,
    borderRadius: 12,
    marginBottom: 16,
  },
  switchTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  switchTabActive: {
    backgroundColor: "#ffffff",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  switchTabText: {
    marginLeft: 6,
    fontWeight: "700",
    fontSize: 13,
    color: "#6b7280",
  },
  switchTabTextActiveAdmin: {
    color: "#00b0b9",
  },
  switchTabTextActiveShipper: {
    color: "#00b0b9",
  },
  generalErrorBanner: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fef2f2",
    borderColor: "#fecaca",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  generalErrorText: {
    color: "#ef4444",
    fontSize: 13,
    fontWeight: "600",
    marginLeft: 8,
    flex: 1,
  },
  inputWrap: {
    width: "100%",
    height: 48,
    borderRadius: 12,
    marginBottom: 4,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderWidth: 1.5,
    borderColor: "#e5e7eb",
    paddingHorizontal: 12,
  },
  inputWrapError: {
    borderColor: "#ef4444",
    backgroundColor: "#fef2f2",
  },
  textInput: {
    flex: 1,
    marginLeft: 8,
    color: "#1f2937",
    fontSize: 14,
  },
  fieldErrorText: {
    width: "100%",
    color: "#ef4444",
    fontSize: 12,
    fontWeight: "500",
    marginBottom: 10,
    marginLeft: 4,
  },
  loginBtn: {
    width: "100%",
    height: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 12,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  loginBtnDisabled: {
    opacity: 0.65,
  },
  loginBtnText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
});