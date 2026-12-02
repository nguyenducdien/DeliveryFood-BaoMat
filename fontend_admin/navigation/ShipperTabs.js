import React from "react";
import { Platform } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ShipperHomeScreen from "../screens/shipper/ShipperHomeScreen";
import ShipperHistoryScreen from "../screens/shipper/ShipperHistoryScreen";
import ShipperProfileScreen from "../screens/shipper/ShipperProfileScreen";
import {
  TruckIcon,
  ClockIcon,
  UserCircleIcon,
} from "react-native-heroicons/outline";
import { useTranslation } from "react-i18next";

const Tab = createBottomTabNavigator();

export default function ShipperTabs() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const bottomInset = insets.bottom;
  const tabHeight = 60 + (bottomInset > 0 ? bottomInset : (Platform.OS === "android" ? 10 : 0));
  const bottomPadding = bottomInset > 0 ? bottomInset + 4 : (Platform.OS === "android" ? 10 : 8);

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#00b0b9",
        tabBarInactiveTintColor: "#9ca3af",
        tabBarStyle: {
          backgroundColor: "#ffffff",
          borderTopWidth: 1,
          borderTopColor: "#f3f4f6",
          height: tabHeight,
          paddingBottom: bottomPadding,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
      }}
    >
      <Tab.Screen
        name="ShipperHome"
        component={ShipperHomeScreen}
        options={{
          tabBarLabel: t("shipper.delivering", { defaultValue: "Giao hàng" }),
          tabBarIcon: ({ color, size }) => (
            <TruckIcon color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="ShipperHistory"
        component={ShipperHistoryScreen}
        options={{
          tabBarLabel: t("shipper.history", { defaultValue: "Lịch sử" }),
          tabBarIcon: ({ color, size }) => (
            <ClockIcon color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="ShipperProfile"
        component={ShipperProfileScreen}
        options={{
          tabBarLabel: t("shipper.profile", { defaultValue: "Hồ sơ" }),
          tabBarIcon: ({ color, size }) => (
            <UserCircleIcon color={color} size={size} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}
