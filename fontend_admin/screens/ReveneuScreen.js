import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  Dimensions,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { BarChart } from "react-native-chart-kit";
import { useAuth } from "../context/AuthContext";
import { useIsFocused } from '@react-navigation/native';
import { useTranslation } from "react-i18next";
const screenWidth = Dimensions.get("window").width;
const chartConfig = {
  backgroundColor: "#ffffff",
  backgroundGradientFrom: "#f0f9ff",
  backgroundGradientTo: "#e0f2fe",
  decimalPlaces: 3,
  color: (opacity = 1) => `rgba(59, 130, 246, ${opacity})`,
  labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
  style: { borderRadius: 16 },
  propsForBackgroundLines: { strokeDasharray: "", stroke: "#e0f2fe" },
  propsForLabels: { fontSize: 10 },
};

import { API_BASE_URL } from "../config/api";

export default function RevenueScreen() {
  const { t } = useTranslation();
  const { userToken, rfToken } = useAuth();
  const isFocused = useIsFocused();

  const getInitialChartData = () => ({
    labels: ["..."],
    datasets: [{ data: [0] }],
    legend: [t("admin.revenue_million", "Doanh thu (triệu VNĐ)")],
  });

  const [chartData, setChartData] = useState(getInitialChartData);
  const [chartMax, setChartMax] = useState(10);
  const [dynamicChartWidth, setDynamicChartWidth] = useState(screenWidth - 32);
  const [isLoadingChart, setIsLoadingChart] = useState(true);
  const [selectedPoint, setSelectedPoint] = useState(null);

  const [topProducts, setTopProducts] = useState([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);

  const transformDataForChart = (reports) => {
    if (!reports || reports.length === 0) return getInitialChartData();
    reports.sort((a, b) => a.month - b.month);
    const labels = reports.map((r) => `${r.month}/${r.year}`);
    const data = reports.map((r) => r.total_revenue / 1000000);

    const maxVal = Math.max(...data, 1);
    setChartMax(Math.ceil(maxVal));

    const CHART_PADDING = 32;
    const MIN_SCREEN_WIDTH = screenWidth - CHART_PADDING;
    const SPACE_PER_POINT = 60;
    setDynamicChartWidth(
      Math.max(MIN_SCREEN_WIDTH, labels.length * SPACE_PER_POINT)
    );

    return {
      labels: labels,
      datasets: [{ data: data }],
      legend: [t("admin.revenue_million", "Doanh thu (triệu VNĐ)")],
    };
  };

  const fetchRevenueChart = async () => {
    if (!userToken) return;
    setIsLoadingChart(true);
    try {
      const year = new Date().getFullYear();
      const response = await fetch(`${API_BASE_URL}/revenue?year=${year}`, {
        headers: { Authorization: `Bearer ${rfToken}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || t("admin.load_chart_error", "Lỗi tải biểu đồ"));

      setChartData(transformDataForChart(data));
    } catch (error) {
      console.error("Chart Error:", error);
    } finally {
      setIsLoadingChart(false);
    }
  };

  const fetchTopProducts = async () => {
    setIsLoadingProducts(true);
    try {
      const response = await fetch(`${API_BASE_URL}/trending`);
      const data = await response.json();

      if (!response.ok) throw new Error(t("admin.load_trending_error", "Không thể tải top sản phẩm"));

      console.log("data", data);

      const mappedProducts = data.map((item) => ({
        id: item._id,
        name: item.product.name,

        quantity: item.totalQuantity || 0,

        revenue: (item.price || 0) * (item.sold || 0),
      }));

      setTopProducts(mappedProducts);
    } catch (error) {
      console.error("Top Product Error:", error);
    } finally {
      setIsLoadingProducts(false);
    }
  };

  useEffect(() => {
    if (isFocused && userToken) {
      fetchRevenueChart();
      fetchTopProducts();
    }
  }, [isFocused, userToken]);

  return (
    <ScrollView className="flex-1 bg-white" nestedScrollEnabled={true}>
      <View className="p-4">


        <Text className="text-xl font-semibold mb-2 text-center">
          {t("admin.revenue_months", "Doanh thu các tháng")}
        </Text>
        {isLoadingChart ? (
          <View className="h-[250px] justify-center items-center">
            <ActivityIndicator size="large" color="#00b0b9" />
          </View>
        ) : (
          <ScrollView horizontal={true} showsHorizontalScrollIndicator={false}>
            <TouchableOpacity
              activeOpacity={1}
              onPress={() => setSelectedPoint(null)}
            >
              <BarChart
                data={chartData}
                width={dynamicChartWidth}
                height={250}
                yAxisSuffix="tr"
                chartConfig={chartConfig}
                style={{ marginVertical: 8, borderRadius: 16 }}

                yAxisMin={0}
                yAxisMax={chartMax}
                fromZero={true}
                segments={chartMax > 0 ? chartMax : 1}

              />
            </TouchableOpacity>
          </ScrollView>
        )}

        {selectedPoint && (
          <View className="p-4 bg-gray-100 rounded-lg items-center mt-2">
            <Text className="text-base font-semibold text-blue-700">
              {t("admin.revenue", "Doanh thu")} {selectedPoint.label}: {selectedPoint.value} {t("admin.million_vnd", "triệu VNĐ")}
            </Text>
          </View>
        )}

        <View className="mt-8 mb-10">
          <Text className="text-xl font-semibold mb-4 text-center">
            {t("admin.best_selling_dishes", "Món Ăn Bán Chạy Nhất")}
          </Text>

          <View className="flex-row bg-gray-100 p-3 rounded-t-lg">
            <Text className="flex-1 font-bold text-gray-700">{t("admin.dish_name", "Tên Món")}</Text>
            <Text className="w-20 font-bold text-gray-700 text-right">
              {t("admin.sold", "Đã bán")}
            </Text>
          </View>

          {isLoadingProducts ? (
            <ActivityIndicator size="small" color="#00b0b9" className="mt-4" />
          ) : topProducts.length > 0 ? (
            topProducts.map((item, index) => (
              <View
                key={item.id}
                className={`flex-row items-center p-3 border-b border-gray-100 ${index % 2 === 0 ? "bg-white" : "bg-blue-50/50"
                  }`}
              >
                <Text
                  className="flex-1 font-semibold text-gray-900"
                  numberOfLines={1}
                >
                  {index + 1}. {item.name}
                </Text>
                <View className="items-end w-24">
                  <Text className="text-gray-700 font-bold">
                    {item.quantity}
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <Text className="text-center text-gray-500 mt-4">
              {t("admin.no_sales_data", "Chưa có dữ liệu bán hàng")}
            </Text>
          )}
        </View>
      </View>
    </ScrollView>
  );
}
