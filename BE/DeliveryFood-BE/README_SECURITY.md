# HƯỚNG DẪN BẢO MẬT BACKEND - DELIVERYFOOD
Xem chi tiết toàn bộ thiết kế bảo mật, lỗ hổng và kế hoạch triển khai tại file root:
`README_BAO_MAT_DELIVERYFOOD.md`

## Các lỗ hổng Backend phát hiện được trong repo này:
1. **Lỗ hổng BOLA / IDOR:** `controllers/orderController.js` (dòng 286, 666) chưa kiểm tra `order.user_id == req.user.id`.
2. **Socket.io rò rỉ tọa độ GPS:** `app.js` (dòng 35) cho phép bất kỳ ai `join_order` mà không kiểm tra xác thực.
3. **Can thiệp phí vận chuyển (Price Tampering):** `controllers/orderController.js` (dòng 199) nhận `shippingFee` từ client.
4. **Chưa có Idempotency Key:** Chưa có middleware kiểm tra `X-Idempotency-Key` khi tạo đơn.
