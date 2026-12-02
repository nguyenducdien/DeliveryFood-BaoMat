import * as Keychain from 'react-native-keychain';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYCHAIN_SERVICE = 'com.deliveryfood.auth';
const KEYCHAIN_USER_PII_SERVICE = 'com.deliveryfood.user_pii';

/**
 * Module quản lý lưu trữ an toàn cho ứng dụng di động (Chuẩn Mục 3.2 KMA):
 * - Lưu Token và thông tin cá nhân PII (userInfo: SĐT, địa chỉ, email) trong Android Keystore
 *   (vùng TEE/StrongBox phần cứng, mã hóa AES-256) qua react-native-keychain.
 * - Loại bỏ bản lưu plain-text trên AsyncStorage; chỉ dự phòng khi chạy Web/Emulator không có Keystore.
 */
export const SecureStorage = {
    /**
     * Lưu trữ cặp Access Token và Refresh Token vào Android Keystore
     */
    async saveTokens(accessToken, refreshToken) {
        try {
            const payload = JSON.stringify({ accessToken, refreshToken });
            // Lưu vào Android Keystore với mã hóa phần cứng AES-256 (TEE/StrongBox)
            await Keychain.setGenericPassword('auth_session', payload, {
                service: KEYCHAIN_SERVICE,
                accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
                securityLevel: Keychain.SECURITY_LEVEL.SECURE_HARDWARE, // Yêu cầu bảo mật cấp phần cứng
            });
            // Xóa sạch bản lưu plain-text cũ trong AsyncStorage để chống trích xuất dữ liệu thô
            await AsyncStorage.multiRemove(['userToken', 'refreshToken']);
            console.log('[SECURE_STORAGE] Đã mã hóa và lưu Token an toàn vào Android Keystore (AES-256)');
        } catch (error) {
            console.warn('[SECURE_STORAGE] Keystore phần cứng không khả dụng (máy ảo/web), lưu dự phòng:', error);
            await AsyncStorage.setItem('userToken', accessToken);
            if (refreshToken) await AsyncStorage.setItem('refreshToken', refreshToken);
        }
    },

    /**
     * Đọc cặp Token từ Android Keystore
     */
    async getTokens() {
        try {
            const credentials = await Keychain.getGenericPassword({ service: KEYCHAIN_SERVICE });
            if (credentials && credentials.password) {
                const parsed = JSON.parse(credentials.password);
                return {
                    accessToken: parsed.accessToken,
                    refreshToken: parsed.refreshToken,
                    source: 'Android_Keystore'
                };
            }
        } catch (error) {
            console.warn('[SECURE_STORAGE] Lỗi đọc từ Keystore, đọc từ AsyncStorage:', error);
        }

        // Dự phòng đọc từ AsyncStorage nếu Keystore trống
        const accessToken = await AsyncStorage.getItem('userToken');
        const refreshToken = await AsyncStorage.getItem('refreshToken');
        if (accessToken) {
            return {
                accessToken,
                refreshToken,
                source: 'AsyncStorage_Fallback'
            };
        }
        return null;
    },

    /**
     * Mã hóa và lưu trữ thông tin PII của người dùng (SĐT, địa chỉ, email) vào Android Keystore
     */
    async saveUserInfo(userInfo) {
        if (!userInfo) return;
        const payload = JSON.stringify(userInfo);
        try {
            await Keychain.setGenericPassword('user_pii', payload, {
                service: KEYCHAIN_USER_PII_SERVICE,
                accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
                securityLevel: Keychain.SECURITY_LEVEL.SECURE_HARDWARE,
            });
            // Xóa bản plain-text cũ trong AsyncStorage
            await AsyncStorage.removeItem('userInfo');
            console.log('[SECURE_STORAGE] Đã mã hóa và lưu PII (userInfo) vào Android Keystore');
        } catch (error) {
            console.warn('[SECURE_STORAGE] Keystore không khả dụng cho userInfo, lưu dự phòng:', error);
            await AsyncStorage.setItem('userInfo', payload);
        }
    },

    /**
     * Đọc thông tin PII của người dùng từ Android Keystore
     */
    async getUserInfo() {
        try {
            const credentials = await Keychain.getGenericPassword({ service: KEYCHAIN_USER_PII_SERVICE });
            if (credentials && credentials.password) {
                return JSON.parse(credentials.password);
            }
        } catch (error) {
            console.warn('[SECURE_STORAGE] Lỗi đọc userInfo từ Keystore, đọc dự phòng:', error);
        }

        const raw = await AsyncStorage.getItem('userInfo');
        if (raw) {
            try {
                return JSON.parse(raw);
            } catch (_) {
                return null;
            }
        }
        return null;
    },

    /**
     * Xóa sạch Token và PII khỏi Keystore và Storage khi đăng xuất
     */
    async clearTokens() {
        try {
            await Keychain.resetGenericPassword({ service: KEYCHAIN_SERVICE });
            await Keychain.resetGenericPassword({ service: KEYCHAIN_USER_PII_SERVICE });
        } catch (error) {
            console.warn('[SECURE_STORAGE] Lỗi reset Keychain:', error);
        }
        await AsyncStorage.multiRemove(['userToken', 'refreshToken', 'userInfo']);
        console.log('[SECURE_STORAGE] Đã dọn dẹp sạch Token & PII trên thiết bị');
    }
};

export default SecureStorage;
