import "./global.css"
import React, { useEffect } from "react";
import { View, StyleSheet, StatusBar } from "react-native";
import i18n, { initI18n } from "./i18n";

initI18n();
import { colors } from './global/styles'
import AppNavigator from './navigation/AppNavigator';
import { navigationRef } from './navigation/NavigationService';
import { CartProvider } from './context/CartContext';
import { FavouriteProvider } from './context/FavouriteContext';
import messaging from '@react-native-firebase/messaging';
import { getFCMToken, requestUserPermission, onMessageListener } from './utils/notifications';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { AuthProvider } from './context/AuthContext';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Alert, Linking } from 'react-native';
import CustomDialog, { dialogRef } from './components/CustomDialog';
import { navigate } from './navigation/NavigationService';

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
  prefixes: ['deliveryfood://', 'https://deliveryfood.app'],
  config: {
    screens: {
      Main: {
        screens: {
          OrderHistoryScreen: 'order_history',
          Home: 'home',
          Search: 'search',
          MyFavourite: 'favourite',
        },
      },
      MyOrder: 'my_order',
      OrderTracking: 'order_tracking/:orderId',
    },
  },
};

// Giảm GPU Overdraw: theme mặc định của React Navigation tô nền rgb(242,242,242) lên
// mỗi scene của native-stack và bottom-tabs. Mỗi màn hình đã tự có nền đặc ở container
// gốc, nên đặt nền scene trong suốt để bớt 2 lớp phủ toàn màn hình.
const AppTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: 'transparent' },
};

export default function App() {
  useEffect(() => {
    const setupFCM = async () => {
      try {
        // Request notification permission
        await requestUserPermission();
        
        // Get FCM token
        const token = await getFCMToken();
        if (token) {
          console.log('FCM Token:', token);
          // TODO: Send token to your server here
          // Example: await api.saveFCMToken(token);
        }
        
        // Listen for foreground messages
        const unsubscribe = onMessageListener(async remoteMessage => {
          console.log('Foreground message received:', remoteMessage);
          // Show alert when app is in foreground
          if (remoteMessage?.notification) {
            Alert.alert(
              remoteMessage.notification.title || i18n.t('common.notice', 'Thông báo'),
              remoteMessage.notification.body
            );
          }
        });
        
        return unsubscribe; // Cleanup on unmount
      } catch (error) {
        console.error('FCM setup error:', error);
      }
    };
    
    setupFCM();
  }, []);

  useEffect(() => {
    const handleUrl = (event) => {
      if (event?.url && event.url.includes('order_history')) {
        navigate('Main', { screen: 'OrderHistoryScreen' });
      }
    };

    // Khi app đang mở hoặc từ background
    const sub = Linking.addEventListener('url', handleUrl);

    // Khi app mở từ trạng thái bị kill
    Linking.getInitialURL().then((url) => {
      if (url && url.includes('order_history')) {
        setTimeout(() => {
          navigate('Main', { screen: 'OrderHistoryScreen' });
        }, 500);
      }
    });

    return () => {
      sub.remove();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <View style={styles.container}>
        <StatusBar
          barStyle="light-content"
          backgroundColor={colors.statusbar}
        />
        <AuthProvider>
          <CartProvider>
            <FavouriteProvider>
              <NavigationContainer ref={navigationRef} linking={linkingConfig} theme={AppTheme}>
                <AppNavigator />
              </NavigationContainer>
            </FavouriteProvider>
          </CartProvider>
        </AuthProvider>
        <CustomDialog ref={dialogRef} />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  // Không đặt backgroundColor ở đây: nền window đã là lớp nền dưới cùng (giảm Overdraw)
  container: {
    flex: 1,
  }
})