import React, { useState, useRef, useEffect } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Dimensions,
  Platform,
  KeyboardAvoidingView,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { reverseGeocodeCoords } from "../utils/locationUtils";
import * as Location from "expo-location";

const { width, height } = Dimensions.get("window");

export default function LocationPickerModal({
  visible,
  onClose,
  onSelectLocation,
  initialLocation,
  initialAddress,
  title,
}) {
  const { t, i18n } = useTranslation();
  const displayTitle = title || t('location.title', 'Chọn vị trí trên bản đồ');
  const webViewRef = useRef(null);
  const geocodeTimerRef = useRef(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [selectedAddress, setSelectedAddress] = useState(initialAddress || "");
  const [selectedCoords, setSelectedCoords] = useState(
    initialLocation || { latitude: 20.9808, longitude: 105.7874 }
  );
  const [loadingAddress, setLoadingAddress] = useState(false);
  const [locatingCurrent, setLocatingCurrent] = useState(false);

  // Hàm gọi React Native native fetch để reverse geocode toạ độ
  const fetchAddressNative = (lat, lng) => {
    setLoadingAddress(true);
    if (geocodeTimerRef.current) {
      clearTimeout(geocodeTimerRef.current);
    }
    geocodeTimerRef.current = setTimeout(async () => {
      try {
        const address = await reverseGeocodeCoords(lat, lng);
        if (address) {
          setSelectedAddress(address);
        }
      } catch (err) {
        console.warn("Lỗi tra cứu địa chỉ:", err);
      } finally {
        setLoadingAddress(false);
      }
    }, 280);
  };

  // Hàm lấy vị trí GPS hiện tại từ phần cứng thiết bị
  const locateCurrentPosition = async (showAlertOnDenial = false) => {
    try {
      setLocatingCurrent(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        if (showAlertOnDenial) {
          Alert.alert(
            t('location.permission_denied_title', 'Quyền vị trí bị từ chối'),
            t('location.permission_denied_msg', 'Vui lòng cấp quyền vị trí trong Cài đặt thiết bị để tự động định vị vị trí hiện tại của bạn.')
          );
        }
        return;
      }

      let location = null;
      try {
        location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
      } catch (gpsErr) {
        console.log("getCurrentPositionAsync fallback to getLastKnownPositionAsync:", gpsErr);
        location = await Location.getLastKnownPositionAsync();
      }

      if (location && location.coords) {
        const { latitude, longitude } = location.coords;
        setSelectedCoords({ latitude, longitude });
        if (webViewRef.current) {
          webViewRef.current.postMessage(
            JSON.stringify({
              type: "SET_CENTER",
              latitude,
              longitude,
            })
          );
        }
        fetchAddressNative(latitude, longitude);
      } else if (showAlertOnDenial) {
        Alert.alert(
          t('common.notice', 'Thông báo'),
          t('location.location_error', 'Không thể lấy vị trí GPS hiện tại. Vui lòng bật định vị trên máy và thử lại.')
        );
      }
    } catch (error) {
      console.log("Lỗi định vị vị trí GPS:", error);
      if (showAlertOnDenial) {
        Alert.alert(
          t('common.notice', 'Thông báo'),
          t('location.location_error', 'Không thể lấy vị trí GPS hiện tại. Vui lòng bật định vị trên máy và thử lại.')
        );
      }
    } finally {
      setLocatingCurrent(false);
    }
  };

  useEffect(() => {
    if (!visible) return;

    if (initialAddress && !initialAddress.startsWith("Toạ độ:") && !initialAddress.startsWith("Tọa độ:")) {
      setSelectedAddress(initialAddress);
    }

    const hasCustomInitial =
      initialLocation &&
      typeof initialLocation.latitude === "number" &&
      typeof initialLocation.longitude === "number" &&
      !(Math.abs(initialLocation.latitude - 20.9808) < 0.0001 && Math.abs(initialLocation.longitude - 105.7874) < 0.0001);

    if (hasCustomInitial) {
      setSelectedCoords(initialLocation);
      if (webViewRef.current) {
        webViewRef.current.postMessage(
          JSON.stringify({
            type: "SET_CENTER",
            latitude: initialLocation.latitude,
            longitude: initialLocation.longitude,
          })
        );
      }
      if (!initialAddress) {
        fetchAddressNative(initialLocation.latitude, initialLocation.longitude);
      }
    } else {
      locateCurrentPosition(false);
    }
  }, [visible, initialLocation, initialAddress]);

  // Xử lý tin nhắn từ WebView khi người dùng kéo hoặc chạm ghim trên bản đồ
  const handleWebViewMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === "PIN_MOVED") {
        const { latitude, longitude } = data;
        setSelectedCoords({ latitude, longitude });
        fetchAddressNative(latitude, longitude);
      }
    } catch (e) {
      console.warn("Lỗi nhận dữ liệu từ map picker:", e);
    }
  };

  // Tìm kiếm địa điểm bằng thanh tìm kiếm
  const handleSearch = () => {
    if (!searchQuery.trim() || !webViewRef.current) return;
    setSearching(true);
    webViewRef.current.postMessage(
      JSON.stringify({
        type: "SEARCH_LOCATION",
        query: searchQuery.trim(),
      })
    );
    setTimeout(() => setSearching(false), 1200);
  };

  // Xác nhận vị trí đã chọn
  const handleConfirm = async () => {
    let finalAddress = selectedAddress ? selectedAddress.trim() : "";
    if (!finalAddress || finalAddress.startsWith("Toạ độ:") || finalAddress.startsWith("Tọa độ:")) {
      finalAddress = await reverseGeocodeCoords(selectedCoords.latitude, selectedCoords.longitude);
    }
    if (onSelectLocation) {
      onSelectLocation({
        address: finalAddress || t("location.selected_on_map", "Vị trí đã chọn trên bản đồ"),
        latitude: selectedCoords.latitude,
        longitude: selectedCoords.longitude,
      });
    }
    onClose();
  };

  const initLat = selectedCoords?.latitude || 20.9808;
  const initLng = selectedCoords?.longitude || 105.7874;
  const mapLang = (i18n.language && i18n.language.startsWith('zh')) ? 'zh-CN' : (i18n.language && i18n.language.startsWith('en')) ? 'en' : 'vi';

  const getPickerHTML = () => {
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
    #map { width: 100%; height: 100%; background: #e5e7eb; }
    .center-pin-marker {
      width: 46px;
      height: 46px;
      border-radius: 50%;
      background: #ff5722;
      border: 3px solid #ffffff;
      box-shadow: 0 4px 14px rgba(255, 87, 34, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: grab;
      position: relative;
    }
    .center-pin-pulse {
      position: absolute;
      width: 60px;
      height: 60px;
      border-radius: 50%;
      background: rgba(255, 87, 34, 0.35);
      animation: pulse 1.6s infinite ease-out;
      pointer-events: none;
    }
    @keyframes pulse {
      0% { transform: scale(0.8); opacity: 1; }
      100% { transform: scale(1.6); opacity: 0; }
    }
    .pin-label {
      position: absolute;
      top: -24px;
      background: rgba(17, 24, 39, 0.9);
      color: #fff;
      font-size: 11px;
      font-weight: bold;
      padding: 3px 8px;
      border-radius: 12px;
      white-space: nowrap;
      box-shadow: 0 2px 4px rgba(0,0,0,0.2);
    }
    .map-hint {
      position: absolute;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(17, 24, 39, 0.85);
      color: #ffffff;
      padding: 6px 14px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 500;
      z-index: 1000;
      pointer-events: none;
      box-shadow: 0 2px 8px rgba(0,0,0,0.25);
    }
  </style>
</head>
<body>
  <div class="map-hint">${t('location.map_hint', 'Chạm hoặc kéo ghim cam đến vị trí bạn muốn')}</div>
  <div id="map"></div>

  <script>
    var currentLat = ${initLat};
    var currentLng = ${initLng};

    var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([currentLat, currentLng], 16);

    // Lớp Google Maps đường phố theo ngôn ngữ người dùng
    var googleStreets = L.tileLayer('https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&hl=' + ${JSON.stringify(mapLang)}, {
      maxZoom: 20,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
    });

    var osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19
    });

    googleStreets.on('tileerror', function() {
      if (map.hasLayer(googleStreets)) {
        map.removeLayer(googleStreets);
        osmLayer.addTo(map);
      }
    });
    googleStreets.addTo(map);

    setTimeout(function() { map.invalidateSize(); }, 200);
    setTimeout(function() { map.invalidateSize(); }, 600);

    // Icon ghim vị trí tuỳ biến (Draggable)
    var pinIcon = L.divIcon({
      className: '',
      html: '<div style="position:relative; display:flex; flex-direction:column; align-items:center;">' +
              '<div class="pin-label">' + ${JSON.stringify(t('location.pin_address', 'Ghim địa chỉ'))} + '</div>' +
              '<div class="center-pin-pulse"></div>' +
              '<div class="center-pin-marker">' +
                '<svg width="24" height="24" viewBox="0 0 24 24" fill="#ffffff"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>' +
              '</div>' +
            '</div>',
      iconSize: [46, 56],
      iconAnchor: [23, 46]
    });

    var marker = L.marker([currentLat, currentLng], {
      draggable: true,
      icon: pinIcon
    }).addTo(map);

    function notifyPinMoved(lat, lng) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'PIN_MOVED',
          latitude: lat,
          longitude: lng
        }));
      }
    }

    // Khi kéo thả ghim
    marker.on('dragend', function(e) {
      var coord = marker.getLatLng();
      currentLat = coord.lat;
      currentLng = coord.lng;
      notifyPinMoved(coord.lat, coord.lng);
    });

    // Khi người dùng bấm trực tiếp vào bất kỳ điểm nào trên bản đồ
    map.on('click', function(e) {
      currentLat = e.latlng.lat;
      currentLng = e.latlng.lng;
      marker.setLatLng(e.latlng);
      notifyPinMoved(e.latlng.lat, e.latlng.lng);
    });

    // Tra cứu tên địa điểm khi người dùng gõ từ thanh tìm kiếm
    function searchLocation(query) {
      var url = 'https://photon.komoot.io/api/?q=' + encodeURIComponent(query) + '&limit=1&lat=' + currentLat + '&lon=' + currentLng;
      fetch(url)
        .then(function(res) { return res.json(); })
        .then(function(data) {
          if (data && data.features && data.features.length > 0) {
            var coords = data.features[0].geometry.coordinates; // [lon, lat]
            var newLat = coords[1];
            var newLng = coords[0];
            currentLat = newLat;
            currentLng = newLng;
            marker.setLatLng([newLat, newLng]);
            map.flyTo([newLat, newLng], 16, { animate: true });
            notifyPinMoved(newLat, newLng);
          } else {
            var nUrl = 'https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(query + ', Vietnam') + '&format=json&limit=1';
            fetch(nUrl)
              .then(function(r) { return r.json(); })
              .then(function(nData) {
                if (nData && nData.length > 0) {
                  var sLat = parseFloat(nData[0].lat);
                  var sLng = parseFloat(nData[0].lon);
                  currentLat = sLat;
                  currentLng = sLng;
                  marker.setLatLng([sLat, sLng]);
                  map.flyTo([sLat, sLng], 16, { animate: true });
                  notifyPinMoved(sLat, sLng);
                }
              })
              .catch(function() {});
          }
        })
        .catch(function() {});
    }

    // Lắng nghe lệnh từ React Native
    window.document.addEventListener('message', function(e) { handleMsg(e.data); });
    window.addEventListener('message', function(e) { handleMsg(e.data); });

    function handleMsg(dataStr) {
      try {
        var msg = JSON.parse(dataStr);
        if (msg.type === 'SEARCH_LOCATION') {
          searchLocation(msg.query);
        } else if (msg.type === 'SET_CENTER') {
          currentLat = msg.latitude;
          currentLng = msg.longitude;
          map.invalidateSize();
          map.setView([msg.latitude, msg.longitude], 16);
          marker.setLatLng([msg.latitude, msg.longitude]);
          notifyPinMoved(msg.latitude, msg.longitude);
        }
      } catch(e) {}
    }

    // Khởi tạo vị trí lần đầu
    notifyPinMoved(currentLat, currentLng);
  </script>
