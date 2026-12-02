import React, { useState, useEffect, useCallback, useMemo, memo } from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  ScrollView,
  FlatList,
  Platform,
  ActivityIndicator,
  Dimensions,
  PermissionsAndroid,
  Alert
} from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import HomeHeader from "../components/HomeHeader";
import { useBottomNavSpace } from '../components/BottomNavigation';
import PromoSwiper from "../components/PromoSwiper";
import FoodCard from "../components/FoodCard";
import { colors } from "../global/styles";
import { Icon } from "react-native-elements";
import { useAuth } from "../context/AuthContext";
import * as Device from 'expo-device';
import AsyncStorage from "@react-native-async-storage/async-storage";
// --- IMPORT CONTEXT ---
import { useCartState, useCartDispatch } from '../context/CartContext';
import { useFavourite } from '../context/FavouriteContext'; // Import đúng hook
import messaging from '@react-native-firebase/messaging';
import { requestUserPermission } from "../utils/notifications";
import { API_BASE_URL } from '../api/config'
import i18n from "../i18n";

const SCREEN_WIDTH = Dimensions.get("window").width;
const CARD_SPACING = 20;
const CARD_WIDTH = (SCREEN_WIDTH - 3 * CARD_SPACING) / 2;

const registerForPushNotificationsAsync = async (userToken, rfToken, userInfo) => {
  if (!userToken || !rfToken || !userInfo) return;

  if (!Device.isDevice) {
    console.warn('Cần thiết bị thật để lấy token.');
    return;
  }
  const fcmTokenStatus = await AsyncStorage.getItem("fcmTokenStatus");
  try {
    await requestUserPermission();
    if (fcmTokenStatus !== "registed") {
      if (Platform.OS === 'ios') {
        await messaging().registerDeviceForRemoteMessages();
      }
      const token = await messaging().getToken();

      const response = await fetch(`${API_BASE_URL}/auth/update/${userInfo._id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userToken || rfToken}`,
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
      console.log(' Server đã LƯU token thành công!');
    }
  } catch (error) {
    console.error(' Lỗi đăng ký thông báo:', error.message);
    await AsyncStorage.setItem("fcmTokenStatus", "unregisted");
    Alert.alert(
      i18n.t("notification.register_error", "Lỗi đăng ký thông báo"),
      error.message
    );
  }
};

const FoodCardItem = React.memo(
  ({ item, isLiked, onLike, onAdd, onPress, cardWidth, cardSpacing }) => {
    const product = item.product || item;
    const handleLike = useCallback(() => onLike(product), [product, onLike]);
    const handleAdd = useCallback(() => onAdd(product), [product, onAdd]);
    const handlePress = useCallback(() => onPress(product), [product, onPress]);
    const style = {
      width: cardWidth,
      marginRight: cardSpacing,
      marginLeft: 0,
    };

    const imageUri = {
      uri: product.image_url
        ? product.image_url.startsWith("http")
          ? product.image_url
          : `${API_BASE_URL}/${product.image_url}`
        : "https://via.placeholder.com/150",
    };

    return (
      <FoodCard
        dishName={product.name}
        price={product.price || 0}
        discountPercent={product.discount_percent || 0}
        image={imageUri}
        liked={isLiked}
        onLike={handleLike}
        onAdd={handleAdd}
        style={style}
        onPress={handlePress}
      />
    );
  },
  (prevProps, nextProps) => {
    const prevProd = prevProps.item.product || prevProps.item;
    const nextProd = nextProps.item.product || nextProps.item;
    return prevProd._id === nextProd._id && prevProps.isLiked === nextProps.isLiked;
  }
);

const HorizontalFoodList = React.memo(({ dataList, emptyMessage, renderItem, extraData }) => {
  const keyExtractor = useCallback((item, index) => {
    const product = item.product || item;
    return String(product._id || product.id || index);
  }, []);

  const emptyComponent = useMemo(() => (
    <View style={[styles.emptyContainer, { width: SCREEN_WIDTH - 40 }]}>
      <Text style={styles.emptyText}>{emptyMessage}</Text>
    </View>
  ), [emptyMessage]);

  const contentStyle = useMemo(() => ({
    paddingHorizontal: 20,
    paddingBottom: 20,
  }), []);

  const ITEM_LENGTH = CARD_WIDTH + CARD_SPACING;
  const getItemLayout = useCallback((data, index) => ({
    length: ITEM_LENGTH,
    offset: ITEM_LENGTH * index,
    index,
  }), [ITEM_LENGTH]);

  return (
    <FlatList
      data={dataList}
      keyExtractor={keyExtractor}
      horizontal
      showsHorizontalScrollIndicator={false}
      decelerationRate="fast"
      snapToInterval={2 * (CARD_WIDTH + CARD_SPACING)}
      snapToAlignment="start"
      contentContainerStyle={contentStyle}
      renderItem={renderItem}
      ListEmptyComponent={emptyComponent}
      extraData={extraData}
      initialNumToRender={6}
      maxToRenderPerBatch={8}
      windowSize={5}
      removeClippedSubviews={Platform.OS === 'android'}
      getItemLayout={getItemLayout}
    />
  );
});

export default function HomeScreen({ navigation }) {
  const { t } = useTranslation();
  const bottomSpace = useBottomNavSpace();
  const { userToken, rfToken, userInfo } = useAuth();
  const [trendingFoods, setTrendingFoods] = useState([]);
  const [suggestedFoods, setSuggestedFoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const isFocused = useIsFocused();

  const { itemCount } = useCartState();
  const { addToCart } = useCartDispatch();
  const { isFavourite, toggleItem, favourites } = useFavourite();

  const fetchTrending = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/trending`);
      const data = await response.json();
      if (data) setTrendingFoods(data);
    } catch (error) {
      console.error("Error fetching trending:", error);
    }
  }, []);

  const fetchSuggested = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/foods`);
      const data = await response.json();

      if (data && data.length > 0) {
        const todayKey = new Date().toDateString();
        const shuffledData = data
          .map((item) => {
            const uniqueString = (item._id || item.id) + todayKey;
            let hash = 0;
            for (let i = 0; i < uniqueString.length; i++) {
              hash = (hash << 5) - hash + uniqueString.charCodeAt(i);
              hash |= 0;
            }
            return { item, sortKey: hash };
          })
          .sort((a, b) => a.sortKey - b.sortKey)
          .map((x) => x.item);

        setSuggestedFoods(shuffledData.slice(0, 3));
      }
    } catch (error) {
      console.error("Error fetching suggested:", error);
    }
  }, []);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchTrending(), fetchSuggested()]);
      setLoading(false);
    };
    loadData();
  }, [fetchTrending, fetchSuggested]);

  useEffect(() => {
    const init = async () => {
      if (isFocused && userInfo) {
        const fcmTokenStatus = await AsyncStorage.getItem("fcmTokenStatus");
        if (fcmTokenStatus !== "registed") {
          registerForPushNotificationsAsync(userToken, rfToken, userInfo);
        }
      }
    };
    init();
  }, [isFocused, userToken, rfToken, userInfo]);



  const handleLike = useCallback((product) => {
    toggleItem(product);
  }, [toggleItem]);

  const handleAddToCart = useCallback((product) => {
    addToCart(product);
  }, [addToCart]);

  const handleNavigateDetail = useCallback((product) => {
    navigation.navigate('ProductDetail', { product });
  }, [navigation]);

  const renderItem = useCallback(({ item }) => {
    const product = item.product || item;
    const liked = isFavourite(product);

    return (
      <FoodCardItem
        item={item}
        isLiked={liked}
        onLike={handleLike}
        onAdd={handleAddToCart}
        onPress={handleNavigateDetail}
        cardWidth={CARD_WIDTH}
        cardSpacing={CARD_SPACING}
      />
    );
  }, [isFavourite, handleLike, handleAddToCart, handleNavigateDetail]);



  const handleMenuPress = useCallback(() => {
    navigation.navigate("Profile");
  }, [navigation]);

  const handleCartPress = useCallback(() => {
    navigation.navigate("MyOrder");
  }, [navigation]);

  return (
    <View style={styles.container}>
      <HomeHeader
        navigation={navigation}
        cartCount={itemCount}
        onMenuPress={handleMenuPress}
        onCartPress={handleCartPress}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomSpace }]}
      >
        <PromoSwiper />

        {/* --- THANH CHỌN DANH MỤC --- */}
        <View style={styles.categoryContainer}>
          {[
            { key: "all_product", label: t("home.all", "Tất cả"), icon: "food-fork-drink", type: "material-community" },
            { key: "foods", label: t("home.foods", "Đồ ăn"), icon: "hamburger", type: "material-community" },
            { key: "beverages", label: t("home.drinks", "Đồ uống"), icon: "cup-water", type: "material-community" },
          ].map((category) => {
            return (
              <TouchableOpacity
                key={category.key}
                style={styles.categoryBtn}
                onPress={() => {
                  navigation.navigate("FoodListScreen", {
                    title: category.label,
                    apiPath: category.key,
                  });
                }}
              >
                <Icon
                  name={category.icon}
                  type={category.type}
                  color={colors.buttons}
                  size={20}
                />
                <Text style={styles.categoryText}>
                  {category.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading ? (
          <ActivityIndicator
            size="large"
            color={colors.buttons}
            style={{ marginTop: 50 }}
          />
        ) : (
          <>

            {/* --- XU HƯỚNG --- */}
            <View style={styles.sectionHeader}>
              <Text style={styles.headerText}>{t("home.trending", "Xu hướng")}</Text>
            </View>
            <View style={styles.foodListContainer}>
              <HorizontalFoodList
                dataList={trendingFoods}
                emptyMessage={t("home.no_trending", "Chưa có sản phẩm nổi bật")}
                renderItem={renderItem}
                extraData={favourites}
              />
            </View>

            {/* --- GỢI Ý HÔM NAY --- */}
            <View style={styles.sectionHeader}>
              <Text style={styles.headerText}>{t("home.suggestions", "Gợi ý hôm nay")}</Text>
            </View>
            <View style={styles.foodListContainer}>
              <HorizontalFoodList
                dataList={suggestedFoods}
                emptyMessage={t("home.no_suggestions", "Hôm nay chưa có gợi ý nào!")}
                renderItem={renderItem}
                extraData={favourites}
              />
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8f9fa" },
  scrollContent: { paddingBottom: 100 },
  categoryContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginTop: 15,
    marginBottom: 5,
    gap: 10,
  },
  categoryBtn: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    // Không dùng shadow/elevation (giảm GPU Overdraw): đã có viền mảnh
  },
  categoryText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.grey1,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginTop: 20,
    marginBottom: 10,
  },
  headerText: { fontSize: 20, fontWeight: "700", color: colors.grey1 },
  foodListContainer: { minHeight: 200 },
  emptyContainer: {
    height: 150,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.grey4,
    borderStyle: "dashed",
  },
  emptyText: { fontSize: 14, color: colors.grey3 },
  viewAllButton: {
    marginHorizontal: 20,
    marginTop: 20,
    backgroundColor: colors.buttons,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.buttons,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  viewAllButtonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
});