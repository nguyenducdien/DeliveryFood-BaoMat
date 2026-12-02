import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { Alert } from 'react-native';
import { API_BASE_URL } from '../api/config';
import { useAuth } from './AuthContext';
import i18n from '../i18n';

const FavouriteContext = createContext();

export const FavouriteProvider = ({ children }) => {
    const [favourites, setFavourites] = useState([]);
    const { userToken, rfToken } = useAuth();
    // Chuẩn bảo mật: Ưu tiên dùng Access Token (userToken), fallback sang rfToken
    const authToken = userToken || rfToken;

    // --- 1. LOAD VÀ "LÀM PHẲNG" DỮ LIỆU ---
    const loadFavourites = useCallback(async () => {
        if (!authToken) { setFavourites([]); return; }
        try {
            const response = await fetch(`${API_BASE_URL}/favourite`, {
                headers: { 'Authorization': `Bearer ${authToken}` }
            });
            
            if (response.ok) {
                const rawData = await response.json();
                
                // === [QUAN TRỌNG] === 
                // Backend trả về: [{ _id: "...", food_id: { name: "Pizza", ... } }]
                // Ta map lại thành: [{ name: "Pizza", ... }] để dễ dùng
                const cleanData = rawData
                    .map(item => item.food_id) // Lấy object food_id ra
                    .filter(item => item !== null); // Lọc bỏ món null (nếu món đó bị xóa khỏi menu)
                
                setFavourites(cleanData);
            }
        } catch (error) {
            console.log("Lỗi load fav:", error);
        }
    }, [authToken]);

    useEffect(() => { loadFavourites(); }, [authToken, loadFavourites]);

    // --- 2. CHECK TRẠNG THÁI ---
    // Tập ID yêu thích: tra cứu O(1) thay vì .some() O(n) cho mỗi thẻ trong danh sách
    const favouriteIds = useMemo(() => new Set(favourites.map(item => item._id)), [favourites]);

    const isFavourite = useCallback((product) => {
        if (!product) return false;
        const id = product._id || product.id;
        return favouriteIds.has(id);
    }, [favouriteIds]);

    // --- 3. TOGGLE (THÊM / XÓA) ---
    const toggleItem = useCallback(async (product) => {
        if (!authToken) { Alert.alert(i18n.t('common.required', "Yêu cầu"), i18n.t('auth.please_login', "Vui lòng đăng nhập")); return; }

        const id = product._id || product.id;
        const alreadyLiked = isFavourite(product);

        // A. Cập nhật UI ngay lập tức (Optimistic Update)
        if (alreadyLiked) {
            setFavourites(prev => prev.filter(item => item._id !== id));
        } else {
            setFavourites(prev => [product, ...prev]);
        }

        // B. Gọi API (Backend không sửa được nên ta phải gọi đúng API)
        try {
            const method = alreadyLiked ? 'DELETE' : 'POST';
            // Gọi vào đúng endpoint: /favourite/:product_id
            const response = await fetch(`${API_BASE_URL}/favourite/${id}`, {
                method: method,
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${authToken}` 
                }
            });

            // Nếu Server lỗi (ví dụ lỗi trùng lặp 500), ta không throw lỗi để tránh crash app
            // mà chỉ log ra thôi, vì UI đã cập nhật rồi.
            if (!response.ok) {
                const errText = await response.text();
                console.log(`API ${method} trả về:`, response.status, errText);
            }

        } catch (error) {
            console.error("Lỗi mạng:", error);
            loadFavourites(); // Load lại để đồng bộ nếu lỗi mạng
        }
    }, [authToken, isFavourite, loadFavourites]);

    const contextValue = useMemo(() => ({
        favourites,
        isFavourite,
        toggleItem,
        loadFavourites
    }), [favourites, isFavourite, toggleItem, loadFavourites]);

    return (
        <FavouriteContext.Provider value={contextValue}>
            {children}
        </FavouriteContext.Provider>
    );
};

export const useFavourite = () => useContext(FavouriteContext);