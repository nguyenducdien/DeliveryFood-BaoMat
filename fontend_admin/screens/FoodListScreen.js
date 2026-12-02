import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  Platform,
  StyleSheet,
  ActivityIndicator,
  PermissionsAndroid 
} from "react-native";
import { Image } from "expo-image";

import { useNavigation, useIsFocused } from "@react-navigation/native";
import { useAuth } from "../context/AuthContext";
import { SwipeListView } from "react-native-swipe-list-view";
import { API_BASE_URL } from "../config/api";
import * as Device from 'expo-device';
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import i18n from "../i18n";

import { registerForPushNotificationsAsync } from '../utils/notifications';
import { getOptimizedImageUrl } from '../utils/imageOptimizer';

export default function FoodListScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const { userToken, rfToken } = useAuth();
  const isFocused = useIsFocused();

  const [foodList, setFoodList] = useState([]);
  const [loading, setLoading] = useState(true);
  const fetchFoodList = useCallback(async () => {
    if (!userToken) {
      console.log("Chưa đăng nhập, không thể tải món ăn.");
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/admin/all_product`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",

          Authorization: `Bearer ${rfToken}`,
        },
      });

      if (!response.ok) {
        throw new Error(t("admin.load_foods_failed", "Lỗi khi tải danh sách món ăn"));
      }

      const products = await response.json();
      console.log(products);

      const mappedList = products.map((p) => ({
        id: p._id,
        name: p.name,
        price: p.price,
        discount_percent: p.discount_percent || 0,
        is_available: p.is_available, 
        imageUrl: p.image_url, 
      }));
      console.log(mappedList);

      setFoodList(mappedList);
    } catch (error) {
      console.error("Lỗi fetchFoodList:", error.message);
      Alert.alert(t("common.error", "Lỗi"), t("admin.delete_food_failed", "Không thể tải danh sách món ăn từ máy chủ."));
    } finally {
      setLoading(false);
    }
  }, [userToken, t]);

  useEffect(() => {
    if (isFocused) {
      fetchFoodList();
    }
  }, [isFocused, fetchFoodList]);

  useEffect(() => {
    const init = async () => {
      if (isFocused) {
        const fcmTokenStatus = await AsyncStorage.getItem("fcmTokenStatus");
        if (fcmTokenStatus != "registed") registerForPushNotificationsAsync(userToken, rfToken);
      }
    };
    init();
  }, [isFocused]);

  const handleDeleteFood = async (id) => {
    Alert.alert(
      t("common.confirm", "Xác nhận"),
      t("admin.confirm_delete_food", "Bạn có chắc muốn xóa món ăn này?"),
      [
        { text: t("common.cancel", "Hủy") },
        {
          text: t("common.delete", "Xóa"),
          style: "destructive",
          onPress: async () => {
            try {
              const response = await fetch(`${API_BASE_URL}/product/${id}`, {
                method: "DELETE",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${rfToken}`,
                },
              });

              if (!response.ok) {
                const errorText = await response.text();
                throw new Error(errorText || t("admin.delete_food_failed", "Xóa thất bại"));
              }

              Alert.alert(t("common.success", "Thành công"), t("admin.delete_food_success", "Đã xóa món ăn."));

              fetchFoodList();
            } catch (error) {
              console.error("Lỗi xóa món ăn:", error);
              Alert.alert(t("common.error", "Lỗi"), t("admin.delete_food_failed", "Không thể xóa món ăn này."));
            }
          },
        },
      ]
    );
  };


  const handleToggleStock = async (id, current_is_available) => {

    console.log(rfToken);

    const new_is_available = !current_is_available;
    try {
      const response = await fetch(`${API_BASE_URL}/update/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rfToken}`,
        },
        body: JSON.stringify({
          is_available: new_is_available,
        }),
      });

      if (!response.ok) {
        throw new Error(t("admin.update_stock_failed", "Cập nhật trạng thái thất bại"));
      }

      fetchFoodList();
    } catch (error) {
      console.error("Lỗi handleToggleStock:", error);
      Alert.alert(t("common.error", "Lỗi"), t("admin.update_stock_failed", "Cập nhật trạng thái thất bại."));
    }
  };

  const renderVisibleItem = ({ item }) => (
    <TouchableOpacity
      activeOpacity={1.0}
      onPress={() => navigation.navigate("FoodDetail", { foodId: item.id })}
    >
      <View style={[styles.cardShadow, styles.card]}>
        <View className="flex-row items-center gap-4 flex-1">
          <View style={[styles.imageShadow, styles.imageContainer]}>
            <Image
              source={{
                uri: item.imageUrl ? getOptimizedImageUrl(item.imageUrl, 120, 120) : "https://via.placeholder.com/150",
              }}
              style={{ width: 60, height: 60, borderRadius: 30 }}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={150}
            />
          </View>

          <View className="flex-1">
            <Text
              numberOfLines={1}
              className={`text-lg font-semibold ${!item.is_available
                ? "text-gray-400 line-through"
                : "text-gray-900"
                }`}
            >
              {item.name}
            </Text>
            {item.discount_percent > 0 ? (
              <View className="flex-row items-center gap-2">
                <Text className="text-sm font-bold text-[#00b0b9]">
                  {Math.round(
                    item.price * (1 - (item.discount_percent > 1 ? item.discount_percent / 100 : item.discount_percent))
                  ).toLocaleString("vi-VN")}{" "}
                  {t("common.currency", "VNĐ")}
                </Text>
                <Text className="text-xs text-gray-400 line-through">
                  {item.price.toLocaleString("vi-VN")}
                </Text>
                <Text className="text-xs font-bold text-red-500 bg-red-100 px-1.5 py-0.5 rounded">
                  -{Math.round(item.discount_percent > 1 ? item.discount_percent : item.discount_percent * 100)}%
                </Text>
              </View>
            ) : (
              <Text className="text-sm text-gray-600">
                {item.price.toLocaleString("vi-VN")} {t("common.currency", "VNĐ")}
              </Text>
            )}
          </View>
        </View>
        {!item.is_available ? (
          <Text className="text-red-500 font-bold text-xs absolute top-0 right-0 mt-1 mr-2">
            {t("admin.out_of_stock", "HẾT HÀNG")}
          </Text>
        ) : (
          <Text className="text-[#00b0b9] font-bold text-xs absolute top-0 right-0 mt-1 mr-2">
            {t("admin.in_stock", "CÒN HÀNG")}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
  const renderHiddenItem = ({ item }) => (
    <View style={styles.hiddenActionsContainer}>
      <TouchableOpacity
        onPress={() => navigation.navigate("FoodDetail", { foodId: item.id })}
        style={[styles.hiddenButton, { backgroundColor: "#e0f2fe" }]}
      >
        <Text style={{ color: "#0284c7", fontSize: 12, fontWeight: "600" }}>
          {t("admin.edit", "Sửa")}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => handleToggleStock(item.id, item.is_available)}
        style={[
          styles.hiddenButton,
          { backgroundColor: !item.is_available ? "#dcfce7" : "#fef9c3" },
        ]}
      >
        <Text
          style={{
            color: !item.is_available ? "#166534" : "#a16207",
            fontSize: 12,
            fontWeight: "600",
          }}
        >
          {!item.is_available ? t("admin.open_sale", "Mở Bán") : t("admin.out_of_stock", "Hết Hàng")}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => handleDeleteFood(item.id)}
        style={[styles.hiddenButton, { backgroundColor: "#fee2e2" }]}
      >
        <Text style={{ color: "#dc2626", fontSize: 12, fontWeight: "600" }}>
          {t("common.delete", "Xóa")}
        </Text>
      </TouchableOpacity>
    </View>
  );


  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-[#f5fafb]">
        <ActivityIndicator size="large" color="#00b0b9" />
        <Text className="mt-3 text-gray-500">{t("admin.loading_admin", "Đang tải dữ liệu Admin...")}</Text>
      </View>
    );
  }


  return (
    <View className="flex-1 bg-[#f5fafb]">
      <SwipeListView
        data={foodList}
        renderItem={renderVisibleItem}
        renderHiddenItem={renderHiddenItem}
        keyExtractor={(item) => String(item.id || item._id)}
        contentContainerStyle={{ paddingVertical: 16 }}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        ListEmptyComponent={
          <Text className="text-center text-gray-500 mt-10">
            {t("admin.no_foods", "Chưa có món ăn nào.")}
          </Text>
        }
        disableRightSwipe={true}
        rightOpenValue={-200}
      />
    </View>
  );
}


const styles = StyleSheet.create({
  card: {
    padding: 16,
    marginHorizontal: 16,
    borderRadius: 16,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
  },
  cardShadow: Platform.select({
    ios: {
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.05,
      shadowRadius: 10,
    },
    android: {
      elevation: 5,
    },
  }),
  imageContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "white",
  },
  imageShadow: Platform.select({
    ios: {
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 5 },
      shadowOpacity: 0.1,
      shadowRadius: 5,
    },
    android: {
      elevation: 8,
    },
  }),
  hiddenActionsContainer: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "stretch",
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    overflow: "hidden",
  },
  hiddenButton: {
    width: 70, 
    justifyContent: "center",
    alignItems: "center",
  },
});
