import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {API_BASE_URL} from "../config/api"
import i18n from "../i18n";
import SecureStorage from "../utils/secureStorage";


const AUTH_BASE = `${API_BASE_URL}/auth`;

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [userToken, setUserToken] = useState(null);
  // isInitializing: đang khôi phục phiên đăng nhập khi mở app (chỉ lúc khởi động).
  // isLoading: đang đăng nhập/đăng xuất (không được gỡ màn hình hiện tại).
  const [isInitializing, setIsInitializing] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [rfToken, setrfToken] = useState(null);
  const [userRole, setUserRole] = useState("admin"); // 'admin' | 'shipper'
  const [userInfo, setUserInfo] = useState(null);

  const isLoggedIn = async () => {
    try {
      const tokenData = await SecureStorage.getTokens();
      let role = await AsyncStorage.getItem("userRole");
      const storedUserInfo = await SecureStorage.getUserInfo();

      if (role) setUserRole(role);
      if (storedUserInfo) {
        setUserInfo(storedUserInfo);
      }
      if (tokenData) {
        setrfToken(tokenData.refreshToken || null);
        setUserToken(tokenData.accessToken || null);
      }
    } catch (e) {
      console.log("isLoggedIn error", e);
    } finally {
      setIsInitializing(false);
    }
  };

  useEffect(() => {
    isLoggedIn();
  }, []);

  const login = async (email, password, role = "admin") => {
    setIsLoading(true);
    try {
      const cleanEmail = email ? email.trim() : "";
      const response = await fetch(`${AUTH_BASE}/login_admin`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: cleanEmail,
          password: password,
          role: role,
        }),
      });

      let data;
      const textResponse = await response.text();
      try {
        data = JSON.parse(textResponse);
      } catch (jsonErr) {
        data = textResponse;
      }

      if (!response.ok) {
        let errorMsg = i18n.t("auth.login_failed", "Đăng nhập thất bại");
        if (typeof data === "string") {
          errorMsg = data;
        } else if (data && typeof data === "object") {
          errorMsg = data.message || data.error || errorMsg;
        }

        if (response.status === 409) {
          errorMsg = (data && data.message) || i18n.t("auth.user_not_found", "Tài khoản không tồn tại trên hệ thống!");
        } else if (response.status === 404 || response.status === 401) {
          errorMsg = (data && data.message) || i18n.t("auth.wrong_password", "Mật khẩu không chính xác!");
        } else if (response.status === 403) {
          errorMsg = (data && data.message) || i18n.t("auth.role_unauthorized", "Tài khoản không có quyền truy cập vai trò này!");
        } else if (response.status >= 500) {
          errorMsg = i18n.t("common.server_error", "Máy chủ đang gặp sự cố. Vui lòng thử lại sau!");
        }

        throw new Error(errorMsg);
      }

      if (data && data.access_token) {
        const actualRole = data.role || role;
        const uInfo = {
          email: data.email || cleanEmail,
          name: data.name,
          phone: data.phone,
          role: actualRole,
          vehicle: data.vehicle,
          vehicle_number: data.vehicle_number,
          rating: data.rating
        };

        await SecureStorage.saveTokens(data.access_token, data.refresh_token);
        if (data.refresh_token) {
          setrfToken(data.refresh_token);
        }
        await AsyncStorage.setItem("userRole", actualRole);
        await SecureStorage.saveUserInfo(uInfo);
        
        setUserToken(data.access_token);
        setUserRole(actualRole);
        setUserInfo(uInfo);
      } else {
        throw new Error(i18n.t("auth.token_missing", "Không nhận được token xác thực từ máy chủ"));
      }
    } catch (error) {
      let friendlyError = error.message;
      if (error.message === "Network request failed" || error.name === "TypeError") {
        friendlyError = i18n.t("common.network_error", "Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng (Wi-Fi/4G) hoặc thử lại sau.");
      }
      throw new Error(friendlyError);
    } finally {
      setIsLoading(false);
    }
  };

  // --- HÀM LOGOUT ---
  const logout = async () => {
    setIsLoading(true);

    try {
      await SecureStorage.clearAll();

      setUserToken(null);
      setrfToken(null);
      setUserRole("admin");
      setUserInfo(null);
    } catch (storageError) {
      console.log("Lỗi khi xóa token local:", storageError);
      setUserToken(null); 
    } finally {
      setIsLoading(false);
    }
  };

  // --- LÀM MỚI ACCESS TOKEN & AUTH FETCH (SILENT REFRESH) ---
  const refreshAccessToken = useCallback(async () => {
    try {
      const tokenData = await SecureStorage.getTokens();
      const refreshToken = tokenData?.refreshToken || rfToken;
      if (!refreshToken) return null;

      const response = await fetch(`${AUTH_BASE}/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${refreshToken}`
        },
        body: JSON.stringify({ refreshToken })
      });

      if (response.ok) {
        const data = await response.json();
        if (data && data.access_token) {
          await SecureStorage.saveTokens(data.access_token, data.refresh_token || refreshToken);
          setUserToken(data.access_token);
          if (data.refresh_token) setrfToken(data.refresh_token);
          return data.access_token;
        }
      } else {
        await logout();
      }
    } catch (err) {
      console.error("[ADMIN_AUTH] Lỗi tự động làm mới token:", err);
    }
    return null;
  }, [rfToken]);

  const authFetch = useCallback(async (url, options = {}) => {
    let currentToken = userToken;
    if (!currentToken) {
      const tokenData = await SecureStorage.getTokens();
      currentToken = tokenData?.accessToken || rfToken;
    }

    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    };
    if (currentToken) {
      headers["Authorization"] = `Bearer ${currentToken}`;
    }

    let response = await fetch(url, { ...options, headers });
    if (response.status === 401 && (rfToken || (await SecureStorage.getTokens())?.refreshToken)) {
      const newAccessToken = await refreshAccessToken();
      if (newAccessToken) {
        headers["Authorization"] = `Bearer ${newAccessToken}`;
        response = await fetch(url, { ...options, headers });
      }
    }
    return response;
  }, [userToken, rfToken, refreshAccessToken]);

  return (
    <AuthContext.Provider value={{ login, logout, userToken, rfToken, userRole, userInfo, isLoading, isInitializing, refreshAccessToken, authFetch }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  return useContext(AuthContext);
};
