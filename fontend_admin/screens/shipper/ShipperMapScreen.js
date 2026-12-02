import React, { useRef, useState, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Platform,
  Linking,
  ActivityIndicator,
  StatusBar,
  Alert
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import * as Location from "expo-location";
import io from "socket.io-client";
import { API_BASE_URL } from "../../config/api";
import { useAuth } from "../../context/AuthContext";

export default function ShipperMapScreen({ route, navigation }) {
  const { t, i18n } = useTranslation();
  const { item } = route.params || {};
  const { rfToken, userToken } = useAuth();
  const token = rfToken || userToken;

  const webViewRef = useRef(null);
  const socketRef = useRef(null);
  const watchSubscriptionRef = useRef(null);
  const lastLocationRef = useRef(null);
  const [routeInfo, setRouteInfo] = useState({ distance: "...", duration: "..." });
  const [isMockGpsDetected, setIsMockGpsDetected] = useState(false);

  const handleMockLocationBlocked = useCallback(() => {
    setIsMockGpsDetected(true);
    Alert.alert(
      t("security.fake_gps_title", "CẢNH BÁO BẢO MẬT (FAKE GPS)"),
      t("security.fake_gps_msg", "Hệ thống phát hiện bạn đang sử dụng phần mềm giả lập vị trí (Mock Location). Chức năng gửi tọa độ giao hàng đã bị khóa!")
    );
  }, [t]);

  // Thông tin quán & khách từ item
  const storeLat = Number(item?.store_location?.latitude) || 21.028511;
  const storeLng = Number(item?.store_location?.longitude) || 105.854444;
  const storeName = (item?.store_location?.name || t("shipper.store_kitchen_default", "Bếp Quán")).replace(/[\r\n]+/g, " ").trim();
  const storeAddr = (item?.store_location?.address || t("shipper.store_address_default", "Địa chỉ quán")).replace(/[\r\n]+/g, " ").trim();

  const custLat = Number(item?.customer_location?.latitude) || (storeLat + 0.005);
  const custLng = Number(item?.customer_location?.longitude) || (storeLng + 0.005);
  const custAddr = (item?.shipping_address || t("shipper.customer_address_default", "Địa chỉ khách")).replace(/[\r\n]+/g, " ").trim();

  // Vị trí ban đầu: Dự phòng từ item.shipper_location trong cơ sở dữ liệu
  const initialShipLat = Number(item?.shipper_location?.latitude) || storeLat;
  const initialShipLng = Number(item?.shipper_location?.longitude) || storeLng;
  const [shipperCoords, setShipperCoords] = useState({
    latitude: initialShipLat,
    longitude: initialShipLng,
  });

  // Fallback: Khi thiết bị không có GPS (tắt GPS, lỗi, hoặc từ chối quyền)
  const fallbackToBackendLocation = useCallback(async () => {
    if (!item?._id || !token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/order/track/${item._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.shipperLocation?.latitude && data?.shipperLocation?.longitude) {
          const fallback = {
            latitude: Number(data.shipperLocation.latitude),
            longitude: Number(data.shipperLocation.longitude),
          };
          setShipperCoords(fallback);
          if (webViewRef.current) {
            webViewRef.current.postMessage(
              JSON.stringify({
                type: "UPDATE_SHIPPER",
                latitude: fallback.latitude,
                longitude: fallback.longitude,
                heading: 0,
              })
            );
          }
          return;
        }
      }
    } catch (err) {
      console.log("Lỗi fallback toạ độ từ backend:", err);
    }

    if (item?.shipper_location?.latitude && item?.shipper_location?.longitude) {
      const fallback = {
        latitude: Number(item.shipper_location.latitude),
        longitude: Number(item.shipper_location.longitude),
      };
      setShipperCoords(fallback);
      if (webViewRef.current) {
        webViewRef.current.postMessage(
          JSON.stringify({
            type: "UPDATE_SHIPPER",
            latitude: fallback.latitude,
            longitude: fallback.longitude,
            heading: 0,
          })
        );
      }
    }
  }, [item?._id, item?.shipper_location]);

  // Hàm cập nhật toạ độ shipper: Cập nhật bản đồ Leaflet, bắn Socket.IO và cập nhật Database
  const updateShipperPosition = useCallback(async (lat, lng, heading = 0, isReal = false) => {
    const newCoords = { latitude: lat, longitude: lng };
    setShipperCoords(newCoords);

    // 1. Cập nhật vị trí trên bản đồ WebView Leaflet
    if (webViewRef.current) {
      webViewRef.current.postMessage(
        JSON.stringify({
          type: "UPDATE_SHIPPER",
          latitude: lat,
          longitude: lng,
          heading,
        })
      );
    }

    // 2. Bắn toạ độ qua Socket.IO lên Server
    if (socketRef.current && item?._id) {
      socketRef.current.emit("shipper_location", {
        orderId: item._id,
        latitude: lat,
        longitude: lng,
        heading,
        isRealGps: isReal,
      });
    }

    // 3. Cập nhật trực tiếp vào cơ sở dữ liệu qua REST API backend
    if (item?._id && token) {
      try {
        await fetch(`${API_BASE_URL}/order/shipper/location/${item._id}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            latitude: lat,
            longitude: lng,
            heading,
          }),
        });
      } catch (err) {
        console.log("Lỗi cập nhật toạ độ shipper vào database:", err);
      }
    }
  }, [item?._id, token]);

  // Logic khi vào màn hình: Kết nối Socket, lấy GPS thật thiết bị -> bắn Socket & cập nhật DB; nếu không có GPS -> fallback backend
  useEffect(() => {
    let isMounted = true;

    // Khởi tạo Socket.IO client
    socketRef.current = io(API_BASE_URL, { transports: ["websocket", "polling"] });
    if (item?._id) {
      socketRef.current.emit("join_order", item._id);
    }

    const startLocationFlow = async () => {
      try {
        // Xin quyền vị trí thiết bị
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          console.log("Quyền vị trí bị từ chối, fallback về vị trí backend");
          if (isMounted) fallbackToBackendLocation();
          return;
        }

        // Lấy vị trí GPS thật từ phần cứng thiết bị
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });

        // Chống Fake GPS (Anti-Mock Location)
        if (loc?.mocked === true) {
          if (isMounted) handleMockLocationBlocked();
          return;
        }
        setIsMockGpsDetected(false);

        if (loc && loc.coords && typeof loc.coords.latitude === "number" && typeof loc.coords.longitude === "number") {
          const realLat = loc.coords.latitude;
          const realLng = loc.coords.longitude;
          const heading = (typeof loc.coords.heading === "number" && loc.coords.heading >= 0) ? loc.coords.heading : 0;
          lastLocationRef.current = { latitude: realLat, longitude: realLng };

          if (isMounted) {
            await updateShipperPosition(realLat, realLng, heading, true);
          }
        } else {
          // Thiết bị không trả về toạ độ hợp lệ -> fallback về database
          if (isMounted) fallbackToBackendLocation();
        }
      } catch (gpsError) {
        console.log("Không lấy được GPS thật từ thiết bị, fallback về backend:", gpsError);
        if (isMounted) fallbackToBackendLocation();
      }
    };

    startLocationFlow();

    // Tiếp tục theo dõi vị trí GPS khi shipper đang ở màn hình bản đồ
    (async () => {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status === "granted") {
          watchSubscriptionRef.current = await Location.watchPositionAsync(
            {
              accuracy: Location.Accuracy.High,
              timeInterval: 5000,
              distanceInterval: 10,
            },
            (loc) => {
              if (!isMounted || !loc?.coords) return;
              if (loc.mocked === true) {
                handleMockLocationBlocked();
                return;
              }
              setIsMockGpsDetected(false);
              const curLat = loc.coords.latitude;
              const curLng = loc.coords.longitude;
              let heading = 0;
              if (typeof loc.coords.heading === "number" && loc.coords.heading >= 0) {
                heading = loc.coords.heading;
              } else if (lastLocationRef.current) {
                const dLat = curLat - lastLocationRef.current.latitude;
                const dLng = curLng - lastLocationRef.current.longitude;
                if (Math.abs(dLat) > 0.00001 || Math.abs(dLng) > 0.00001) {
                  heading = (Math.atan2(dLng, dLat) * 180) / Math.PI;
                  if (heading < 0) heading += 360;
                }
              }
              lastLocationRef.current = { latitude: curLat, longitude: curLng };
              updateShipperPosition(curLat, curLng, heading, true);
            }
          );
        }
      } catch (e) {
        console.log("Lỗi watchPositionAsync:", e);
      }
    })();

    return () => {
      isMounted = false;
      if (watchSubscriptionRef.current) {
        watchSubscriptionRef.current.remove();
        watchSubscriptionRef.current = null;
      }
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [item?._id, updateShipperPosition, fallbackToBackendLocation]);

  // Nút bấm định vị lại vị trí hiện tại
  const handleLocateMe = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        if (loc?.mocked === true) {
          handleMockLocationBlocked();
          return;
        }
        setIsMockGpsDetected(false);
        if (loc && loc.coords) {
          const heading = (typeof loc.coords.heading === "number" && loc.coords.heading >= 0) ? loc.coords.heading : 0;
          await updateShipperPosition(loc.coords.latitude, loc.coords.longitude, heading, true);
        } else {
          fallbackToBackendLocation();
        }
      } else {
        fallbackToBackendLocation();
      }
    } catch (e) {
      console.log("GPS error in ShipperMapScreen:", e);
      fallbackToBackendLocation();
    }
  };

  const handleOpenGoogleMaps = () => {
    if (!item?.shipping_address) return;
    const url = Platform.select({
      ios: `maps:0,0?q=${encodeURIComponent(item.shipping_address)}`,
      android: `geo:0,0?q=${encodeURIComponent(item.shipping_address)}`,
    });
    Linking.openURL(url).catch(() => {
      Linking.openURL(
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.shipping_address)}`
      );
    });
  };

  const mapHtml = useMemo(() => {
    const shipLat = initialShipLat;
    const shipLng = initialShipLng;
    const mapLang = (i18n.language && i18n.language.startsWith('zh')) ? 'zh-CN' : (i18n.language && i18n.language.startsWith('en')) ? 'en' : 'vi';

    const mapConfigJson = JSON.stringify({
      storeLat, storeLng, storeName, storeAddr,
      custLat, custLng, custAddr,
      shipLat, shipLng,
      lang: mapLang,
      texts: {
        deliveryAddress: t("shipper.deliver_to_customer", "Địa chỉ giao"),
        driverLabel: t("shipper.driver_label", "Tài xế"),
        yourLocation: t("shipper.your_location", "Bạn đang ở đây (Vị trí tài xế)"),
        minute: t("common.minute", "phút"),
      }
    });

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css" />
  <script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
  <style>
    body, html { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; font-family: sans-serif; }
    #map { width: 100%; height: 100%; background: #e5e7eb; }
    .marker-pin {
      width: 40px; height: 40px;
      display: flex; align-items: center; justify-content: center;
      border-radius: 50%;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      border: 3px solid white;
    }
    .pin-store { background: #10b981; }
    .pin-cust { background: #ef4444; }
    .google-badge {
      position: absolute; bottom: 8px; left: 8px; z-index: 999;
      background: rgba(255, 255, 255, 0.92); padding: 4px 10px; border-radius: 6px;
      font-size: 13px; font-weight: bold; box-shadow: 0 2px 6px rgba(0,0,0,0.18);
    }
    .leaflet-control-attribution { display: none !important; }
    .shipper-marker-wrap {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }
    .shipper-pin-circle {
      width: 44px; height: 44px;
      border-radius: 50%;
      background: #00b0b9;
      border: 3px solid #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 12px rgba(255, 140, 82, 0.5);
      transition: transform 0.3s ease;
    }
    .shipper-pulse {
      position: absolute;
      width: 56px; height: 56px;
      border-radius: 50%;
      background: rgba(255, 140, 82, 0.35);
      animation: pulse 1.6s infinite ease-out;
      pointer-events: none;
    }
    @keyframes pulse {
      0% { transform: scale(0.8); opacity: 1; }
      100% { transform: scale(1.6); opacity: 0; }
    }
    .shipper-label {
      background: rgba(17, 24, 39, 0.85);
      color: #fff;
      font-size: 10px;
      font-weight: bold;
      padding: 2px 6px;
      border-radius: 10px;
      margin-top: 3px;
      white-space: nowrap;
      box-shadow: 0 2px 4px rgba(0,0,0,0.2);
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var CFG = ${mapConfigJson};
    function startMap() {
      if (typeof L === 'undefined') { setTimeout(startMap, 100); return; }
      var map = L.map('map', { zoomControl: false }).setView([CFG.shipLat, CFG.shipLng], 14);
      L.tileLayer('https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&hl=' + (CFG.lang || 'vi'), {
        maxZoom: 20, subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
      }).addTo(map);

      var storeIcon = L.divIcon({
        className: '', html: '<div class="marker-pin pin-store"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg></div>',
        iconSize: [40, 40], iconAnchor: [20, 20]
      });
      var storeMarker = L.marker([CFG.storeLat, CFG.storeLng], { icon: storeIcon }).addTo(map).bindPopup("<b>" + CFG.storeName + "</b>");

      var custIcon = new L.Icon({
        iconUrl: 'https://cdn.jsdelivr.net/gh/pointhi/leaflet-color-markers@master/img/marker-icon-2x-red.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41]
      });

      var custMarker = L.marker([CFG.custLat, CFG.custLng], { icon: custIcon }).addTo(map).bindPopup("<b>" + (CFG.texts && CFG.texts.deliveryAddress ? CFG.texts.deliveryAddress : 'Địa chỉ giao') + "</b><br>" + CFG.custAddr);

      var shipperIcon = L.divIcon({
        className: '',
        html: '<div class="shipper-marker-wrap"><div class="shipper-pulse"></div><div class="shipper-pin-circle" id="shipper-heading-rotate"><svg width="22" height="22" viewBox="0 0 24 24" fill="#ffffff"><path d="M19 7c0-1.1-.9-2-2-2h-3v2h3v2.65L13.52 14H10V9H6c-2.21 0-4 1.79-4 4v3h2c0 1.66 1.34 3 3 3s3-1.34 3-3h4.48L19 10.35V7zM7 17c-.55 0-1-.45-1-1h2c0 .55-.45 1-1 1zm12 0c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm0-4c-.55 0-1 .45-1 1s.45 1 1 1 1-.45 1-1-.45-1-1-1z"/><path d="M5 6h5v2H5z"/></svg></div><div class="shipper-label">' + (CFG.texts && CFG.texts.driverLabel ? CFG.texts.driverLabel : 'Tài xế') + '</div></div>',
        iconSize: [56, 68],
        iconAnchor: [28, 34]
      });
      var shipperMarker = L.marker([CFG.shipLat, CFG.shipLng], { icon: shipperIcon, zIndexOffset: 1000 }).addTo(map).bindPopup("<b>" + (CFG.texts && CFG.texts.yourLocation ? CFG.texts.yourLocation : 'Bạn đang ở đây (Vị trí tài xế)') + "</b>");

      var routeLine = L.polyline([], { color: '#00b0b9', weight: 6, opacity: 0.95 }).addTo(map);

      fetch('https://router.project-osrm.org/route/v1/driving/' + CFG.shipLng + ',' + CFG.shipLat + ';' + CFG.custLng + ',' + CFG.custLat + '?overview=full&geometries=geojson')
        .then(r => r.json())
        .then(d => {
          if (d.routes && d.routes.length > 0) {
            var pts = d.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
            routeLine.setLatLngs(pts);
            var km = (d.routes[0].distance / 1000).toFixed(1);
            var min = Math.max(1, Math.round(d.routes[0].duration / 60));
            var minUnit = (CFG.texts && CFG.texts.minute ? CFG.texts.minute : 'phút');
            if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ROUTE', distance: km + ' km', duration: min + ' ' + minUnit }));
            var group = new L.featureGroup([storeMarker, custMarker, shipperMarker]);
            map.fitBounds(group.getBounds().pad(0.2));
          }
        });

      function handleMsg(dataStr) {
        try {
          var msg = JSON.parse(dataStr);
          if (msg.type === 'UPDATE_SHIPPER') {
            var newLatLng = L.latLng(msg.latitude, msg.longitude);
            shipperMarker.setLatLng(newLatLng);
            map.panTo(newLatLng, { animate: true });

            if (typeof msg.heading === 'number') {
              var headingEl = document.getElementById('shipper-heading-rotate');
              if (headingEl) {
                headingEl.style.transform = 'rotate(' + msg.heading + 'deg)';
              }
            }

            fetch('https://router.project-osrm.org/route/v1/driving/' + msg.longitude + ',' + msg.latitude + ';' + CFG.custLng + ',' + CFG.custLat + '?overview=full&geometries=geojson')
              .then(r => r.json())
              .then(d => {
                if (d.routes && d.routes.length > 0) {
                  var pts = d.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
                  routeLine.setLatLngs(pts);
                  var km = (d.routes[0].distance / 1000).toFixed(1);
                  var min = Math.max(1, Math.round(d.routes[0].duration / 60));
                  var minUnit = (CFG.texts && CFG.texts.minute ? CFG.texts.minute : 'phút');
                  if (window.ReactNativeWebView) {
                    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ROUTE', distance: km + ' km', duration: min + ' ' + minUnit }));
                  }
                }
              }).catch(function() {});
          }
        } catch(e) {}
      }
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'MAP_READY' }));
      }
      window.document.addEventListener('message', function(e) { handleMsg(e.data); });
      window.addEventListener('message', function(e) { handleMsg(e.data); });
    }
    window.addEventListener('DOMContentLoaded', startMap);
  </script>
</body>
</html>`;
  }, [item?._id]);

  const mapSource = useMemo(() => ({ html: mapHtml }), [mapHtml]);

  const handleWebViewMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === "ROUTE") {
        setRouteInfo({ distance: data.distance, duration: data.duration });
      } else if (data.type === "MAP_READY") {
        if (webViewRef.current && shipperCoords) {
          webViewRef.current.postMessage(
            JSON.stringify({
              type: "UPDATE_SHIPPER",
              latitude: shipperCoords.latitude,
              longitude: shipperCoords.longitude,
              heading: 0,
            })
          );
        }
      }
    } catch (e) { }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" translucent={false} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#1f2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("shipper.route_map", "Bản đồ tuyến đường")}</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={{ flex: 1 }}>
        <View style={styles.mapContainer}>
          <WebView
            ref={webViewRef}
            originWhitelist={["*"]}
            source={mapSource}
            style={styles.mapWebView}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            onMessage={handleWebViewMessage}
            renderLoading={() => (
              <View style={[styles.loadingContainer, { backgroundColor: "#f3f4f6", position: "absolute", width: "100%", height: "100%" }]}>
                <ActivityIndicator size="small" color="#00b0b9" />
                <Text style={styles.loadingText}>{t("shipper.loading_map", "Đang tải bản đồ...")}</Text>
              </View>
            )}
            startInLoadingState={true}
          />

          {/* Nút bấm định vị vị trí hiện tại của tài xế */}
          <TouchableOpacity
            style={styles.locateBtn}
            onPress={handleLocateMe}
            activeOpacity={0.8}
          >
            <Ionicons name="locate" size={22} color="#00b0b9" />
          </TouchableOpacity>
        </View>

        <View style={styles.bottomCard}>
          <Text style={styles.infoTitle}>{t("shipper.expected_distance", "Khoảng cách dự kiến:")}</Text>
          <Text style={styles.infoValue}>{routeInfo.distance} • {routeInfo.duration}</Text>

          <TouchableOpacity style={styles.openMapBtn} onPress={handleOpenGoogleMaps} activeOpacity={0.8}>
            <Ionicons name="map-outline" size={20} color="#ffffff" />
            <Text style={styles.openMapBtnText}>{t("shipper.open_maps_btn", "Mở Google Maps chỉ đường")}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
    backgroundColor: "#fff",
    elevation: 2,
    zIndex: 10,
  },
  backButton: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#111827",
  },
  mapContainer: {
    flex: 1,
    position: "relative",
  },
  mapWebView: {
    flex: 1,
  },
  locateBtn: {
    position: "absolute",
    right: 16,
    bottom: 24,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 5,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    zIndex: 10,
  },
  loadingContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 8,
    fontSize: 12,
    color: "#6b7280",
  },
  bottomCard: {
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 10,
    marginTop: -20,
  },
  infoTitle: {
    fontSize: 14,
    color: "#6b7280",
  },
  infoValue: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 20,
  },
  openMapBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2563eb",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  openMapBtnText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "bold",
  }
});
