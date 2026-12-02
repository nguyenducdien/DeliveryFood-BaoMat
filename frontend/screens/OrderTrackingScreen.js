import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  ScrollView,
  StatusBar,
  Dimensions,
  Platform,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { Ionicons } from "@expo/vector-icons";
import { API_BASE_URL } from "../api/config";
import { useAuth } from "../context/AuthContext";
import { useTranslation } from "react-i18next";
import io from "socket.io-client";
import { reverseGeocodeCoords, formatFriendlyAddress } from "../utils/locationUtils";
import { usePreventScreenCapture } from "../utils/screenSecurity";

const { width, height } = Dimensions.get("window");

export default function OrderTrackingScreen({ route, navigation }) {
  usePreventScreenCapture("order_tracking_screen");
  const { t, i18n } = useTranslation();
  const { orderId } = route.params || {};
  const { rfToken, userToken } = useAuth();
  const token = rfToken || userToken;

  const [loading, setLoading] = useState(true);
  const [orderData, setOrderData] = useState(null);
  const [shipperLocation, setShipperLocation] = useState(null);
  const [status, setStatus] = useState("pending");
  const [mapType, setMapType] = useState("streets"); // 'streets' | 'hybrid' | 'traffic'
  const [routeInfo, setRouteInfo] = useState({ distance: "...", duration: t("tracking.est_duration", "10-15 phút") });
  const [roadPoints, setRoadPoints] = useState([]);
  const [displayAddress, setDisplayAddress] = useState("");

  const webViewRef = useRef(null);
  const socketRef = useRef(null);

  // Tính góc xoay (heading/bearing) giữa 2 điểm toạ độ
  const calculateHeading = (lat1, lon1, lat2, lon2) => {
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const lat1Rad = (lat1 * Math.PI) / 180;
    const lat2Rad = (lat2 * Math.PI) / 180;
    const y = Math.sin(dLon) * Math.cos(lat2Rad);
    const x =
      Math.cos(lat1Rad) * Math.sin(lat2Rad) -
      Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon);
    const brng = (Math.atan2(y, x) * 180) / Math.PI;
    return (brng + 360) % 360;
  };

  // Tải dữ liệu đơn hàng
  const fetchOrderTracking = useCallback(async () => {
    if (!orderId) {
      setLoading(false);
      return;
    }
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/order/track/${orderId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setOrderData(data);
        setStatus(data.status);
        const rawAddr = data.shippingAddress || data.shipping_address || "";
        if (
          (rawAddr.startsWith("Toạ độ:") || rawAddr.startsWith("Tọa độ:") || !rawAddr) &&
          data.customerLocation?.latitude &&
          data.customerLocation?.longitude
        ) {
          reverseGeocodeCoords(data.customerLocation.latitude, data.customerLocation.longitude).then((resolved) => {
            if (resolved && !resolved.startsWith("Toạ độ")) {
              setDisplayAddress(resolved);
            } else {
              setDisplayAddress(t("location.pinned_on_map", "Vị trí đã ghim trên bản đồ"));
            }
          });
        } else {
          setDisplayAddress(formatFriendlyAddress(rawAddr));
        }
        if (data.shipperLocation && typeof data.shipperLocation.latitude === "number" && typeof data.shipperLocation.longitude === "number") {
          const sLoc = {
            latitude: Number(data.shipperLocation.latitude),
            longitude: Number(data.shipperLocation.longitude),
            heading: Number(data.shipperLocation.heading) || 0,
          };
          setShipperLocation(sLoc);
          if (webViewRef.current) {
            webViewRef.current.postMessage(
              JSON.stringify({
                type: "UPDATE_SHIPPER",
                latitude: sLoc.latitude,
                longitude: sLoc.longitude,
                heading: sLoc.heading,
              })
            );
          }
        } else if (data.storeLocation) {
          setShipperLocation({
            latitude: Number(data.storeLocation.latitude),
            longitude: Number(data.storeLocation.longitude),
            heading: 0,
          });
        }
      } else {
        console.warn("Lỗi API order tracking:", data?.message);
        if (res.status === 403) {
          Alert.alert(
            t("common.access_denied", "Truy cập bị từ chối"),
            data?.message || t("order.no_permission", "Bạn không có quyền truy cập đơn hàng này!")
          );
          navigation.goBack();
        }
      }
    } catch (e) {
      console.error("Lỗi fetch tracking:", e);
    } finally {
      setLoading(false);
    }
  }, [orderId, token]);

  useEffect(() => {
    fetchOrderTracking();

    // Kết nối Socket.IO thời gian thực
    try {
      const socket = io(API_BASE_URL, { transports: ["websocket", "polling"] });
      socketRef.current = socket;

      socket.on("connect", () => {
        console.log("Socket connected to tracking room:", orderId);
        socket.emit("join_order", orderId);
      });

      // Nhận toạ độ tài xế thời gian thực
      socket.on("location_updated", (data) => {
        console.log("Realtime location updated:", data);
        setShipperLocation({
          latitude: data.latitude,
          longitude: data.longitude,
          heading: data.heading || 0,
        });

        // Gửi toạ độ mới xuống bản đồ WebView
        if (webViewRef.current) {
          webViewRef.current.postMessage(
            JSON.stringify({
              type: "UPDATE_SHIPPER",
              latitude: data.latitude,
              longitude: data.longitude,
              heading: data.heading || 0,
            })
          );
        }
      });

      // Nhận thay đổi trạng thái đơn
      socket.on("status_changed", (data) => {
        console.log("Realtime status changed:", data);
        if (data.status) {
          setStatus(data.status);
          fetchOrderTracking();
        }
      });
    } catch (err) {
      console.error("Lỗi socket:", err);
    }

    // Polling dự phòng mỗi 6 giây
    const pollInterval = setInterval(() => {
      fetchOrderTracking();
    }, 6000);

    return () => {
      clearInterval(pollInterval);
      if (socketRef.current) {
        socketRef.current.emit("leave_order", orderId);
        socketRef.current.disconnect();
      }
    };
  }, [orderId, fetchOrderTracking]);

  // Gọi điện cho Shipper
  const handleCallShipper = () => {
    const phone = orderData?.shipper?.phone;
    if (phone) {
      Linking.openURL(`tel:${phone}`);
    } else {
      Alert.alert(t("common.notice", "Thông báo"), t("tracking.driver_no_phone", "Tài xế chưa cập nhật số điện thoại"));
    }
  };

  // Nhắn tin cho Shipper
  const handleSmsShipper = () => {
    const phone = orderData?.shipper?.phone;
    if (phone) {
      Linking.openURL(`sms:${phone}`);
    } else {
      Alert.alert(t("common.notice", "Thông báo"), t("tracking.driver_no_phone", "Tài xế chưa cập nhật số điện thoại"));
    }
  };

  // Căn giữa vị trí xe máy
  const handleCenterShipper = () => {
    if (webViewRef.current && shipperLocation) {
      webViewRef.current.postMessage(
        JSON.stringify({
          type: "CENTER_SHIPPER",
          latitude: shipperLocation.latitude,
          longitude: shipperLocation.longitude,
        })
      );
    }
  };

  // Phóng to toàn tuyến
  const handleFitBounds = () => {
    if (webViewRef.current) {
      webViewRef.current.postMessage(JSON.stringify({ type: "FIT_BOUNDS" }));
    }
  };

  // Xử lý thông tin gửi từ bản đồ WebView (quãng đường, thời gian, mảng toạ độ đường phố)
  const handleWebViewMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === "ROUTE_INFO" || data.type === "ROUTE_POINTS") {
        if (data.distance && data.duration) {
          setRouteInfo({ distance: data.distance, duration: data.duration });
        }
        if (data.points && Array.isArray(data.points) && data.points.length > 0) {
          setRoadPoints(data.points);
        }
      } else if (data.type === "MAP_READY") {
        if (webViewRef.current && shipperLocation && typeof shipperLocation.latitude === "number") {
          webViewRef.current.postMessage(
            JSON.stringify({
              type: "UPDATE_SHIPPER",
              latitude: Number(shipperLocation.latitude),
              longitude: Number(shipperLocation.longitude),
              heading: Number(shipperLocation.heading) || 0,
            })
          );
        }
      } else if (data.type === "JS_ERROR") {
        console.warn("Bản đồ WebView lỗi:", data.error);
      }
    } catch (e) { }
  };

  // Chuyển đổi giữa 3 lớp bản đồ Google: Đường phố ⇄ Vệ tinh ⇄ Giao thông
  const handleToggleMapType = () => {
    const nextType =
      mapType === "streets" ? "hybrid" : mapType === "hybrid" ? "traffic" : "streets";
    setMapType(nextType);
    if (webViewRef.current) {
      webViewRef.current.postMessage(
        JSON.stringify({ type: "SET_MAP_TYPE", layer: nextType })
      );
    }
  };

  const handleZoomIn = () => {
    if (webViewRef.current) {
      webViewRef.current.postMessage(JSON.stringify({ type: "ZOOM_IN" }));
    }
  };

  const handleZoomOut = () => {
    if (webViewRef.current) {
      webViewRef.current.postMessage(JSON.stringify({ type: "ZOOM_OUT" }));
    }
  };

  // Mã nguồn HTML Google Maps chính thức với định tuyến đường phố thực tế (ShopeeFood Style)
  const mapHtml = useMemo(() => {
    if (!orderData) return "";

    const storeLat = Number(orderData?.storeLocation?.latitude ?? orderData?.store_location?.latitude) || 21.028511;
    const storeLng = Number(orderData?.storeLocation?.longitude ?? orderData?.store_location?.longitude) || 105.854444;
    const storeName = (orderData?.storeLocation?.name || orderData?.store_location?.name || t("tracking.store_default_name", "Cửa hàng DeliveryFood")).replace(/[\r\n]+/g, " ").trim();
    const storeAddr = (orderData?.storeLocation?.address || orderData?.store_location?.address || t("tracking.store_default_address", "Địa chỉ quán")).replace(/[\r\n]+/g, " ").trim();

    const custLat = Number(orderData?.customerLocation?.latitude ?? orderData?.customer_location?.latitude) || (storeLat + 0.005);
    const custLng = Number(orderData?.customerLocation?.longitude ?? orderData?.customer_location?.longitude) || (storeLng + 0.005);
    const custAddr = (orderData?.shippingAddress || orderData?.shipping_address || t("tracking.delivery_address_fallback", "Địa chỉ nhận hàng")).replace(/[\r\n]+/g, " ").trim();

    const isPendingOrConfirmed = status === "pending" || status === "confirmed";

    // Toạ độ Shipper: Sử dụng trực tiếp toạ độ thực tế từ cơ sở dữ liệu
    const shipLat = (shipperLocation && typeof shipperLocation.latitude === "number")
      ? Number(shipperLocation.latitude)
      : (Number(orderData?.shipperLocation?.latitude ?? orderData?.shipper_location?.latitude) || storeLat);
    const shipLng = (shipperLocation && typeof shipperLocation.longitude === "number")
      ? Number(shipperLocation.longitude)
      : (Number(orderData?.shipperLocation?.longitude ?? orderData?.shipper_location?.longitude) || storeLng);

    const mapLang = (i18n.language && i18n.language.startsWith('zh')) ? 'zh-CN' : (i18n.language && i18n.language.startsWith('en')) ? 'en' : 'vi';

    const mapConfigJson = JSON.stringify({
      storeLat,
      storeLng,
      storeName,
      storeAddr,
      custLat,
      custLng,
      custAddr,
      shipLat,
      shipLng,
      isPendingOrConfirmed,
      lang: mapLang,
      texts: {
        storePickup: t("tracking.restaurant_pickup", "Quán ăn (Điểm lấy món)"),
        deliveryAddress: t("tracking.delivery_address_header", "Địa chỉ nhận hàng"),
        customerHome: t("tracking.customer_home_badge", "Nhà bạn (Điểm giao)"),
        driverLabel: t("shipper.driver_label", "Tài xế"),
        driverShipping: t("tracking.delivery_driver", "Tài xế giao hàng"),
        driverWaiting: t("tracking.driver_waiting_kitchen", "Đang đợi lấy món tại bếp Quán"),
        driverMoving: t("tracking.driver_on_way", "Đang di chuyển trên đường"),
        minute: t("common.minute", "phút"),
      }
    });

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css" />
  <script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
  <style>
    body, html { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; }
    #map { width: 100%; height: 100%; min-height: 100%; background: #e5e7eb; }
    .marker-pin {
      width: 40px; height: 40px;
      display: flex; align-items: center; justify-content: center;
      border-radius: 50%;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      border: 3px solid white;
    }
    .pin-store { background: #10b981; }
    .pin-cust { background: #ef4444; }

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
    .google-badge {
      position: absolute;
      bottom: 8px;
      left: 8px;
      z-index: 999;
      background: rgba(255, 255, 255, 0.92);
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: bold;
      box-shadow: 0 2px 6px rgba(0,0,0,0.18);
      pointer-events: none;
      display: flex;
      align-items: center;
      gap: 3px;
    }
    .leaflet-control-attribution, .leaflet-attribution-flag {
      display: none !important;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <div class="google-badge">
    <span style="color:#4285F4">G</span><span style="color:#EA4335">o</span><span style="color:#FBBC05">o</span><span style="color:#4285F4">g</span><span style="color:#34A853">l</span><span style="color:#EA4335">e</span>
    <span style="color:#5f6368; font-weight: normal; margin-left: 2px;">Maps</span>
  </div>
  <script>
    window.onerror = function(msg, url, line) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'JS_ERROR', error: msg + ' at line ' + line }));
      }
    };

    var CFG = ${mapConfigJson};

    function startMap() {
      if (typeof L === 'undefined') {
        setTimeout(startMap, 100);
        return;
      }

      var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([CFG.shipLat, CFG.shipLng], 14);

      // Sửa lỗi kích thước bản đồ trên WebView
      function fixSize() {
        if (map) { map.invalidateSize(); }
      }
      setTimeout(fixSize, 150);
      setTimeout(fixSize, 500);
      setTimeout(fixSize, 1200);
      window.addEventListener('resize', fixSize);

      // 1. Google Maps Đường phố
      var googleStreets = L.tileLayer('https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&hl=' + (CFG.lang || 'vi'), {
        maxZoom: 20,
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
      });

      // 2. Google Maps Vệ tinh
      var googleHybrid = L.tileLayer('https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}&hl=' + (CFG.lang || 'vi'), {
        maxZoom: 20,
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
      });

      // 3. Google Maps Giao thông
      var googleTraffic = L.tileLayer('https://{s}.google.com/vt/lyrs=m,traffic&x={x}&y={y}&z={z}&hl=' + (CFG.lang || 'vi'), {
        maxZoom: 20,
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
      });

      // 4. Lớp OpenStreetMap dự phòng nếu Google chặn
      var osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19
      });

      var tileErrors = 0;
      googleStreets.on('tileerror', function() {
        tileErrors++;
        if (tileErrors > 4 && map.hasLayer(googleStreets)) {
          map.removeLayer(googleStreets);
          osmLayer.addTo(map);
        }
      });

      googleStreets.addTo(map);

      // Marker Quán ăn (Địa chỉ quán đăng ký)
      var storeIcon = L.divIcon({
        className: '',
        html: '<div class="marker-pin pin-store"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg></div>',
        iconSize: [40, 40],
        iconAnchor: [20, 20]
      });
      var storeMarker = L.marker([CFG.storeLat, CFG.storeLng], { icon: storeIcon }).addTo(map)
        .bindPopup("<b>" + CFG.storeName + "</b><br>" + CFG.storeAddr + "<br><span style='color:#10b981;font-weight:bold;'>" + (CFG.texts && CFG.texts.storePickup ? CFG.texts.storePickup : 'Quán ăn (Điểm lấy món)') + "</span>");

      // Marker Khách hàng (Địa chỉ giao hàng)
      var custIcon = new L.Icon({
        iconUrl: 'https://cdn.jsdelivr.net/gh/pointhi/leaflet-color-markers@master/img/marker-icon-2x-red.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41]
      });

      var custMarker = L.marker([CFG.custLat, CFG.custLng], { icon: custIcon }).addTo(map)
        .bindPopup("<b>" + (CFG.texts && CFG.texts.deliveryAddress ? CFG.texts.deliveryAddress : 'Địa chỉ nhận hàng') + "</b><br>" + CFG.custAddr + "<br><span style='color:#ef4444;font-weight:bold;'>" + (CFG.texts && CFG.texts.customerHome ? CFG.texts.customerHome : 'Nhà bạn (Điểm giao)') + "</span>");

      // Marker Tài xế Shipper
      var shipperIcon = L.divIcon({
        className: '',
        html: '<div class="shipper-marker-wrap"><div class="shipper-pulse"></div><div class="shipper-pin-circle" id="shipper-heading-rotate"><svg width="22" height="22" viewBox="0 0 24 24" fill="#ffffff"><path d="M19 7c0-1.1-.9-2-2-2h-3v2h3v2.65L13.52 14H10V9H6c-2.21 0-4 1.79-4 4v3h2c0 1.66 1.34 3 3 3s3-1.34 3-3h4.48L19 10.35V7zM7 17c-.55 0-1-.45-1-1h2c0 .55-.45 1-1 1zm12 0c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm0-4c-.55 0-1 .45-1 1s.45 1 1 1 1-.45 1-1-.45-1-1-1z"/><path d="M5 6h5v2H5z"/></svg></div><div class="shipper-label">' + (CFG.texts && CFG.texts.driverLabel ? CFG.texts.driverLabel : 'Tài xế') + '</div></div>',
        iconSize: [56, 68],
        iconAnchor: [28, 34]
      });
      var shipperMarker = L.marker([CFG.shipLat, CFG.shipLng], { icon: shipperIcon, zIndexOffset: 1000 }).addTo(map)
        .bindPopup("<b>" + (CFG.texts && CFG.texts.driverShipping ? CFG.texts.driverShipping : 'Tài xế giao hàng') + "</b><br><span style='color:#0284c7;font-size:11px;'>" + (CFG.isPendingOrConfirmed ? (CFG.texts && CFG.texts.driverWaiting ? CFG.texts.driverWaiting : 'Đang đợi lấy món tại bếp Quán') : (CFG.texts && CFG.texts.driverMoving ? CFG.texts.driverMoving : 'Đang di chuyển trên đường')) + "</span>");

      // Tuyến đường thực tế ShopeeFood
      var routeGlow = L.polyline([], {
        color: '#00b0b9',
        weight: 10,
        opacity: 0.35,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(map);

      var routeLine = L.polyline([], {
        color: '#00b0b9',
        weight: 6,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(map);

      var fullRoutePoints = [];

      function fetchRoadRoute() {
        var url = 'https://router.project-osrm.org/route/v1/driving/' +
          CFG.shipLng + ',' + CFG.shipLat + ';' +
          CFG.custLng + ',' + CFG.custLat +
          '?overview=full&geometries=geojson';

        fetch(url)
          .then(function(r) { return r.json(); })
          .then(function(d) {
            if (d.routes && d.routes.length > 0) {
              var route = d.routes[0];
              fullRoutePoints = route.geometry.coordinates.map(function(c) {
                return [c[1], c[0]];
              });
              routeLine.setLatLngs(fullRoutePoints);
              routeGlow.setLatLngs(fullRoutePoints);

              var km = (route.distance / 1000).toFixed(1);
              var min = Math.max(1, Math.round(route.duration / 60));
              var minUnit = (CFG.texts && CFG.texts.minute ? CFG.texts.minute : 'phút');

              sendToRN({
                type: 'ROUTE_POINTS',
                points: fullRoutePoints,
                distance: km + ' km',
                duration: min + ' ' + minUnit
              });

              map.fitBounds(routeLine.getBounds().pad(0.22));
            } else {
              fallbackRoadGrid();
            }
          })
          .catch(function(e) {
            fallbackRoadGrid();
          });
      }

      function fallbackRoadGrid() {
        var sLat = CFG.shipLat, sLng = CFG.shipLng;
        var cLat = CFG.custLat, cLng = CFG.custLng;
        var mLat = sLat + (cLat - sLat) * 0.6;
        var gridPts = [
          [sLat, sLng],
          [mLat, sLng],
          [mLat, cLng],
          [cLat, cLng]
        ];
        fullRoutePoints = gridPts;
        routeLine.setLatLngs(gridPts);
        routeGlow.setLatLngs(gridPts);
        var minUnit = (CFG.texts && CFG.texts.minute ? CFG.texts.minute : 'phút');
        sendToRN({
          type: 'ROUTE_POINTS',
          points: gridPts,
          distance: '3.6 km',
          duration: '12 ' + minUnit
        });
        try {
          map.fitBounds(routeLine.getBounds().pad(0.22));
        } catch(e) {}
      }

      function sendToRN(data) {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify(data));
        }
      }

      fetchRoadRoute();

      function handleMsg(dataStr) {
        try {
          var msg = JSON.parse(dataStr);
          if (msg.type === 'UPDATE_SHIPPER') {
            var newLatLng = L.latLng(msg.latitude, msg.longitude);
            shipperMarker.setLatLng(newLatLng);

            var pinEl = document.getElementById('shipper-heading-rotate');
            if (pinEl && msg.heading !== undefined) {
              pinEl.style.transform = 'rotate(' + msg.heading + 'deg)';
            }

            fetch('https://router.project-osrm.org/route/v1/driving/' + msg.longitude + ',' + msg.latitude + ';' + CFG.custLng + ',' + CFG.custLat + '?overview=full&geometries=geojson')
              .then(r => r.json())
              .then(d => {
                if (d.routes && d.routes.length > 0) {
                  var pts = d.routes[0].geometry.coordinates.map(function(c) { return [c[1], c[0]]; });
                  fullRoutePoints = pts;
                  routeLine.setLatLngs(pts);
                  routeGlow.setLatLngs(pts);
                  var km = (d.routes[0].distance / 1000).toFixed(1);
                  var min = Math.max(1, Math.round(d.routes[0].duration / 60));
                  var minUnit = (CFG.texts && CFG.texts.minute ? CFG.texts.minute : 'phút');
                  sendToRN({ type: 'ROUTE_INFO', distance: km + ' km', duration: min + ' ' + minUnit, points: pts });
                }
              }).catch(function() {});
          } else if (msg.type === 'CENTER_SHIPPER') {
            map.panTo([msg.latitude, msg.longitude], { animate: true });
          } else if (msg.type === 'FIT_BOUNDS') {
            if (routeLine.getLatLngs().length > 0) {
              map.fitBounds(routeLine.getBounds().pad(0.22), { animate: true });
            } else {
              var group = new L.featureGroup([storeMarker, custMarker, shipperMarker]);
              map.fitBounds(group.getBounds().pad(0.25), { animate: true });
            }
          } else if (msg.type === 'SET_MAP_TYPE') {
            map.removeLayer(googleStreets);
            map.removeLayer(googleHybrid);
            map.removeLayer(googleTraffic);
            map.removeLayer(osmLayer);

            if (msg.layer === 'hybrid') {
              googleHybrid.addTo(map);
              routeLine.setStyle({ color: '#00e5ff' });
              routeGlow.setStyle({ color: '#00b0ff' });
            } else if (msg.layer === 'traffic') {
              googleTraffic.addTo(map);
              routeLine.setStyle({ color: '#4285F4' });
              routeGlow.setStyle({ color: '#1a73e8' });
            } else {
              googleStreets.addTo(map);
              routeLine.setStyle({ color: '#00b0b9' });
              routeGlow.setStyle({ color: '#00b0b9' });
            }
          } else if (msg.type === 'ZOOM_IN') {
            map.zoomIn();
          } else if (msg.type === 'ZOOM_OUT') {
            map.zoomOut();
          }
        } catch(err) {}
      }

      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'MAP_READY' }));
      }
      window.document.addEventListener('message', function(e) { handleMsg(e.data); });
      window.addEventListener('message', function(e) { handleMsg(e.data); });
    }

    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      startMap();
    } else {
      window.addEventListener('DOMContentLoaded', startMap);
    }
  </script>