</body>
</html>
    `;
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.iconButton}>
            <Ionicons name="close" size={24} color="#111827" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{displayTitle}</Text>
          <TouchableOpacity onPress={handleConfirm} style={styles.doneTextButton}>
            <Text style={styles.doneText}>{t('location.done', 'Xong')}</Text>
          </TouchableOpacity>
        </View>

        {/* Search Bar trên bản đồ */}
        <View style={styles.searchBarContainer}>
          <Ionicons name="search" size={18} color="#6b7280" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder={t('location.search_placeholder', 'Tìm tên đường, trường học, toà nhà...')}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
          {searching ? (
            <ActivityIndicator size="small" color="#ff5722" />
          ) : searchQuery.length > 0 ? (
            <TouchableOpacity onPress={handleSearch} style={styles.searchSubmitBtn}>
              <Text style={styles.searchSubmitText}>{t('location.search_btn', 'Tìm')}</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* VÙNG BẢN ĐỒ CHỌN TOẠ ĐỘ */}
        <View style={styles.mapWrap}>
          <WebView
            ref={webViewRef}
            originWhitelist={["*"]}
            source={{ html: getPickerHTML() }}
            style={styles.mapWebView}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            allowFileAccess={true}
            mixedContentMode="always"
            onMessage={handleWebViewMessage}
          />

          {/* Nút bấm định vị GPS hiện tại của máy */}
          <TouchableOpacity
            style={styles.myLocationButton}
            onPress={() => locateCurrentPosition(true)}
            activeOpacity={0.8}
            disabled={locatingCurrent}
            accessibilityLabel={t('location.my_location', 'Vị trí của tôi')}
          >
            {locatingCurrent ? (
              <ActivityIndicator size="small" color="#ff5722" />
            ) : (
              <Ionicons name="locate" size={22} color="#ff5722" />
            )}
          </TouchableOpacity>
        </View>

        {/* BOTTOM CARD: THÔNG TIN ĐỊA CHỈ ĐƯỢC CHỌN */}
        <View style={styles.bottomCard}>
          <View style={styles.locationInfoRow}>
            <View style={styles.pinIconWrap}>
              <Ionicons name="location" size={20} color="#ff5722" />
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.locationTitle}>{t('location.selected_location', 'Vị trí đang chọn:')}</Text>
              {loadingAddress ? (
                <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
                  <ActivityIndicator size="small" color="#ff5722" />
                  <Text style={[styles.locationAddressText, { color: "#6b7280", marginLeft: 6, fontWeight: "normal" }]}>
                    {t('location.searching_address', 'Đang tìm tên đường, số nhà...')}
                  </Text>
                </View>
              ) : (
                <TextInput
                  style={styles.locationAddressInput}
                  value={selectedAddress}
                  onChangeText={setSelectedAddress}
                  placeholder={t('location.input_placeholder', 'Chạm trên bản đồ hoặc gõ số nhà, tên đường...')}
                  multiline
                />
              )}
              <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
                <Ionicons name="checkmark-circle" size={13} color="#10b981" style={{ marginRight: 4 }} />
                <Text style={styles.coordsHintText}>
                  {t('location.pinned_accurate', 'Đã ghim vị trí giao hàng chính xác')}
                </Text>
              </View>
            </View>
          </View>

          {/* Nút bấm xác nhận */}
          <TouchableOpacity style={styles.confirmButton} onPress={handleConfirm} activeOpacity={0.85}>
            <Ionicons name="checkmark-circle" size={20} color="#fff" style={{ marginRight: 6 }} />
            <Text style={styles.confirmButtonText}>{t('location.confirm_btn', 'Xác nhận & Sử dụng địa chỉ này')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  header: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
    backgroundColor: "#ffffff",
  },
  iconButton: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#111827",
  },
  doneTextButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  doneText: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#ff5722",
  },
  searchBarContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f3f4f6",
    marginHorizontal: 16,
    marginVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#111827",
    paddingVertical: 0,
  },
  searchSubmitBtn: {
    backgroundColor: "#ff5722",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  searchSubmitText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "bold",
  },
  mapWrap: {
    flex: 1,
    position: "relative",
  },
  mapWebView: {
    flex: 1,
  },
  myLocationButton: {
    position: "absolute",
    right: 16,
    bottom: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    zIndex: 10,
  },
  bottomCard: {
    backgroundColor: "#ffffff",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: Platform.OS === "ios" ? 24 : 16,
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 8,
  },
  locationInfoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  pinIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#fff1ee",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 2,
  },
  locationTitle: {
    fontSize: 11,
    color: "#6b7280",
    fontWeight: "600",
    textTransform: "uppercase",
  },
  locationAddressText: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#111827",
    marginTop: 2,
    lineHeight: 20,
  },
  locationAddressInput: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
    marginTop: 2,
    lineHeight: 20,
    paddingVertical: 2,
    paddingHorizontal: 0,
  },
  coordsHintText: {
    fontSize: 12,
    color: "#059669",
    fontWeight: "500",
  },
  confirmButton: {
    backgroundColor: "#ff5722",
    borderRadius: 12,
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#ff5722",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  confirmButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "bold",
  },
});
