import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { Alert } from 'react-native';
import { API_BASE_URL } from '../api/config';
import { useAuth } from './AuthContext'; 
import i18n from '../i18n';

// Tách nhỏ Context để triệt tiêu Cascading Re-render:
// - CartStateContext: Chứa dữ liệu thay đổi thường xuyên (cartItems, itemCount)
// - CartDispatchContext: Chứa các action tĩnh (addToCart, updateQuantity, deleteItem, ...)
const CartStateContext = createContext(null);
const CartDispatchContext = createContext(null);
const CartContext = createContext(null);

export const CartProvider = ({ children }) => {
    const [cartItems, setCartItems] = useState([]);
    const [itemCount, setItemCount] = useState(0);
    const { userToken, rfToken } = useAuth(); 
    // Chuẩn bảo mật: Ưu tiên gửi Access Token (userToken) cho API, fallback sang rfToken
    const authToken = userToken || rfToken;

    const getCartAPI = useCallback(async () => {
        if (!authToken) {
            setCartItems([]);
            setItemCount(0);
            return;
        }
        try {
            const response = await fetch(`${API_BASE_URL}/cart`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${authToken}`
                }
            });
            const data = await response.json();
            if(response.ok && data) {
                const count = Array.isArray(data) ? data.reduce((sum, item) => sum + (item.quantity || 1), 0) : 0;
                setItemCount(count);
                setCartItems(data);
            }
        } catch (e) {
            console.log("Lỗi lấy giỏ:", e);
        }
    }, [authToken]);

    const addToCart = useCallback(async (product, quantity = 1) => {
        if (!authToken) { 
            Alert.alert(i18n.t('common.required', "Yêu cầu"), i18n.t('auth.need_login', "Cần đăng nhập")); 
            return; 
        }
        
        try {
            const response = await fetch(`${API_BASE_URL}/cart`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
                body: JSON.stringify({ 
                    product_id: product._id || product.id,
                    quantity: quantity 
                })
            });
            
            if (response.ok) {
                Alert.alert(
                    i18n.t('common.success', "Thành công"), 
                    i18n.t('cart.add_success', { quantity, name: product.name, defaultValue: `Đã thêm x ${quantity} ${product.name}` })
                );
                getCartAPI(); 
            } else {
                Alert.alert(i18n.t('common.error', "Lỗi"), i18n.t('cart.add_failed', "Không thể thêm món"));
            }
        } catch (e) { console.error(error); }
    }, [authToken, getCartAPI]);

    const updateQuantity = useCallback(async (foodId, action) => {
        if (!authToken) return;
        try {
            const response = await fetch(`${API_BASE_URL}/cart/${foodId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
                body: JSON.stringify({ action: action })
            });
            if (response.ok) getCartAPI();
        } catch (e) { console.error(e); }
    }, [authToken, getCartAPI]);

    const deleteItem = useCallback(async (foodId) => {
        if (!authToken) return;
        try {
            const response = await fetch(`${API_BASE_URL}/cart/${foodId}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` }
            });
            if (response.ok) getCartAPI();
        } catch (e) { console.error(e); }
    }, [authToken, getCartAPI]);

    const checkout = useCallback(async ({ address, customerLocation, paymentMethod, note, idempotencyKey }) => {
        if (!authToken) return { success: false, message: i18n.t('auth.need_login', "Chưa đăng nhập") };

        try {
            await getCartAPI(); 

            const headers = {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            };
            if (idempotencyKey) {
                headers['X-Idempotency-Key'] = idempotencyKey;
            }

            // Không gửi shippingFee từ client lên nữa (Server-side Price Integrity)
            const response = await fetch(`${API_BASE_URL}/checkout`, {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    address,
                    customerLocation,
                    paymentMethod,
                    note
                })
            });

            const data = await response.json();

            if (response.ok) {
                setCartItems([]);
                setItemCount(0);
                return { success: true, data };
            } else {
                return { success: false, message: data.message || data.err || i18n.t('common.server_error', "Lỗi server") };
            }
        } catch (error) {
            return { success: false, message: i18n.t('common.network_error', "Lỗi kết nối") + ": " + error.message };
        }
    }, [authToken, getCartAPI]);

    const clearCart = useCallback(() => {
        setCartItems([]);
        setItemCount(0);
    }, []);

    useEffect(() => {
        if (authToken) getCartAPI();
    }, [authToken, getCartAPI]);

    // 1. State chỉ thay đổi khi cartItems hoặc itemCount đổi
    const stateValue = useMemo(() => ({
        cartItems,
        itemCount,
    }), [cartItems, itemCount]);

    // 2. Dispatch actions hoàn toàn ổn định (stable references)
    const dispatchValue = useMemo(() => ({
        addToCart,
        getCartAPI,
        updateQuantity,
        deleteItem,
        checkout,
        clearCart,
    }), [addToCart, getCartAPI, updateQuantity, deleteItem, checkout, clearCart]);

    // 3. Combined value cho legacy hook useCart()
    const combinedValue = useMemo(() => ({
        ...stateValue,
        ...dispatchValue,
    }), [stateValue, dispatchValue]);

    return (
        <CartDispatchContext.Provider value={dispatchValue}>
            <CartStateContext.Provider value={stateValue}>
                <CartContext.Provider value={combinedValue}>
                    {children}
                </CartContext.Provider>
            </CartStateContext.Provider>
        </CartDispatchContext.Provider>
    );
};

// Hook đầy đủ (tương thích 100% với code hiện tại)
export const useCart = () => {
    const context = useContext(CartContext);
    if (!context) throw new Error("useCart must be used within a CartProvider");
    return context;
};

// Hook chỉ đọc State (khi chỉ cần xem items/count)
export const useCartState = () => {
    const context = useContext(CartStateContext);
    if (!context) throw new Error("useCartState must be used within a CartProvider");
    return context;
};

// Hook chỉ gọi Action (không bị re-render khi giỏ hàng đổi)
export const useCartDispatch = () => {
    const context = useContext(CartDispatchContext);
    if (!context) throw new Error("useCartDispatch must be used within a CartProvider");
    return context;
};