</body>
</html>
    `;
  }, [
    orderData?.orderId,
    orderData?._id,
    orderData?.storeLocation?.latitude,
    orderData?.storeLocation?.longitude,
    orderData?.customerLocation?.latitude,
    orderData?.customerLocation?.longitude,
    orderData?.shippingAddress,
  ]);

  const mapSource = useMemo(() => ({ html: mapHtml }), [mapHtml]);

  // Tính trạng thái Stepper
  const getStepStatus = () => {
    if (status === "pending") return 1;
    if (status === "confirmed" || status === "assigned") return 2;
    if (status === "delivering") return 3;
    if (status === "deliveried") return 4;
    return 1;
  };

  const currentStep = getStepStatus();

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" translucent={false} />

      {/* Header bar */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#1f2937" />
        </TouchableOpacity>
        <View style={{ alignItems: "center" }}>
          <Text style={styles.headerTitle}>{t("tracking.title", "Theo dõi đơn hàng")}</Text>
          <Text style={styles.headerSub}>#{orderId ? orderId.slice(-6).toUpperCase() : ""}</Text>
        </View>
        <TouchableOpacity onPress={fetchOrderTracking} style={styles.refreshButton}>
          <Ionicons name="refresh" size={20} color="#00b0b9" />
        </TouchableOpacity>
      </View>

      {loading || !orderData ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#00b0b9" />
          <Text style={styles.loadingText}>{t("tracking.connecting_satellite", "Đang kết nối vệ tinh bản đồ...")}</Text>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          {/* VÙNG BẢN ĐỒ TRỰC TIẾP */}
          <View style={styles.mapContainer}>
            <WebView
              ref={webViewRef}
              originWhitelist={["*"]}
              source={mapSource}
              style={styles.mapWebView}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              allowFileAccess={true}
              mixedContentMode="always"
              startInLoadingState={true}
              renderLoading={() => (
                <View style={[styles.loadingContainer, { backgroundColor: "#f3f4f6" }]}>
                  <ActivityIndicator size="small" color="#00b0b9" />
                  <Text style={[styles.loadingText, { fontSize: 12, marginTop: 6 }]}>
                    {t("tracking.loading_map", "Đang tải bản đồ...")}
                  </Text>
                </View>
              )}
              onMessage={handleWebViewMessage}
            />

            {/* Pill hiển thị chế độ bản đồ Google Maps */}
            <TouchableOpacity style={styles.mapTypeBadge} onPress={handleToggleMapType}>
              <Ionicons
                name={
                  mapType === "hybrid"
                    ? "earth"
                    : mapType === "traffic"
                      ? "car"
                      : "map-outline"
                }
                size={14}
                color="#2563eb"
                style={{ marginRight: 4 }}
              />
              <Text style={styles.mapTypeBadgeText}>
                {mapType === "streets"
                  ? t("tracking.map_streets", "Google Đường phố")
                  : mapType === "hybrid"
                    ? t("tracking.map_satellite", "Google Vệ tinh")
                    : t("tracking.map_traffic", "Google Giao thông")}
              </Text>
            </TouchableOpacity>

            {/* Các nút điều khiển bản đồ */}
            <View style={styles.mapControls}>
              {/* Nút đổi lớp bản đồ */}
              <TouchableOpacity
                style={[
                  styles.mapControlButton,
                  mapType !== "streets" && { backgroundColor: "#1e293b" },
                ]}
                onPress={handleToggleMapType}
              >
                <Ionicons
                  name={mapType === "hybrid" ? "earth" : mapType === "traffic" ? "car" : "layers"}
                  size={20}
                  color={mapType === "streets" ? "#1f2937" : "#fff"}
                />
              </TouchableOpacity>

              {/* Căn shipper */}
              <TouchableOpacity style={styles.mapControlButton} onPress={handleCenterShipper}>
                <Ionicons name="locate" size={20} color="#1f2937" />
              </TouchableOpacity>

              {/* Toàn tuyến */}
              <TouchableOpacity style={styles.mapControlButton} onPress={handleFitBounds}>
                <Ionicons name="expand" size={20} color="#1f2937" />
              </TouchableOpacity>

              {/* Phóng to */}
              <TouchableOpacity style={styles.mapControlButton} onPress={handleZoomIn}>
                <Ionicons name="add" size={22} color="#1f2937" />
              </TouchableOpacity>

              {/* Thu nhỏ */}
              <TouchableOpacity style={styles.mapControlButton} onPress={handleZoomOut}>
                <Ionicons name="remove" size={22} color="#1f2937" />
              </TouchableOpacity>
            </View>

            {/* Badge ETA thời gian dự kiến (ShopeeFood style) */}
            <View style={styles.etaBadge}>
              <View style={styles.etaDot} />
              <Text style={styles.etaText}>
                {status === "deliveried"
                  ? t("tracking.eta_delivered", "Đã giao thành công")
                  : status === "delivering"
                    ? t("tracking.eta_delivering", { duration: routeInfo.duration, distance: routeInfo.distance, defaultValue: `Tài xế đang đến • ${routeInfo.duration} (${routeInfo.distance})` })
                    : status === "assigned"
                      ? t("tracking.eta_assigned", "Đã điều tài xế • Chờ tài xế nhận món")
                      : status === "confirmed"
                        ? t("tracking.eta_confirmed", "Quán đang chuẩn bị món")
                        : t("tracking.eta_pending", "Chờ quán xác nhận đơn")}
              </Text>
            </View>
          </View>

          {/* VÙNG THÔNG TIN CHI TIẾT (BOTTOM CARD SHOPEEFOOD) */}
          <View style={styles.bottomCard}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
              {/* Stepper Timeline 4 bước */}
              <View style={styles.stepperContainer}>
                {[
                  { step: 1, title: t("tracking.step_order", "Đặt món"), icon: "receipt-outline" },
                  { step: 2, title: t("tracking.step_prepare", "Chuẩn bị"), icon: "restaurant-outline" },
                  { step: 3, title: t("tracking.step_delivering", "Đang giao"), icon: "bicycle-outline" },
                  { step: 4, title: t("tracking.step_delivered", "Đã giao"), icon: "checkmark-circle-outline" },
                ].map((item, idx) => {
                  const isDone = currentStep >= item.step;
                  const isCurrent = currentStep === item.step;

                  return (
                    <React.Fragment key={idx}>
                      <View style={styles.stepItem}>
                        <View
                          style={[
                            styles.stepCircle,
                            isDone && styles.stepCircleDone,
                            isCurrent && styles.stepCircleCurrent,
                          ]}
                        >
                          <Ionicons
                            name={item.icon}
                            size={16}
                            color={isDone ? "#fff" : "#9ca3af"}
                          />
                        </View>
                        <Text
                          style={[
                            styles.stepTitle,
                            isDone && styles.stepTitleDone,
                            isCurrent && styles.stepTitleCurrent,
                          ]}
                        >
                          {item.title}
                        </Text>
                      </View>
                      {idx < 3 && (
                        <View
                          style={[
                            styles.stepLine,
                            currentStep > item.step && styles.stepLineDone,
                          ]}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </View>

              {/* CARD TÀI XẾ GIAO HÀNG */}
              <View style={styles.shipperCard}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <View style={styles.shipperAvatar}>
                    <Ionicons name="bicycle" size={24} color="#0284c7" />
                  </View>

                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <View style={{ flexDirection: "row", alignItems: "center" }}>
                      <Text style={styles.shipperName}>
                        {orderData?.shipper?.name || (orderData?.status === "delivering" ? t("tracking.driver", "Tài xế giao hàng") : (orderData?.status === "assigned" ? t("tracking.driver_assigned_waiting", "Tài xế đang nhận đơn") : t("tracking.driver_will_assign", "Đang phân công tài xế...")))}
                      </Text>
                    </View>
                    <Text style={styles.shipperVehicle}>
                      {orderData?.shipper?.phone
                        ? `${t("profile.phone", "SĐT")}: ${orderData.shipper.phone}`
                        : (orderData?.status === "delivering" ? t("tracking.driver_delivering_moto", "Giao hàng bằng xe máy") : (orderData?.status === "assigned" ? t("tracking.driver_assigned_waiting", "Đã điều tài xế, đang chờ nhận món") : t("tracking.driver_will_assign", "Quán sẽ điều tài xế đi giao sớm")))}
                    </Text>
                  </View>

                  {/* Nút Gọi & Nhắn tin */}
                  <View style={styles.shipperActions}>
                    <TouchableOpacity
                      style={[
                        styles.actionIconBtn,
                        { backgroundColor: orderData?.shipper?.phone ? "#ecfdf5" : "#f3f4f6" },
                      ]}
                      onPress={handleCallShipper}
                      disabled={!orderData?.shipper?.phone}
                    >
                      <Ionicons
                        name="call"
                        size={18}
                        color={orderData?.shipper?.phone ? "#059669" : "#9ca3af"}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.actionIconBtn,
                        { backgroundColor: orderData?.shipper?.phone ? "#eff6ff" : "#f3f4f6" },
                      ]}
                      onPress={handleSmsShipper}
                      disabled={!orderData?.shipper?.phone}
                    >
                      <Ionicons
                        name="chatbubble-ellipses"
                        size={18}
                        color={orderData?.shipper?.phone ? "#2563eb" : "#9ca3af"}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {/* THÔNG TIN LỘ TRÌNH GIAO HÀNG (SHOPEEFOOD STYLE) */}
              <View style={styles.deliveryInfoCard}>
                {/* Điểm 1: Quán ăn (Điểm lấy món đã đăng ký) */}
                <View style={styles.infoRow}>
                  <View style={[styles.pointDot, { backgroundColor: "#10b981" }]}>
                    <Ionicons name="storefront" size={13} color="#fff" />
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.infoLabel}>{t("tracking.restaurant_pickup", "Quán ăn (Điểm lấy món)")}</Text>
                    <Text style={styles.storeNameText}>
                      {orderData?.storeLocation?.name || t("tracking.store_default_name", "Cửa hàng DeliveryFood")}
                    </Text>
                    <Text style={styles.infoValue}>
                      {orderData?.storeLocation?.address || t("tracking.store_default_address", "Triều Khúc, Thanh Xuân, Hà Nội")}
                    </Text>
                  </View>
                </View>

                {/* Đường chỉ dẫn nối Quán và Khách */}
                <View style={styles.verticalRouteLine} />

                {/* Điểm 2: Khách hàng (Điểm giao đến) */}
                <View style={[styles.infoRow, { marginTop: 4 }]}>
                  <View style={[styles.pointDot, { backgroundColor: "#ef4444" }]}>
                    <Ionicons name="location" size={13} color="#fff" />
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.infoLabel}>{t("tracking.delivery_address", "Địa chỉ nhận hàng (Nhà bạn)")}</Text>
                    <Text style={styles.infoValue}>
                      {displayAddress || formatFriendlyAddress(orderData?.shippingAddress) || t("tracking.no_address", "Chưa có địa chỉ")}
                    </Text>
                  </View>
                </View>

                {orderData?.note ? (
                  <View style={[styles.infoRow, { marginTop: 10, borderTopWidth: 1, borderTopColor: "#f3f4f6", paddingTop: 8 }]}>
                    <Ionicons name="chatbox-outline" size={16} color="#f97316" style={{ marginTop: 2 }} />
                    <View style={{ flex: 1, marginLeft: 8 }}>
                      <Text style={styles.infoLabel}>{t("tracking.order_note", "Ghi chú đơn hàng")}</Text>
                      <Text style={styles.infoValue}>{orderData.note}</Text>
                    </View>
                  </View>
                ) : null}

                {/* Món ăn & Tổng tiền */}
                <View style={styles.orderItemsSection}>
                  <Text style={styles.orderItemsTitle}>{t("tracking.ordered_items", "Món ăn đã đặt:")}</Text>
                  {orderData?.items?.map((it, i) => (
                    <View key={i} style={styles.foodRow}>
                      <Text style={styles.foodName}>
                        {it.quantity}x {it.food_id?.name || t("tracking.dish", "Món ăn")}
                      </Text>
                      <Text style={styles.foodPrice}>
                        {(it.price * it.quantity)?.toLocaleString()} {t("common.currency", "đ")}
                      </Text>
                    </View>
                  ))}

                  <View style={styles.divider} />

                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>{t("tracking.total_cod", "Tổng thanh toán (COD):")}</Text>
                    <Text style={styles.totalValue}>
                      {orderData?.totalAmount?.toLocaleString()} {t("common.currency", "đ")}
                    </Text>
                  </View>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      )}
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
    borderRadius: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#111827",
  },
  headerSub: {
    fontSize: 12,
    color: "#00b0b9",
    fontWeight: "600",
  },
  refreshButton: {
    padding: 6,
    borderRadius: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#6b7280",
    fontWeight: "500",
  },
  mapContainer: {
    height: height * 0.45,
    position: "relative",
  },
  mapWebView: {
    flex: 1,
  },
  mapControls: {
    position: "absolute",
    right: 16,
    bottom: 14,
    gap: 8,
  },
  mapControlButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 3,
  },
  mapTypeBadge: {
    position: "absolute",
    top: 56,
    left: 16,
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
  },
  mapTypeBadgeText: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#1e3a8a",
  },
  etaBadge: {
    position: "absolute",
    top: 10,
    left: 16,
    right: 16,
    backgroundColor: "rgba(17, 24, 39, 0.92)",
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 25,
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  etaDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#10b981",
    marginRight: 8,
  },
  etaText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
  },
  bottomCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 8,
  },
  stepperContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 8,
    marginBottom: 14,
  },
  stepItem: {
    alignItems: "center",
  },
  stepCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#f3f4f6",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  stepCircleDone: {
    backgroundColor: "#00b0b9",
  },
  stepCircleCurrent: {
    backgroundColor: "#00b0b9",
    borderWidth: 3,
    borderColor: "#00b0b9",
  },
  stepTitle: {
    fontSize: 11,
    color: "#9ca3af",
    fontWeight: "500",
  },
  stepTitleDone: {
    color: "#1f2937",
    fontWeight: "600",
  },
  stepTitleCurrent: {
    color: "#00b0b9",
    fontWeight: "bold",
  },
  stepLine: {
    flex: 1,
    height: 3,
    backgroundColor: "#f3f4f6",
    marginHorizontal: 4,
    marginBottom: 16,
  },
  stepLineDone: {
    backgroundColor: "#00b0b9",
  },
  shipperCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#f3f4f6",
    marginBottom: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  shipperAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#f0f9ff",
    justifyContent: "center",
    alignItems: "center",
  },
  shipperName: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#1f2937",
  },
  ratingBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fef3c7",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    marginLeft: 6,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#d97706",
    marginLeft: 2,
  },
  shipperVehicle: {
    fontSize: 12,
    color: "#6b7280",
    marginTop: 1,
  },
  shipperSubText: {
    fontSize: 10,
    color: "#ea580c",
    marginTop: 2,
    fontWeight: "500",
  },
  shipperActions: {
    flexDirection: "row",
    gap: 8,
  },
  actionIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
  },
  deliveryInfoCard: {
    backgroundColor: "#f9fafb",
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: "#f3f4f6",
    marginBottom: 14,
  },
  pointDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 2,
  },
  verticalRouteLine: {
    width: 2,
    height: 16,
    backgroundColor: "#d1d5db",
    marginLeft: 11,
    marginVertical: 2,
  },
  storeNameText: {
    fontSize: 14,
    color: "#111827",
    fontWeight: "bold",
    marginTop: 1,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  infoLabel: {
    fontSize: 11,
    color: "#6b7280",
    fontWeight: "500",
  },
  infoValue: {
    fontSize: 13,
    color: "#1f2937",
    fontWeight: "600",
    marginTop: 2,
  },
  orderItemsSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
  },
  orderItemsTitle: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#4b5563",
    marginBottom: 6,
  },
  foodRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  foodName: {
    fontSize: 13,
    color: "#374151",
  },
  foodPrice: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1f2937",
  },
  divider: {
    height: 1,
    backgroundColor: "#e5e7eb",
    marginVertical: 8,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalLabel: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#1f2937",
  },
  totalValue: {
    fontSize: 16,
    fontWeight: "900",
    color: "#00b0b9",
  },
});
