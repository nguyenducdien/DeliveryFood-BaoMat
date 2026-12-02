import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Text,
  Dimensions,
  TouchableOpacity,
} from "react-native";
import { useNavigation, useIsFocused } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { colors } from "../global/styles";
import { API_BASE_URL } from "../api/config";
import { Image } from "expo-image";
import { getOptimizedImageUrl } from "../utils/imageOptimizer";

const { width } = Dimensions.get("window");

export default function PromoSwiper() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const [activeIndex, setActiveIndex] = useState(0);
  const [banners, setBanners] = useState([]);

  const scrollViewRef = useRef(null);
  const isInteractingRef = useRef(false);
  const activeIndexRef = useRef(0);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  // Lấy danh sách sự kiện đang diễn ra từ server
  const fetchActiveEvents = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/events/active`);
      if (!response.ok) {
        setBanners([]);
        return;
      }
      const result = await response.json();
      const activeEvents = result.data || [];

      // Chỉ hiển thị khi có sự kiện đang diễn ra
      if (activeEvents.length > 0) {
        const mapped = activeEvents.map((evt) => {
          let imageSource;
          if (evt.banner_image_url) {
            const rawUrl = evt.banner_image_url.startsWith("http")
              ? evt.banner_image_url
              : `${API_BASE_URL}/${evt.banner_image_url}`;
            const optimizedUri = getOptimizedImageUrl(rawUrl, 800, 416);
            Image.prefetch(optimizedUri, "memory-disk"); // Tải trước vào cache đĩa + RAM
            imageSource = { uri: optimizedUri };
          } else {
            imageSource = require("../assets/images/16.jpg");
          }

          return {
            id: evt._id,
            image: imageSource,
            event: evt,
          };
        });
        setBanners(mapped);
      } else {
        // Không có sự kiện đang diễn ra => ẩn banner
        setBanners([]);
      }
    } catch (error) {
      console.log("PromoSwiper fetch events error:", error.message);
      setBanners([]);
    }
  }, []);

  // Tải lại sự kiện khi mount hoặc khi màn hình Home được focus
  useEffect(() => {
    if (isFocused) {
      fetchActiveEvents();
    }
  }, [isFocused, fetchActiveEvents]);

  // Tự động chuyển banner sau mỗi 3.5 giây nếu có nhiều hơn 1 sự kiện
  useEffect(() => {
    if (banners.length <= 1) return;

    const timer = setInterval(() => {
      if (isInteractingRef.current) return;

      const nextIndex = (activeIndexRef.current + 1) % banners.length;
      if (scrollViewRef.current) {
        scrollViewRef.current.scrollTo({
          x: nextIndex * width,
          animated: true,
        });
      }
      setActiveIndex(nextIndex);
    }, 3500);

    return () => clearInterval(timer);
  }, [banners.length]);

  const handleScroll = (event) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / width);
    if (index >= 0 && index < banners.length && index !== activeIndex) {
      setActiveIndex(index);
    }
  };

  const handleBannerPress = (banner) => {
    if (banner.event) {
      navigation.navigate("EventDetail", {
        event: banner.event,
        eventId: banner.event._id,
      });
    }
  };

  // Nếu KHÔNG có sự kiện nào đang diễn ra => Không hiển thị banner
  if (banners.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollViewRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        onScrollBeginDrag={() => {
          isInteractingRef.current = true;
        }}
        onScrollEndDrag={() => {
          setTimeout(() => {
            isInteractingRef.current = false;
          }, 1500);
        }}
        onMomentumScrollEnd={(e) => {
          const offsetX = e.nativeEvent.contentOffset.x;
          const index = Math.round(offsetX / width);
          setActiveIndex(index);
          isInteractingRef.current = false;
        }}
      >
        {banners.map((banner) => (
          <TouchableOpacity
            key={banner.id}
            activeOpacity={0.9}
            style={styles.bannerWrapper}
            onPress={() => handleBannerPress(banner)}
          >
            <Image
              source={banner.image}
              style={styles.banner}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={150}
            />
            {/* Tag HOT vắt chéo góc phải trên */}
            <View style={styles.ribbonWrapper} pointerEvents="none">
              <View style={styles.ribbon}>
                <Text style={styles.ribbonText}>{t('home.event', 'SỰ KIỆN')}</Text>
              </View>
            </View>

            {/* Thanh tiêu đề sự kiện mờ dưới banner */}
            {banner.event?.title ? (
              <View style={styles.titleOverlay}>
                <Text style={styles.eventTitleText} numberOfLines={1}>
                  {banner.event.title}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Dots indicator khi có từ 2 sự kiện trở lên */}
      {banners.length > 1 && (
        <View style={styles.dotsContainer}>
          {banners.map((_, index) => (
            <View
              key={index}
              style={[styles.dot, activeIndex === index && styles.dotActive]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 8,
  },
  bannerWrapper: {
    width,
    height: width * 0.52,
    position: "relative",
    overflow: "hidden",
  },
  banner: {
    width: "100%",
    height: "100%",
  },
  ribbonWrapper: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 75,
    height: 75,
    overflow: "hidden",
    zIndex: 10,
  },
  ribbon: {
    position: "absolute",
    top: 14,
    right: -24,
    width: 96,
    backgroundColor: "#EF4444",
    transform: [{ rotate: "45deg" }],
    paddingVertical: 3,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 4,
  },
  ribbonText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.8,
    textAlign: "center",
  },
  titleOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  eventTitleText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  dotsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.grey4,
    marginHorizontal: 4,
  },
  dotActive: {
    width: 16,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.buttons,
  },
});
