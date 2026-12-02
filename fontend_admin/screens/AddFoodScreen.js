import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Pressable,
  StyleSheet
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import {
  CakeIcon,
  CurrencyDollarIcon,
  TagIcon,
  PencilIcon,
  PhotoIcon,
} from "react-native-heroicons/outline";
import { useAuth } from "../context/AuthContext";
import { useTranslation } from "react-i18next";

import { API_BASE_URL } from "../config/api"
export default function AddFoodScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [discount, setDiscount] = useState("");
  const [description, setDescription] = useState("");
  const [imageUri, setImageUri] = useState(null);
  const [categoryId, setCategoryId] = useState("foods");
  const { userToken, rfToken } = useAuth();
  const [isUploading, setIsUploading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const handleTakePhoto = async () => {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    if (permissionResult.granted === false) {
      Alert.alert(t("common.error", "Lỗi"), t("profile.camera_permission_required", "Bạn phải cấp quyền truy cập camera!"), [
        { text: t("common.ok", "OK") },
      ]);
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      setImageUri(result.assets[0].uri);
    }
  };

  const handleChooseLibrary = async () => {
    const permissionResult =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permissionResult.granted === false) {
      Alert.alert(t("common.error", "Lỗi"), t("profile.gallery_permission_required", "Bạn phải cấp quyền truy cập thư viện!"), [
        { text: t("common.ok", "OK") },
      ]);
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      setImageUri(result.assets[0].uri);
    }
  };

  const handleChooseImage = () => {
    setModalVisible(true);

  };

  const handleAddFood = async () => {

    if (!name || !price || !imageUri) {
      Alert.alert(t("common.error", "Lỗi"), t("admin.fill_food_required", "Vui lòng nhập Tên, Giá và chọn Ảnh cho món ăn."));
      return;
    }

    setIsUploading(true);
    let finalImageUrl = "";

    try {

      console.log("Đang upload ảnh lên Cloudinary...");
      const formData = new FormData();
      const filename = imageUri.split("/").pop();
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : `image`;


      formData.append("image", {
        uri: imageUri,
        name: filename,
        type: type,
      });

      const uploadResponse = await fetch(`${API_BASE_URL}/api/upload`, {
        method: "POST",
        headers: {

          Authorization: `Bearer ${rfToken}`,
        },
        body: formData,
      });

      const uploadData = await uploadResponse.json();
      if (!uploadResponse.ok) {
        throw new Error(uploadData.message || t("admin.image_upload_failed", "Upload ảnh thất bại"));
      }


      finalImageUrl = uploadData.imageUrl;
      console.log("Upload thành công. URL:", finalImageUrl);


      console.log("Đang thêm sản phẩm vào database...");
      const addResponse = await fetch(`${API_BASE_URL}/add`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",

          Authorization: `Bearer ${rfToken}`,
        },
        body: JSON.stringify({
          name: name,
          price: Number(price),
          description: description,
          discount_percent: Number(discount || 0),
          image_url: finalImageUrl,
          category_id: categoryId,
        }),
      });

      const addData = await addResponse.json();
      if (!addResponse.ok) {
        throw new Error(addData.message || t("admin.add_food_failed", "Thêm món ăn thất bại"));
      }


      Alert.alert(t("common.success", "Thành công"), t("admin.add_food_success", "Đã thêm món ăn mới thành công."), [
        {
          text: t("common.ok", "OK"),
          onPress: () => navigation.goBack(),
        },
      ]);

    } catch (error) {
      console.error("Lỗi khi thêm món ăn:", error);
      Alert.alert(t("common.error", "Lỗi"), (t("admin.cannot_add_food", "Không thể thêm món ăn: ") + error.message));
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1 }}

    >
      <ScrollView
        className="flex-1 bg-white"
        contentContainerStyle={{ padding: 24, paddingBottom: 60 }}
      >
        <Modal
          animationType="fade"
          transparent={true}
          visible={modalVisible}
          onRequestClose={() => {
            setModalVisible(false);
          }}
        >

          <Pressable
            style={styles.modalOverlay}
            onPress={() => setModalVisible(false)}
          >

            <Pressable className="w-4/5 bg-white rounded-xl p-6"
              onPress={() => { }}
            >
              <Text className="text-xl font-bold text-gray-800 mb-2">
                {t("profile.choose_photo_from", "Chọn ảnh món ăn")}
              </Text>
              <Text className="text-base text-gray-600 mb-6">
                {t("profile.choose_photo_desc", "Bạn muốn lấy ảnh từ đâu?")}
              </Text>


              <TouchableOpacity
                className="py-3 px-2 rounded-lg active:bg-gray-100"
                onPress={() => {
                  setModalVisible(false);
                  handleTakePhoto();
                }}
              >
                <Text className="text-lg text-blue-600">{t("profile.take_photo", "Chụp ảnh mới")}</Text>
              </TouchableOpacity>


              <TouchableOpacity
                className="py-3 px-2 rounded-lg active:bg-gray-100"
                onPress={() => {
                  setModalVisible(false);
                  handleChooseLibrary();
                }}
              >
                <Text className="text-lg text-blue-600">{t("profile.choose_from_library", "Thư viện")}</Text>
              </TouchableOpacity>

              {/* Nút 3: Hủy */}
              <TouchableOpacity
                className="py-3 px-2 mt-2 rounded-lg active:bg-gray-100"
                onPress={() => setModalVisible(false)}
              >
                <Text className="text-lg text-red-500 font-semibold">{t("common.cancel", "Hủy")}</Text>
              </TouchableOpacity>

            </Pressable>
          </Pressable>
        </Modal>
        <Text className="text-base font-semibold text-gray-700 mb-2">
          {t("admin.food_image", "Ảnh món ăn")}
        </Text>
        <TouchableOpacity
          onPress={handleChooseImage}
          className="w-full h-40 bg-gray-100 rounded-lg flex-col justify-center items-center mb-6 overflow-hidden"
        >
          {imageUri ? (
            <Image source={{ uri: imageUri }} className="w-full h-full" />
          ) : (
            <>
              <PhotoIcon size={40} color="#9CA3AF" />
              <Text className="text-gray-500 mt-2">{t("admin.choose_image_required", "Chọn ảnh (bắt buộc)")}</Text>
            </>
          )}
        </TouchableOpacity>

        <Text className="text-base font-semibold text-gray-700 mb-2">
          {t("admin.food_name", "Tên món ăn")}
        </Text>
        <View className="flex-row items-center bg-gray-100 rounded-lg h-14 px-4 mb-4">
          <CakeIcon size={20} color="#6B7280" />
          <TextInput
            className="flex-1 ml-3 text-base text-gray-800"
            placeholder={t("admin.food_name_placeholder", "Ví dụ: Phở Bò Tái Chín")}
            value={name}
            onChangeText={setName}
          />
        </View>

        <Text className="text-base font-semibold text-gray-700 mb-2">
          {t("admin.food_price", "Giá (VNĐ)")}
        </Text>
        <View className="flex-row items-center bg-gray-100 rounded-lg h-14 px-4 mb-4">
          <CurrencyDollarIcon size={20} color="#6B7280" />
          <TextInput
            className="flex-1 ml-3 text-base text-gray-800"
            placeholder={t("admin.food_price_placeholder", "Ví dụ: 50000")}
            value={price}
            onChangeText={setPrice}
            keyboardType="numeric"
          />
        </View>

        <Text className="text-base font-semibold text-gray-700 mb-2">
          {t("admin.food_discount", "Giảm giá (%)")}
        </Text>
        <View className="flex-row items-center bg-gray-100 rounded-lg h-14 px-4 mb-4">
          <TagIcon size={20} color="#6B7280" />
          <TextInput
            className="flex-1 ml-3 text-base text-gray-800"
            placeholder={t("admin.food_discount_placeholder", "Ví dụ: 10")}
            value={discount}
            onChangeText={setDiscount}
            keyboardType="numeric"
          />
        </View>

        <Text className="text-base font-semibold text-gray-700 mb-2">
          {t("admin.food_category", "Danh mục sản phẩm")}
        </Text>
        <View className="flex-row gap-4 mb-4">
          <TouchableOpacity
            className={`flex-1 h-12 rounded-lg justify-center items-center border ${categoryId === "foods"
              ? "bg-[#00b0b9] border-[#00b0b9]"
              : "bg-gray-100 border-gray-200"
              }`}
            onPress={() => setCategoryId("foods")}
          >
            <Text
              className={`font-semibold ${categoryId === "foods" ? "text-white" : "text-gray-600"
                }`}
            >
              {t("admin.food", "Đồ ăn")}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            className={`flex-1 h-12 rounded-lg justify-center items-center border ${categoryId === "beverages"
              ? "bg-[#00b0b9] border-[#00b0b9]"
              : "bg-gray-100 border-gray-200"
              }`}
            onPress={() => setCategoryId("beverages")}
          >
            <Text
              className={`font-semibold ${categoryId === "beverages" ? "text-white" : "text-gray-600"
                }`}
            >
              {t("home.drinks", "Đồ uống")}
            </Text>
          </TouchableOpacity>
        </View>

        <Text className="text-base font-semibold text-gray-700 mb-2">{t("admin.food_description", "Mô tả")}</Text>
        <View
          className="flex-row bg-gray-100 rounded-lg px-4 py-3 mb-6 "
          style={{ minHeight: 100 }}
        >
          <PencilIcon size={20} color="#6B7280" style={{ marginTop: 2 }} />
          <TextInput
            className="flex-1 ml-3 text-base text-gray-800 "
            placeholder={t("admin.desc_placeholder", "Mô tả ngắn về món ăn")}
            value={description}
            onChangeText={setDescription}
            multiline
            style={{ textAlignVertical: "top", minHeight: 80 }}
          />
        </View>


        <TouchableOpacity
          className={`h-14 rounded-lg justify-center items-center shadow ${isUploading ? "bg-gray-400" : "bg-[#00b0b9]"
            }`}
          onPress={handleAddFood}
          disabled={isUploading}
        >
          {isUploading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text className="text-white text-base font-bold">{t("admin.add_food_btn", "Thêm món")}</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
});