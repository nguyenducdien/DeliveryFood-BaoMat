import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext'; 
import { ActivityIndicator, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import LoginScreen from '../screens/Login'; 
import AdminTabs from './AdminTabs';
import ShipperTabs from './ShipperTabs';
import AddFoodScreen from '../screens/AddFoodScreen';
import FoodDetailScreen from '../screens/FoodDetailScreen';
import ProfileScreen from '../screens/ProfileScreen';
import AddEditEventScreen from '../screens/AddEditEventScreen';
import EventDetailScreen from '../screens/EventDetailScreen';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  const { t } = useTranslation();
  const auth = useAuth();
  const userToken = auth?.userToken;
  const userRole = auth?.userRole || 'admin';
  // Chỉ hiện màn hình loading lúc khôi phục phiên khi mở app. Không dùng isLoading (đăng nhập/đăng xuất)
  // vì nó sẽ gỡ cả màn hình đăng nhập đang hiển thị và làm mất dữ liệu đã nhập.
  const isInitializing = auth?.isInitializing ?? true;

  if (isInitializing) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' }}>
        <ActivityIndicator size="large" color="#00b0b9" />
      </View>
    );
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!userToken ? (
        <Stack.Screen 
          name="Login" 
          component={LoginScreen} 
        />
      ) : userRole === 'shipper' ? (
        <Stack.Group>
          <Stack.Screen 
            name="ShipperMain" 
            component={ShipperTabs} 
          />
          <Stack.Screen 
            name="ShipperMap" 
            component={require('../screens/shipper/ShipperMapScreen').default}
            options={{ title: t('shipper.route_map', 'Bản đồ tuyến đường'), headerShown: false }}
          />
        </Stack.Group>
      ) : (
        <Stack.Group>
          <Stack.Screen 
            name="Main" 
            component={AdminTabs} 
          />
          <Stack.Screen 
            name="AddFood" 
            component={AddFoodScreen}
            options={{ 
              title: t('admin.add_food', 'Thêm món ăn mới'),
              presentation: 'modal',
              headerShown: true,
            }}
          />
          <Stack.Screen 
            name="Profile" 
            component={ProfileScreen}
            options={{ 
              title: t('admin.profile', 'Profile Quản trị'),
              presentation: 'modal', 
              headerShown: true,
            }}
          />
          <Stack.Screen 
            name="FoodDetail" 
            component={FoodDetailScreen}
            options={{ 
              title: t('admin.food_detail', 'Chi tiết món ăn'),
              headerShown: true,
            }}
          />
          <Stack.Screen 
            name="AddEditEvent" 
            component={AddEditEventScreen}
            options={{ 
              title: t('events.event_info', 'Thông tin sự kiện'),
              presentation: 'modal',
              headerShown: true,
            }}
          />
          <Stack.Screen 
            name="EventDetail" 
            component={EventDetailScreen}
            options={{ 
              title: t('events.detail_title', 'Chi tiết sự kiện'),
              headerShown: true,
            }}
          />
        </Stack.Group>
      )}
    </Stack.Navigator>
  );
}

