import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../api/config';
import i18n from '../i18n';
import SecureStorage from '../utils/secureStorage';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [userToken, setUserToken] = useState(null);
    const [rfToken, setRfToken] = useState(null);
    // isInitializing: đang khôi phục phiên đăng nhập khi mở app (chỉ lúc khởi động).
    // isLoading: đang đăng nhập/đăng ký/đăng xuất (không được gỡ màn hình hiện tại).
    const [isInitializing, setIsInitializing] = useState(true);
    const [isLoading, setIsLoading] = useState(false);
    const [userInfo, setUserInfo] = useState(null);

    const loadData = useCallback(async () => {
        try {
            // 1. Đọc Token và PII (userInfo) bảo mật từ Android Keystore
            const tokenData = await SecureStorage.getTokens();
            const user = await SecureStorage.getUserInfo();

            console.log("--- [AUTH] LOAD DATA FROM SECURE STORAGE ---", tokenData?.source);
            if (tokenData && tokenData.accessToken && user) {
                setUserToken(tokenData.accessToken);
                if (tokenData.refreshToken) setRfToken(tokenData.refreshToken);
                setUserInfo(user);
            }
        } catch (error) {
            console.error('Failed to load auth data', error);
        } finally {
            setIsInitializing(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const logout = useCallback(async () => {
        setIsLoading(true);
        try {
            // Xóa sạch Token trong Android Keystore và dữ liệu tạm
            await SecureStorage.clearTokens();
            await AsyncStorage.multiRemove(['userInfo', 'avatarUrl', 'fcmTokenStatus']);
            setUserToken(null);
            setRfToken(null);
            setUserInfo(null);
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    // --- HÀM LOGIN ĐÃ XỬ LÝ ĐẦY ĐỦ CÁC TRƯỜNG HỢP ---
    const login = useCallback(async (email, password) => {
        setIsLoading(true);
        console.log(`--- [AUTH] LOGIN: ${email} ---`);
        try {
            const cleanEmail = email ? email.trim() : '';

            // 1. Gọi API Login với timeout xử lý
            const response = await fetch(`${API_BASE_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: cleanEmail, password }),
            });

            let data;
            const textResponse = await response.text();
            try {
                data = JSON.parse(textResponse);
            } catch (jsonErr) {
                data = textResponse;
            }

            if (!response.ok) {
                let errorMsg = i18n.t('auth.login_failed', 'Đăng nhập không thành công');
                if (typeof data === 'string') {
                    if (data.includes('Wrong username')) {
                        errorMsg = i18n.t('auth.user_not_found', 'Tài khoản không tồn tại trên hệ thống!');
                    } else if (data.includes('Wrong password')) {
                        errorMsg = i18n.t('auth.wrong_password', 'Mật khẩu không chính xác!');
                    } else {
                        errorMsg = data;
                    }
                } else if (data && typeof data === 'object') {
                    errorMsg = data.message || data.error || errorMsg;
                }

                if (response.status === 409) {
                    errorMsg = data?.message || i18n.t('auth.user_not_found', 'Tài khoản không tồn tại trên hệ thống!');
                } else if (response.status === 404 || response.status === 401) {
                    errorMsg = data?.message || i18n.t('auth.invalid_credentials', 'Mật khẩu hoặc tài khoản không chính xác!');
                } else if (response.status === 403) {
                    errorMsg = data?.message || i18n.t('auth.account_locked', 'Tài khoản của bạn đã bị khóa hoặc không có quyền truy cập!');
                } else if (response.status >= 500) {
                    errorMsg = i18n.t('common.server_error', 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau!');
                }

                throw new Error(errorMsg);
            }

            if (!data || !data.access_token) {
                throw new Error(i18n.t('auth.invalid_token', 'Máy chủ không phản hồi mã xác thực hợp lệ'));
            }

            // 2. Lưu Token an toàn vào Android Keystore / iOS Keychain
            const accessToken = data.access_token;
            const refreshToken = data.refresh_token;

            await SecureStorage.saveTokens(accessToken, refreshToken);

            setUserToken(accessToken);
            setRfToken(refreshToken);

            // 3. LẤY THÔNG TIN USER
            let finalUserData = data.user;

            if (!finalUserData) {
                console.log("[AUTH] Đang lấy thông tin user từ /auth/me...");
                const tokenToUse = refreshToken || accessToken;

                try {
                    const meResponse = await fetch(`${API_BASE_URL}/auth/me`, {
                        method: 'GET',
                        headers: {
                            'Authorization': `Bearer ${tokenToUse}`,
                            'Content-Type': 'application/json'
                        },
                    });

                    if (meResponse.ok) {
                        const meData = await meResponse.json();
                        finalUserData = meData.user || meData;
                        console.log("[AUTH] Lấy thông tin thành công!");
                    } else {
                        console.warn("[AUTH] Lấy thông tin thất bại:", meResponse.status);
                    }
                } catch (e) {
                    console.warn("[AUTH] Không thể tải thông tin profile:", e);
                }
            }

            // 4. Lưu User Info (PII) an toàn vào Android Keystore / Keychain
            if (finalUserData) {
                setUserInfo(finalUserData);
                await SecureStorage.saveUserInfo(finalUserData);
            } else {
                const fallback = { name: data.name || i18n.t('auth.default_user', "Người dùng"), email: cleanEmail, phone: data.phone || "", image_url: "" };
                setUserInfo(fallback);
                await SecureStorage.saveUserInfo(fallback);
            }

            return { success: true };

        } catch (error) {
            console.error('[AUTH] Login error:', error);
            await logout();
            let friendlyError = error.message;
            if (error.message === 'Network request failed' || error.name === 'TypeError') {
                friendlyError = i18n.t('common.network_error', 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng (Wi-Fi/4G) hoặc thử lại sau.');
            }
            return { success: false, error: friendlyError };
        } finally {
            setIsLoading(false);
        }
    }, [logout]);

    const register = useCallback(async (userData) => {
        setIsLoading(true);
        try {
            const response = await fetch(`${API_BASE_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(userData),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || i18n.t('auth.register_failed', 'Đăng ký thất bại'));
            return { success: true, data };
        } catch (error) {
            return { success: false, error: error.message };
        } finally {
            setIsLoading(false);
        }
    }, []);

    const updateUserProfileLocal = useCallback(async (newInfo) => {
        setUserInfo(prevUserInfo => {
            const updatedUser = { ...prevUserInfo, ...newInfo };
            SecureStorage.saveUserInfo(updatedUser).catch(error => {
                console.error('Failed to save updated user info to secure storage', error);
            });
            return updatedUser;
        });
    }, []);

    // --- CƠ CHẾ LÀM MỚI ACCESS TOKEN CHUẨN BẢO MẬT ---
    const refreshAccessToken = useCallback(async () => {
        try {
            const tokenData = await SecureStorage.getTokens();
            const refreshToken = tokenData?.refreshToken || rfToken;
            if (!refreshToken) throw new Error("Không có Refresh Token");

            const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${refreshToken}`
                },
                body: JSON.stringify({ refreshToken })
            });

            if (response.ok) {
                const data = await response.json();
                if (data && data.access_token) {
                    await SecureStorage.saveTokens(data.access_token, data.refresh_token || refreshToken);
                    setUserToken(data.access_token);
                    if (data.refresh_token) setRfToken(data.refresh_token);
                    console.log("[AUTH] Làm mới Access Token thành công!");
                    return data.access_token;
                }
            } else {
                console.warn("[AUTH] Refresh Token hết hạn hoặc không hợp lệ, yêu cầu đăng nhập lại");
                await logout();
            }
        } catch (err) {
            console.error("[AUTH] Lỗi tự động làm mới token:", err);
        }
        return null;
    }, [rfToken, logout]);

    // --- HÀM GỌI API THÔNG MINH: TỰ ĐỘNG GỬI ACCESS TOKEN & TỰ ĐỘNG REFRESH KHI 401 ---
    const authFetch = useCallback(async (url, options = {}) => {
        let currentToken = userToken;
        if (!currentToken) {
            const tokenData = await SecureStorage.getTokens();
            currentToken = tokenData?.accessToken || rfToken;
        }

        const headers = {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        };
        if (currentToken) {
            headers['Authorization'] = `Bearer ${currentToken}`;
        }

        let response = await fetch(url, { ...options, headers });

        // Nếu Access Token 15m hết hạn (401), tự động gọi ngầm refreshAccessToken và thử lại 1 lần duy nhất
        if (response.status === 401 && (rfToken || (await SecureStorage.getTokens())?.refreshToken)) {
            console.log("[AUTH_FETCH] Access Token đã hết hạn (401). Đang tự động làm mới (Silent Refresh)...");
            const newAccessToken = await refreshAccessToken();
            if (newAccessToken) {
                headers['Authorization'] = `Bearer ${newAccessToken}`;
                response = await fetch(url, { ...options, headers });
            }
        }

        return response;
    }, [userToken, rfToken, refreshAccessToken]);

    const isAuthenticated = useCallback(() => userToken !== null, [userToken]);

    const contextValue = useMemo(() => ({
        isLoading, isInitializing, userToken, rfToken, userInfo,
        login, register, logout, updateUserProfileLocal,
        isAuthenticated, refreshAccessToken, authFetch
    }), [isLoading, isInitializing, userToken, rfToken, userInfo, login, register, logout, updateUserProfileLocal, isAuthenticated, refreshAccessToken, authFetch]);

    return (
        <AuthContext.Provider value={contextValue}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used within an AuthProvider');
    return context;
};

export default AuthContext;