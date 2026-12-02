import { PermissionsAndroid, Platform } from 'react-native';
import messaging from '@react-native-firebase/messaging';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import { API_BASE_URL } from '../config/api';
import i18n from '../i18n';

// Yêu cầu quyền thông báo (hỗ trợ cả iOS và Android 13+)
export async function requestUserPermission() {
  if (Platform.OS === 'android') {
    if (Platform.Version >= 33) {
      try {
        const perm = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS || 'android.permission.POST_NOTIFICATIONS';
        const hasPermission = await PermissionsAndroid.check(perm);
        if (hasPermission) {
          console.log('[Admin FCM] Android POST_NOTIFICATIONS đã được cấp trước đó');
          return true;
        }
        const status = await PermissionsAndroid.request(perm);
        const granted = status === PermissionsAndroid.RESULTS.GRANTED;
        console.log('[Admin FCM] Android POST_NOTIFICATIONS kết quả:', status);
        return granted;
      } catch (err) {
        console.warn('[Admin FCM] Lỗi request POST_NOTIFICATIONS trên Android:', err);
        return false;
      }
    }
    return true; // Android < 13 mặc định có quyền khi cài app
  }

  // iOS
  try {
    const authStatus = await messaging().requestPermission();
    const enabled =
      authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
      authStatus === messaging.AuthorizationStatus.PROVISIONAL;

    if (enabled) {
      console.log('[Admin FCM] Quyền thông báo đã được cấp trên iOS');
    }
    return enabled;
  } catch (error) {
    console.warn('[Admin FCM] Lỗi requestPermission trên iOS:', error);
    return false;
  }
}

// Đăng ký FCM token lên server
export async function registerForPushNotificationsAsync(userToken, rfToken) {
  if (!userToken || !rfToken) return;

  if (!Device.isDevice) {
    console.warn('Cần thiết bị thật để lấy token.');
    return;
  }

  try {
    await requestUserPermission();

    const fcmTokenStatus = await AsyncStorage.getItem("fcmTokenStatus");
    if (fcmTokenStatus !== "registed") {
      if (Platform.OS === 'ios') {
        await messaging().registerDeviceForRemoteMessages();
      }
      const token = await messaging().getToken();
      console.log('[Admin FCM] Native Push Token (FCM/APNs):', token);

      const meResponse = await fetch(`${API_BASE_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${rfToken}` },
      });
      const userData = await meResponse.json();

      if (!userData?._id) throw new Error(i18n.t("auth.cannot_get_user_id", "Không thể lấy ID người dùng"));
      if (userData.image_url) await AsyncStorage.setItem("avatarUrl", userData.image_url);

      const response = await fetch(`${API_BASE_URL}/auth/update/${userData._id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${rfToken}`,
        },
        body: JSON.stringify({
          fcmToken: token,
          platform: Platform.OS,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          `${i18n.t("common.server_error", "Server báo lỗi:")} ${response.status} - ${errorData.message || i18n.t("common.unknown_error", "Không rõ lỗi")}`
        );
      }
      await AsyncStorage.setItem("fcmTokenStatus", "registed");
      console.log('[Admin FCM] Server đã lưu FCM token thành công!');
    }
  } catch (error) {
    console.error('[Admin FCM] Lỗi đăng ký thông báo:', error.message);
    await AsyncStorage.setItem("fcmTokenStatus", "unregisted");
  }
}

// Lắng nghe thông báo foreground
export function onMessageListener(callback) {
  return messaging().onMessage(callback);
}
