import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { View, ActivityIndicator } from "react-native";
import { useAuth } from '../context/AuthContext';

import SignInScreen from "../screens/authScreens/SignInScreen";
import SignUpScreen from "../screens/authScreens/SignUpScreen";
import SignInWelcomeScreen from "../screens/authScreens/SignInWelcomeScreen";
import MyOrderScreen from "../screens/MyOrderScreen";
import FoodListScreen from "../screens/authScreens/FoodListScreen";
import ProductDetailScreen from "../screens/ProductDetailScreen";
import ProfileScreen from "../screens/ProfileScreen";
import CheckOutScreen from '../screens/CheckOutScreen';
import CheckOutSuccess from '../screens/CheckOutSuccess';
import EventDetailScreen from '../screens/EventDetailScreen';
import EventListScreen from '../screens/EventListScreen';
import OrderTrackingScreen from '../screens/OrderTrackingScreen';
import MainTabs from './MainTabs';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  // Chỉ hiện màn hình loading lúc khôi phục phiên khi mở app. Không dùng isLoading (đăng nhập/đăng ký)
  // vì nó sẽ gỡ cả màn hình đăng nhập đang hiển thị.
  const { userToken, isInitializing } = useAuth();

  if (isInitializing) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#fff" }}>
        <ActivityIndicator size="large" color="#00b0b9" />
      </View>
    );
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {userToken == null ? (
        <>
          <Stack.Screen name="SignInWelcome" component={SignInWelcomeScreen} />
          <Stack.Screen name="SignIn" component={SignInScreen} />
          <Stack.Screen name="SignUp" component={SignUpScreen} />
        </>
      ) : (
        <>
          <Stack.Screen name="Main" component={MainTabs} />
          <Stack.Screen name="Profile" component={ProfileScreen} />
          <Stack.Screen name="ProductDetail" component={ProductDetailScreen} />
          <Stack.Screen name="MyOrder" component={MyOrderScreen} />
          <Stack.Screen name="FoodListScreen" component={FoodListScreen} />
          <Stack.Screen name="CheckOutScreen" component={CheckOutScreen} />
          <Stack.Screen name="CheckOutSuccess" component={CheckOutSuccess} />
          <Stack.Screen name="OrderTracking" component={OrderTrackingScreen} />
          <Stack.Screen name="EventDetail" component={EventDetailScreen} />
          <Stack.Screen name="EventList" component={EventListScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}
