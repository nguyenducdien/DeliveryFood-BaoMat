import React, { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image } from "react-native";

import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import FoodListScreen from "../screens/FoodListScreen";
import OrderListScreen from "../screens/OrderListScreen";
import RevenueScreen from "../screens/ReveneuScreen";
import EventListScreen from "../screens/EventListScreen";
import ShipperManageScreen from "../screens/ShipperManageScreen";

import {
  CakeIcon,
  ChartBarIcon,
  PlusIcon,
  ShoppingBagIcon,
  UserCircleIcon,
  SparklesIcon,
  TruckIcon,
} from "react-native-heroicons/outline";

import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { navigate } from "./NavigationService";
import { useTranslation } from "react-i18next";

const Tab = createBottomTabNavigator();

function HeaderLeftButton({ navigation }) {
  const [avatarUrl, setAvatarUrl] = useState(null);

  useEffect(() => {
    let alive = true;

    const loadAvatar = async () => {
      try {
        const url = await AsyncStorage.getItem("avatarUrl");
        if (alive) setAvatarUrl(url || null);
      } catch (e) {
        if (alive) setAvatarUrl(null);
      }
    };

    loadAvatar();

    const unsub = navigation?.addListener ? navigation.addListener("focus", loadAvatar) : undefined;

    return () => {
      alive = false;
      unsub?.();
    };
  }, [navigation]);

  const handlePress = () => {
    if (navigation?.navigate) {
      navigation.navigate("Profile");
    } else {
      navigate("Profile");
    }
  };

  return (
    <TouchableOpacity style={{ marginLeft: 16 }} onPress={handlePress}>
      {avatarUrl ? (
        <Image
          source={{ uri: avatarUrl }}
          style={{ width: 34, height: 34, borderRadius: 17 }}
        />
      ) : (
        <UserCircleIcon size={32} color={"#00b0b9"} />
      )}
    </TouchableOpacity>
  );
}


function HeaderRightButton({ navigation }) {
  const handlePress = () => {
    if (navigation?.navigate) {
      navigation.navigate("AddFood");
    } else {
      navigate("AddFood");
    }
  };

  return (
    <TouchableOpacity
      style={{ marginRight: 16 }} 
      onPress={handlePress}
    >
      <View style={{
        flexDirection:'row', 
        borderColor:'#00b0b9' , 
        borderRadius:8, 
        paddingHorizontal:10, 
        paddingVertical:6,   
        backgroundColor:'#00b0b9' , 
        gap:4, 
        justifyContent:'center',
        alignItems:'center',
      }}>
        <View>
          <PlusIcon size={18} color="#ffff" strokeWidth={3} />
        </View>
      </View>
    </TouchableOpacity>
  );
}


function CustomHeaderTitle({ title }) {
  const { t } = useTranslation();
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ color: '#6B7280', fontSize: 12, fontWeight: '500' }}>
        {t("admin.helloAdmin", { defaultValue: "Xin chào, Admin!" })}
      </Text>
      <Text style={{ color: '#111827', fontSize: 18, fontWeight: '700' }}>
        {title}
      </Text>
    </View>
  );
}

export default function AdminTabs() {
  const { t } = useTranslation();

  return (
    <Tab.Navigator
      screenOptions={({ navigation }) => ({
        headerTitleAlign: "center",
        headerStyle: {
          backgroundColor: "white",
          ...styles.headerShadow, 
        },
        tabBarActiveTintColor: "#00b0b9",
        headerLeft: () => <HeaderLeftButton navigation={navigation} />,
        headerRight: () => <HeaderRightButton navigation={navigation} />,
      })}
    >
      <Tab.Screen
        name="Food"
        component={FoodListScreen}
        options={{
          headerTitle: () => <CustomHeaderTitle title={t("admin.food", { defaultValue: "Đồ ăn" })} />,
          tabBarIcon: ({ color, size }) => (
            <CakeIcon color={color} size={size} />
          ),
          tabBarLabel: t("admin.food", { defaultValue: "Đồ ăn" }),
        }}
      />
      <Tab.Screen
        name="Orders"
        component={OrderListScreen}
        options={{
          headerTitle: () => <CustomHeaderTitle title={t("admin.orders", { defaultValue: "Đơn hàng" })} />,
          tabBarIcon: ({ color, size }) => (
            <ShoppingBagIcon color={color} size={size} />
          ),
          tabBarLabel: t("admin.orders", { defaultValue: "Đơn hàng" }),
        }}
      />
      <Tab.Screen
        name="ShipperManagement"
        component={ShipperManageScreen}
        options={{
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <TruckIcon color={color} size={size} />
          ),
          tabBarLabel: t("admin.shippers", { defaultValue: "Tài xế Quán" }),
        }}
      />
      <Tab.Screen
        name="Events"
        component={EventListScreen}
        options={{
          headerTitle: () => <CustomHeaderTitle title={t("admin.events", { defaultValue: "Sự kiện" })} />,
          tabBarIcon: ({ color, size }) => (
            <SparklesIcon color={color} size={size} />
          ),
          tabBarLabel: t("admin.events", { defaultValue: "Sự kiện" }),
        }}
      />
      <Tab.Screen
        name="Revenue"
        component={RevenueScreen}
        options={{
          headerTitle: () => <CustomHeaderTitle title={t("admin.revenue", { defaultValue: "Doanh thu" })} />,
          tabBarIcon: ({ color, size }) => (
            <ChartBarIcon color={color} size={size} />
          ),
          tabBarLabel: t("admin.revenue", { defaultValue: "Doanh thu" }), 
        }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  headerShadow: Platform.select({
    ios: {
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
    },
    android: {
      elevation: 5,
      backgroundColor: "white", 
    },
  }),
  
  buttonShadow: Platform.select({
    ios: {
      shadowColor: "#00b0b9",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 3,
    },
    android: {
      elevation: 4,
    },
  }),
});