import { PermissionsAndroid, Platform } from 'react-native';
import messaging from '@react-native-firebase/messaging';

// Yêu cầu quyền thông báo (hỗ trợ cả iOS và Android 13+)
export async function requestUserPermission() {
  if (Platform.OS === 'android') {
    if (Platform.Version >= 33) {
      try {
        const perm = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS || 'android.permission.POST_NOTIFICATIONS';
        const hasPermission = await PermissionsAndroid.check(perm);
        if (hasPermission) {
          console.log('[FCM] Android POST_NOTIFICATIONS đã được cấp trước đó');
          return true;
        }
        const status = await PermissionsAndroid.request(perm);
        const granted = status === PermissionsAndroid.RESULTS.GRANTED;
        console.log('[FCM] Android POST_NOTIFICATIONS kết quả:', status);
        return granted;
      } catch (err) {
        console.warn('[FCM] Lỗi request POST_NOTIFICATIONS trên Android:', err);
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
      console.log('[FCM] Quyền thông báo đã được cấp trên iOS');
    }
    return enabled;
  } catch (err) {
    console.warn('[FCM] Lỗi requestPermission trên iOS:', err);
    return false;
  }
}

// Lấy FCM token
export async function getFCMToken() {
  try {
    await requestUserPermission();
    if (Platform.OS === 'ios') {
      await messaging().registerDeviceForRemoteMessages();
    }
    const token = await messaging().getToken();
    console.log('[FCM] FCM Token:', token);
    return token;
  } catch (error) {
    console.error('[FCM] Lỗi khi lấy FCM token:', error);
    return null;
  }
}

// Lắng nghe thông báo foreground
export function onMessageListener(callback) {
  return messaging().onMessage(callback);
}