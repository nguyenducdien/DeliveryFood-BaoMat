import { useEffect } from 'react';

let ScreenCapture = null;
try {
    ScreenCapture = require('expo-screen-capture');
} catch (_) {
    ScreenCapture = null;
}

/**
 * Bật cờ FLAG_SECURE trên Android Window để chống chụp ảnh / quay lén màn hình
 * tại các màn hình nhạy cảm (Thanh toán, Mã QR, Địa chỉ giao hàng).
 */
export function usePreventScreenCapture(screenName = 'sensitive_screen') {
    useEffect(() => {
        let active = true;
        const enableProtection = async () => {
            try {
                if (ScreenCapture && typeof ScreenCapture.preventScreenCaptureAsync === 'function') {
                    await ScreenCapture.preventScreenCaptureAsync(screenName);
                }
            } catch (err) {
                console.warn('[FLAG_SECURE] Không thể bật chống chụp màn hình:', err?.message || err);
            }
        };

        if (active) {
            enableProtection();
        }

        return () => {
            active = false;
            try {
                if (ScreenCapture && typeof ScreenCapture.allowScreenCaptureAsync === 'function') {
                    ScreenCapture.allowScreenCaptureAsync(screenName);
                }
            } catch (_) {}
        };
    }, [screenName]);
}
