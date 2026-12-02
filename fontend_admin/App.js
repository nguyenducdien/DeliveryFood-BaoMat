import "./global.css"
import { initI18n } from "./i18n";
import { StatusBar } from 'expo-status-bar';

initI18n();
import { AuthProvider } from "./context/AuthContext";
import AppNavigator from "./navigation/AppNavigator";
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { navigationRef } from './navigation/NavigationService';
import messaging from '@react-native-firebase/messaging';
import { useEffect } from 'react';
import { navigate } from './navigation/NavigationService';
import { Alert, Linking } from 'react-native';
import CustomDialog, { dialogRef } from './components/CustomDialog';
import { requestUserPermission, onMessageListener } from './utils/notifications';
import i18n from './i18n';

const originalAlert = Alert.alert;
Alert.alert = (title, message, buttons, options) => {
  if (dialogRef.current) {
    dialogRef.current.show(title, message, buttons);
  } else {
    originalAlert(title, message, buttons, options);
  }
};
Alert.nativeAlert = originalAlert;

const linkingConfig = {
  prefixes: ['fooddeliveryadmin://', 'exp+food-dilivery://'],
  config: {
    screens: {
      Main: {
        screens: {
          Orders: 'orders',
          Food: 'food',
          ShipperManagement: 'shippers',
          Events: 'events',
          Revenue: 'revenue',
        },
      },
      ShipperMain: {
        screens: {
          ShipperHome: 'shipper_home',
          ShipperHistory: 'shipper_history',
          ShipperProfile: 'shipper_profile',
        },
      },
      ShipperMap: 'shipper_map',
    },
  },
};

export default function App() {
  useEffect(() => {
    // Yêu cầu quyền thông báo ngay khi mở ứng dụng (Android 13+ & iOS)
    requestUserPermission();

    // Lắng nghe thông báo foreground
    const unsubscribe = onMessageListener(async (remoteMessage) => {
      console.log('[Admin App] Foreground message received:', remoteMessage);
      if (remoteMessage?.notification) {
        Alert.alert(
          remoteMessage.notification.title || i18n.t('common.notice', 'Thông báo'),
          remoteMessage.notification.body
        );
      }
    });

    const handleUrl = (event) => {
      const url = event?.url || '';
      if (url.includes('orders')) {
        // Tự động điều hướng đến tab đơn hàng
        navigate('Main', { screen: 'Orders' });
      } else if (url.includes('shipper_home')) {
        navigate('ShipperMain', { screen: 'ShipperHome' });
      }
    };

    const sub = Linking.addEventListener('url', handleUrl);

    Linking.getInitialURL().then((url) => {
      if (url) {
        setTimeout(() => {
          if (url.includes('orders')) {
            navigate('Main', { screen: 'Orders' });
          } else if (url.includes('shipper_home')) {
            navigate('ShipperMain', { screen: 'ShipperHome' });
          }
        }, 500);
      }
    });

    return () => {
      sub.remove();
      unsubscribe?.();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NavigationContainer ref={navigationRef} linking={linkingConfig}>
          <AppNavigator />
          <StatusBar style="dark" backgroundColor="#ffffff" translucent={false} />
          <CustomDialog ref={dialogRef} />
        </NavigationContainer>
      </AuthProvider>
    </SafeAreaProvider>
  );
}