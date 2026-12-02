import AsyncStorage from '@react-native-async-storage/async-storage';

let Keychain = null;
try {
    Keychain = require('react-native-keychain');
} catch (_) {
    Keychain = null;
}

const KEYCHAIN_SERVICE = 'com.deliveryfood.admin.auth';
const KEYCHAIN_USER_PII_SERVICE = 'com.deliveryfood.admin.user_pii';

/**
 * Module quản lý lưu trữ an toàn cho ứng dụng Quản trị & Shipper (fontend_admin):
 * - Lưu Access Token, Refresh Token và thông tin PII (userInfo) vào Android Keystore / iOS Keychain (AES-256).
 * - Loại bỏ bản lưu plain-text trên AsyncStorage; tự động dự phòng nếu chạy trên môi trường chưa hỗ trợ Keystore.
 */
export const SecureStorage = {
    async saveTokens(accessToken, refreshToken) {
        try {
            if (!Keychain || typeof Keychain.setGenericPassword !== 'function') {
                throw new Error('react-native-keychain chưa khả dụng');
            }
            const payload = JSON.stringify({ accessToken, refreshToken });
            await Keychain.setGenericPassword('admin_auth_session', payload, {
                service: KEYCHAIN_SERVICE,
                accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
                securityLevel: Keychain.SECURITY_LEVEL.SECURE_HARDWARE,
            });
            await AsyncStorage.multiRemove(['accessToken', 'refreshToken']);
            console.log('[ADMIN_SECURE_STORAGE] Đã mã hóa và lưu Token vào Android Keystore (AES-256)');
        } catch (error) {
            console.warn('[ADMIN_SECURE_STORAGE] Keystore không khả dụng, lưu dự phòng:', error?.message || error);
            await AsyncStorage.setItem('accessToken', accessToken);
            if (refreshToken) await AsyncStorage.setItem('refreshToken', refreshToken);
        }
    },

    async getTokens() {
        try {
            if (Keychain && typeof Keychain.getGenericPassword === 'function') {
                const credentials = await Keychain.getGenericPassword({ service: KEYCHAIN_SERVICE });
                if (credentials && credentials.password) {
                    const parsed = JSON.parse(credentials.password);
                    return {
                        accessToken: parsed.accessToken,
                        refreshToken: parsed.refreshToken,
                        source: 'Android_Keystore'
                    };
                }
            }
        } catch (error) {
            console.warn('[ADMIN_SECURE_STORAGE] Lỗi đọc Keystore, đọc dự phòng:', error?.message || error);
        }

        const accessToken = await AsyncStorage.getItem('accessToken');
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

    async saveUserInfo(userInfo) {
        if (!userInfo) return;
        const payload = JSON.stringify(userInfo);
        try {
            if (!Keychain || typeof Keychain.setGenericPassword !== 'function') {
                throw new Error('react-native-keychain chưa khả dụng');
            }
            await Keychain.setGenericPassword('admin_user_pii', payload, {
                service: KEYCHAIN_USER_PII_SERVICE,
                accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
                securityLevel: Keychain.SECURITY_LEVEL.SECURE_HARDWARE,
            });
            await AsyncStorage.removeItem('userInfo');
            console.log('[ADMIN_SECURE_STORAGE] Đã mã hóa và lưu PII (userInfo) vào Android Keystore');
        } catch (error) {
            console.warn('[ADMIN_SECURE_STORAGE] Keystore không khả dụng cho userInfo, lưu dự phòng:', error?.message || error);
            await AsyncStorage.setItem('userInfo', payload);
        }
    },

    async getUserInfo() {
        try {
            if (Keychain && typeof Keychain.getGenericPassword === 'function') {
                const credentials = await Keychain.getGenericPassword({ service: KEYCHAIN_USER_PII_SERVICE });
                if (credentials && credentials.password) {
                    return JSON.parse(credentials.password);
                }
            }
        } catch (error) {
            console.warn('[ADMIN_SECURE_STORAGE] Lỗi đọc userInfo từ Keystore, đọc dự phòng:', error?.message || error);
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

    async clearAll() {
        try {
            if (Keychain && typeof Keychain.resetGenericPassword === 'function') {
                await Keychain.resetGenericPassword({ service: KEYCHAIN_SERVICE });
                await Keychain.resetGenericPassword({ service: KEYCHAIN_USER_PII_SERVICE });
            }
        } catch (error) {
            console.warn('[ADMIN_SECURE_STORAGE] Lỗi reset Keychain:', error?.message || error);
        }
        await AsyncStorage.multiRemove(['accessToken', 'refreshToken', 'avatarUrl', 'userRole', 'userInfo', 'fcmTokenStatus']);
        console.log('[ADMIN_SECURE_STORAGE] Đã dọn sạch Token & PII trên thiết bị');
    }
};

export default SecureStorage;
