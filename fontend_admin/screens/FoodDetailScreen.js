import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRoute, useNavigation } from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import {API_BASE_URL} from "../config/api"

export default function FoodDetailScreen() {
  const { t } = useTranslation();
  const route = useRoute();
  const navigation = useNavigation();

  const { userToken, rfToken } = useAuth();
  const { foodId } = route.params;

  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);

  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [discountPercent, setDiscountPercent] = useState("0");
  const [categoryId, setCategoryId] = useState("foods");

  useEffect(() => {
    const fetchFoodDetail = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/admin/product?id=${foodId}`,
          {
            headers: { Authorization: `Bearer ${rfToken}` },
          }
        );
        if (!response.ok) throw new Error(t("admin.food_load_error", "Không tải được thông tin món ăn."));
        const data = await response.json();

        setName(data.name || "");
        setPrice(data.price?.toString() || "0");
        setDescription(data.description || "");
        setImageUrl(data.image_url || ""); 
        setDiscountPercent(data.discount_percent?.toString() || "0");
        setCategoryId(data.category_id || "foods");
      } catch (error) {
        console.error(error);
        Alert.alert(t("common.error", "Lỗi"), t("admin.food_load_error", "Không tải được thông tin món ăn."));
        navigation.goBack();
      } finally {
        setIsLoading(false);
      }
    };
    if (userToken && foodId) fetchFoodDetail();
  }, [foodId, userToken]);
  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });

    if (!result.canceled) {
      setImageUrl(result.assets[0].uri);
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(t("common.error", "Lỗi"), t("profile.camera_permission_required", "Ứng dụng cần quyền truy cập Camera."));
      return;
    }

    let result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });

    if (!result.canceled) {
      setImageUrl(result.assets[0].uri);
    }
  };


  const handleUpdate = async () => {
    setIsUpdating(true);
    let finalImageUrl = imageUrl;

    try {
      if (imageUrl && imageUrl.startsWith("file://")) {
        console.log("Phát hiện ảnh mới, đang upload...");

        const formData = new FormData();
        const filename = imageUrl.split("/").pop();
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : `image`;

        formData.append("image", {
          uri: imageUrl,
          name: filename,
          type: type,
        });

        const uploadResponse = await fetch(`${API_BASE_URL}/api/upload`, {
          method: "POST",
          body: formData,
          headers: {
            Authorization: `Bearer ${rfToken}`,
          },
        });

        const uploadData = await uploadResponse.json();

        if (!uploadResponse.ok) {
          throw new Error(uploadData.message || t("admin.image_upload_failed", "Upload ảnh thất bại"));
        }

        finalImageUrl = uploadData.imageUrl;
        console.log("Upload thành công. URL mới:", finalImageUrl);
      }

      console.log("Đang cập nhật thông tin sản phẩm...");

      const updateResponse = await fetch(`${API_BASE_URL}/update/${foodId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",

          Authorization: `Bearer ${rfToken}`,
        },
        body: JSON.stringify({
          name,
          price: Number(price),
          description,
          image_url: finalImageUrl,
          discount_percent: Number(discountPercent),
          category_id: categoryId,
        }),
      });

      if (!updateResponse.ok) {
        const errorData = await updateResponse.json();
        throw new Error(errorData.message || t("admin.update_failed", "Cập nhật thông tin thất bại"));
      }

      Alert.alert(t("common.success", "Thành công"), t("admin.food_updated", "Đã cập nhật món ăn."), [
        { text: t("common.ok", "OK"), onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      console.error("Lỗi khi cập nhật:", error);
      Alert.alert(t("common.error", "Lỗi"), (t("admin.cannot_update", "Không thể cập nhật: ") + error.message));
    } finally {
      setIsUpdating(false);
    }
  };

  if (isLoading) {
    return (
      <View className="flex-1 justify-center items-center">
        <ActivityIndicator size="large" color="#00b0b9" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1 }}
    >
      <ScrollView className="flex-1 bg-[#f5fafb] p-6">
        <View className="bg-white p-4 rounded-2xl shadow-sm mb-6">
          <Text className="text-gray-900 font-semibold mb-3 ml-1">
            {t("admin.product_image", "Hình ảnh sản phẩm")}
          </Text>
          <View className="items-center mb-6">
            <Image
              source={{
                uri:
                  imageUrl &&
                  (imageUrl.startsWith("http") || imageUrl.startsWith("file"))
                    ? imageUrl
                    : "https://via.placeholder.com/400x300?text=No+Image",
              }}
              className="w-full h-56 rounded-xl bg-gray-100 mb-4"
              resizeMode="cover"
            />

            <View className="flex-row w-full justify-between gap-3">
              <TouchableOpacity
                onPress={pickImage}
                className="flex-1 bg-blue-50 py-3 rounded-xl items-center border border-blue-100 active:bg-blue-200"
              >
                <Text className="text-[#00b0b9] font-semibold">
                   {t("profile.choose_from_library", "Chọn từ thư viện")}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={takePhoto}
                className="flex-1 bg-blue-50 py-3 rounded-xl items-center border border-blue-100 active:bg-blue-200"
              >
                <Text className="text-[#00b0b9] font-semibold">
                   {t("profile.take_photo", "Chụp ảnh mới")}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <Text className="text-gray-900 font-semibold mb-2 ml-1">{t("admin.food_name", "Tên món")}</Text>
          <TextInput
            className="h-12 border border-gray-200 bg-gray-50 rounded-xl px-4 mb-4 text-gray-800"
            value={name}
            onChangeText={setName}
          />

          <View className="flex-row gap-4 mb-4">
            <View className="flex-1">
              <Text className="text-gray-900 font-semibold mb-2 ml-1">
                {t("admin.price_vnd", "Giá (VNĐ)")}
              </Text>
              <TextInput
                className="h-12 border border-gray-200 bg-gray-50 rounded-xl px-4 text-gray-800"
                value={price}
                onChangeText={setPrice}
                keyboardType="numeric"
              />
            </View>
            <View className="flex-1">
              <Text className="text-gray-900 font-semibold mb-2 ml-1">
                {t("admin.discount_percent", "Giảm (%)")}
              </Text>
              <TextInput
                className="h-12 border border-gray-200 bg-gray-50 rounded-xl px-4 text-gray-800"
                value={discountPercent}
                onChangeText={setDiscountPercent}
                keyboardType="numeric"
                maxLength={3}
              />
            </View>
          </View>

          <Text className="text-gray-900 font-semibold mb-2 ml-1">
            {t("admin.product_category", "Danh mục sản phẩm")}
          </Text>
          <View className="flex-row gap-4 mb-4">
            <TouchableOpacity
              className={`flex-1 h-12 rounded-xl justify-center items-center border ${
                categoryId === "foods"
                  ? "bg-[#00b0b9] border-[#00b0b9]"
                  : "bg-gray-50 border-gray-200"
              }`}
              onPress={() => setCategoryId("foods")}
            >
              <Text
                className={`font-semibold ${
                  categoryId === "foods" ? "text-white" : "text-gray-600"
                }`}
              >
                {t("admin.category_food", "Đồ ăn")}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              className={`flex-1 h-12 rounded-xl justify-center items-center border ${
                categoryId === "beverages"
                  ? "bg-[#00b0b9] border-[#00b0b9]"
                  : "bg-gray-50 border-gray-200"
              }`}
              onPress={() => setCategoryId("beverages")}
            >
              <Text
                className={`font-semibold ${
                  categoryId === "beverages" ? "text-white" : "text-gray-600"
                }`}
              >
                {t("admin.category_drink", "Đồ uống")}
              </Text>
            </TouchableOpacity>
          </View>

          <Text className="text-gray-900 font-semibold mb-2 ml-1">{t("product.description", "Mô tả")}</Text>
          <TextInput
            className="h-24 border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 mb-6 text-gray-800 align-top"
            value={description}
            onChangeText={setDescription}
            multiline
          />

          <TouchableOpacity
            className={`h-14 rounded-xl justify-center items-center shadow-sm ${
              isUpdating ? "bg-gray-400" : "bg-[#00b0b9]"
            }`}
            onPress={handleUpdate}
            disabled={isUpdating}
          >
            {isUpdating ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text className="text-white text-lg font-bold">{t("profile.save_changes", "Lưu thay đổi")}</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
