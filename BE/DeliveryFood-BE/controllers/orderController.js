import { notifyAdmins } from "../utils/notification.js";
import Order from "../models/Order.js";
import OrderItem from "../models/OrderItem.js";
import Product from "../models/Product.js";
import User from "../models/User.js"
import RevenueReport from "../models/RevenueReport.js";
import { sendNotification } from "../utils/notification.js";
import { geocodeAddress, reverseGeocodeAddress } from "../utils/geocoding.js";
import bcrypt from "bcrypt";
import { applyOrderPiiEncryption, decryptOrderObject, decryptUserObject } from "../utils/cryptoEnvelope.js";
let order = null;
let orders = [];

// Bộ nhớ đệm Idempotency Key chống Race Condition / Double Spending (TTL 5 phút)
const idempotencyStore = new Map();
const IDEMPOTENCY_TTL_MS = 5 * 60 * 1000;

function cleanupIdempotencyStore() {
    const now = Date.now();
    for (const [k, v] of idempotencyStore.entries()) {
        if (now - v.createdAt > IDEMPOTENCY_TTL_MS) {
            idempotencyStore.delete(k);
        }
    }
}

// Công thức Haversine tính khoảng cách địa lý (km) phục vụ Server-side Price Integrity
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
    if (
        typeof lat1 !== "number" || typeof lon1 !== "number" ||
        typeof lat2 !== "number" || typeof lon2 !== "number"
    ) {
        return 0;
    }
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function calculateServerShippingFee(storeLocation, customerLocation) {
    const BASE_FEE = 15000;
    const distanceKm = calculateDistanceKm(
        Number(storeLocation?.latitude),
        Number(storeLocation?.longitude),
        Number(customerLocation?.latitude),
        Number(customerLocation?.longitude)
    );
    if (!distanceKm || distanceKm <= 2) {
        return BASE_FEE;
    }
    // 15.000đ cho 2km đầu + 5.000đ mỗi km tiếp theo (làm tròn theo km)
    return BASE_FEE + Math.round(distanceKm - 2) * 5000;
}

// Che giấu 4 số giữa của số điện thoại (PII Masking)
function maskPhoneNumber(phone) {
    if (!phone || typeof phone !== "string") return "";
    const cleaned = phone.trim();
    if (cleaned.length < 7) return cleaned;
    return cleaned.replace(/(\d{3})\d{4}(\d{2,4})/, "$1****$2");
}

// Helper lấy thông tin Quán ăn mới nhất trực tiếp từ tài khoản Admin đã đăng ký
export const getLatestStoreLocation = async () => {
    try {
        const storeAdminDoc = await User.findOne({ role: "admin" });
        const storeAdmin = decryptUserObject(storeAdminDoc);
        if (storeAdmin) {
            let sLat = storeAdmin.latitude;
            let sLng = storeAdmin.longitude;
            let sAddress = (storeAdmin.address && storeAdmin.address.trim()) ? storeAdmin.address.trim() : null;
            let sName = (storeAdmin.name && storeAdmin.name.trim()) ? storeAdmin.name.trim() : "Quán Ăn DeliveryFood";
            let sPhone = storeAdmin.phone || "0988888888";

            if (sAddress) {
                try {
                    const coords = await geocodeAddress(sAddress);
                    if (coords && coords.latitude && coords.longitude) {
                        sLat = coords.latitude;
                        sLng = coords.longitude;
                        if (storeAdmin.latitude !== sLat || storeAdmin.longitude !== sLng) {
                            storeAdmin.latitude = sLat;
                            storeAdmin.longitude = sLng;
                            await storeAdmin.save();
                        }
                    }
                } catch (e) {
                    console.error("Geocoding store address error:", e);
                }
            }

            if (sAddress) {
                return {
                    name: sName,
                    address: sAddress,
                    phone: sPhone,
                    latitude: sLat || 21.028511,
                    longitude: sLng || 105.854444
                };
            }
        }
    } catch (e) {
        console.error("Lỗi lấy thông tin quán từ Admin:", e);
    }

    return {
        name: "Cửa hàng DeliveryFood",
        address: "Triều Khúc, Thanh Xuân, Hà Nội",
        phone: "0988888888",
        latitude: 20.9750,
        longitude: 105.7950
    };
};

const cartController = {
    getCart: async (req, res) => {
        try {
            order = await Order.findOne({
                user_id: req.user._id,
                status: 'init'
            });
            if (!order) {
                order = await Order.create({
                    user_id: req.user._id,
                    status: "init",
                    total_amount: 0
                });
            }
            let items = await OrderItem.find({
                order_id: order.id
            }).populate('food_id', 'name price image_url is_available discount_percent');
            console.log(items);
            for (let item of items) {
                const product = item.food_id;
                if (product) {
                    const discountRate = (product.discount_percent && product.discount_percent > 1)
                        ? product.discount_percent / 100
                        : (product.discount_percent || 0);
                    item.price = Math.round(product.price * (1 - discountRate));
                    await item.save();
                }
            }
            return res.status(200).json(items);
        } catch (error) {
            console.log(error);
            res.status(404).json(error);
        }

    },
    addItem: async (req, res) => {
        try {
            const { product_id, quantity } = req.body;
            const addQuantity = parseInt(quantity) || 1;

            const product = await Product.findOne({ _id: product_id });
            let order = await Order.findOne({
                user_id: req.user._id,
                status: 'init'
            });

            if (!order) {
                order = await Order.create({
                    user_id: req.user._id,
                    status: 'init',
                    total_amount: 0
                });
            }

            let result = await OrderItem.findOne({
                order_id: order._id,
                food_id: product._id
            });

            const discountRate = (product.discount_percent && product.discount_percent > 1)
                ? product.discount_percent / 100
                : (product.discount_percent || 0);
            const calculatedPrice = Math.round(product.price * (1 - discountRate));

            if (!result) {
                result = await OrderItem.create({
                    order_id: order._id,
                    food_id: product._id,
                    quantity: addQuantity,
                    price: calculatedPrice
                });
                return res.status(200).json(result);
            }

            result.price = calculatedPrice;
            result.quantity = result.quantity + addQuantity;

            await result.save();
            res.status(200).json(result);

        } catch (error) {
            console.log(error);
            res.status(404).json(error);
        }
    },
    removeItem: async (req, res) => {
        try {
            const product_id = req.params.id;

            let order = await Order.findOne({
                user_id: req.user._id,
                status: 'init'
            });

            let result = await OrderItem.deleteOne({
                order_id: order._id,
                food_id: product_id
            });
            if(!result) res.status(404);

            res.status(200).json(result);

        } catch (error) {
            console.log(error);
            res.status(404).json(error);
        }
    },
    changeQuantity: async (req, res) => {
        try {
            let result = await OrderItem.findOne({ order_id: order._id, food_id: req.params.id });
            if (req.body.action == 'add') {
                result.quantity += 1;
                await result.save();
            } else if (req.body.action == 'sub') {
                if (result.quantity > 1) {
                    result.quantity -= 1;
                    await result.save();
                }
                else {
                    result = await OrderItem.findOneAndDelete({ order_id: order._id, food_id: req.params.id });
                }
            }
            res.status(200).json(result);
        } catch (error) {
            console.log(error);
            res.status(404).json(error);
        }
    },
    checkOut: async (req, res) => {
        const rawIdempotencyKey = req.headers["x-idempotency-key"] || req.headers["X-Idempotency-Key"];
        const idempotencyKey = rawIdempotencyKey ? `${req.user._id}:${String(rawIdempotencyKey).trim()}` : null;

        try {
            cleanupIdempotencyStore();

            // 1. Kiểm tra Idempotency Key (Chống Race Condition / Double Spending)
            if (idempotencyKey && idempotencyStore.has(idempotencyKey)) {
                const entry = idempotencyStore.get(idempotencyKey);
                if (entry.status === "processing") {
                    return res.status(409).json({
                        message: "Giao dịch đang được xử lý, vui lòng không bấm đặt hàng liên tục!"
                    });
                }
                if (entry.status === "completed") {
                    return res.status(200).json(entry.response);
                }
            }

            if (idempotencyKey) {
                idempotencyStore.set(idempotencyKey, {
                    status: "processing",
                    createdAt: Date.now()
                });
            }

            // Lấy đúng giỏ hàng (status: 'init') của chính user đang đăng nhập
            const activeOrder = await Order.findOne({
                user_id: req.user._id,
                status: "init"
            });

            if (!activeOrder) {
                if (idempotencyKey) idempotencyStore.delete(idempotencyKey);
                return res.status(404).json({ message: "Không tìm thấy giỏ hàng hợp lệ để thanh toán" });
            }

            let result = await OrderItem.find({ order_id: activeOrder._id });
            if (!result || result.length === 0) {
                if (idempotencyKey) idempotencyStore.delete(idempotencyKey);
                return res.status(400).json({ message: "Giỏ hàng đang trống" });
            }

            // 2. Server-side Price Integrity: Tính lại 100% đơn giá món ăn trực tiếp từ Product DB
            let total_price = 0;
            for (const item of result) {
                const product = await Product.findById(item.food_id);
                if (!product) {
                    if (idempotencyKey) idempotencyStore.delete(idempotencyKey);
                    return res.status(400).json({ message: "Có món ăn trong giỏ hàng không còn tồn tại" });
                }
                const discountRate = (product.discount_percent && product.discount_percent > 1)
                    ? product.discount_percent / 100
                    : (product.discount_percent || 0);
                const serverUnitPrice = Math.round(product.price * (1 - discountRate));
                const qty = Math.max(1, parseInt(item.quantity, 10) || 1);

                item.price = serverUnitPrice;
                await item.save();
                total_price += qty * serverUnitPrice;
            }

            activeOrder.payment_method = req.body.paymentMethod;
            activeOrder.shipping_address = req.body.address;
            if (
                (!activeOrder.shipping_address || activeOrder.shipping_address.startsWith("Toạ độ:") || activeOrder.shipping_address.startsWith("Tọa độ:")) &&
                req.body.customerLocation && req.body.customerLocation.latitude
            ) {
                try {
                    const resolvedAddr = await reverseGeocodeAddress(req.body.customerLocation.latitude, req.body.customerLocation.longitude);
                    if (resolvedAddr && !resolvedAddr.startsWith("Toạ độ")) {
                        activeOrder.shipping_address = resolvedAddr;
                    }
                } catch (e) {}
            }
            activeOrder.note = req.body.note;
            activeOrder.status = "pending";
            activeOrder.timeline = {
                placedAt: new Date()
            };
            // Lấy thông tin quán ăn mới nhất từ tài khoản Admin đã đăng ký
            const storeLocation = await getLatestStoreLocation();
            activeOrder.store_location = storeLocation;

            // Xác định toạ độ giao hàng của khách
            if (req.body.customerLocation && req.body.customerLocation.latitude) {
                activeOrder.customer_location = {
                    latitude: req.body.customerLocation.latitude,
                    longitude: req.body.customerLocation.longitude
                };
            } else if (activeOrder.shipping_address) {
                const cCoords = await geocodeAddress(activeOrder.shipping_address, storeLocation);
                activeOrder.customer_location = {
                    latitude: cCoords.latitude,
                    longitude: cCoords.longitude
                };
            }

            // 3. Server-side Shipping Fee: Bỏ qua req.body.shippingFee từ client, Backend tự tính theo khoảng cách GPS
            const serverShippingFee = calculateServerShippingFee(storeLocation, activeOrder.customer_location);
            activeOrder.total_amount = total_price + serverShippingFee;

            activeOrder.shipper_location = {
                latitude: storeLocation.latitude,
                longitude: storeLocation.longitude,
                heading: 0,
                updatedAt: new Date()
            };
            // Mã hóa thông tin PII (shipping_address, note) bằng Envelope Encryption (AEAD AES-256-GCM + AAD) trước khi lưu vào MongoDB
            applyOrderPiiEncryption(activeOrder);
            await activeOrder.save();

            const fcmToken = await User.findOne({ email: req.user.email }).select("fcmToken");
            if (fcmToken && fcmToken.fcmToken)
                await sendNotification(fcmToken.fcmToken, `Đơn hàng đã được đặt`, `Cảm ơn bạn đã ủng hộ, đơn hàng của bạn là #${`${activeOrder._id}`.slice(0, 6)}`, activeOrder._id.toString());
            await notifyAdmins("Đơn hàng mới", "Có đơn hàng mới được đặt");
            
            // Phát socket cho admin/shipper
            const io = req.app.get("io");
            if (io) {
                io.emit("new_order_placed", { orderId: activeOrder._id });
            }

            const responsePayload = {
                order: decryptOrderObject(activeOrder),
                order_item: result,
                serverShippingFee
            };

            if (idempotencyKey) {
                idempotencyStore.set(idempotencyKey, {
                    status: "completed",
                    createdAt: Date.now(),
                    response: responsePayload
                });
            }

            res.status(200).json(responsePayload);
            order = null;
        } catch (error) {
            if (idempotencyKey) {
                idempotencyStore.delete(idempotencyKey);
            }
            res.status(500).json({ err: `${error}` });
        }
    },
    getOrder: async (req, res) => {
        try {
            orders = await Order.find({
                user_id: req.user._id,
                status: { $ne: "init" },
            }).populate("shipper_id", "name phone vehicle vehicle_number pii_envelope");
            const result = await Promise.all(
                orders.map(async (order) => {
                    let tmp = decryptOrderObject(order);
                    let items = await OrderItem.find({
                        order_id: order.id
                    }).populate('food_id', 'name price image_url is_available discount_percent');
                    tmp.items = items;
                    return tmp;
                })
            );
            return res.status(200).json(result);
        } catch (error) {
            console.log(error);
            res.status(404).json(error);
        }
    },
    getOrderDetail: async (req, res) => {
        try {
            const order = await Order.findOne({
                _id: req.params.id,
                status: { $ne: "init" },
            }).select("user_id total_amount payment_method status shipping_address note pii_envelope store_location customer_location shipper_location timeline").populate("shipper_id", "name phone vehicle vehicle_number rating pii_envelope");
            if (!order) {
                return res.status(404).json({ message: "Không tìm thấy đơn hàng" });
            }
            const userDoc = await User.findById(order.user_id).select("name email phone pii_envelope");
            const user = decryptUserObject(userDoc);
            let tmp = decryptOrderObject(order);
            let items = await OrderItem.find({
                order_id: order.id
            }).select("-_id -order_id -__v").populate('food_id', 'name price image_url is_available discount_percent');
            tmp.items = items;
            return res.status(200).json({ user, order: tmp });
        } catch (error) {
            console.log(error);
            res.status(404).json(error);
        }
    },
    confirmOrder: async (req, res) => {
        try {
            const latestStore = await getLatestStoreLocation();
            const order = await Order.findOneAndUpdate(
                {
                    _id: req.params.id
                },
                {
                    status: "confirmed",
                    store_location: latestStore,
                    "timeline.confirmedAt": new Date()
                },
                {
                    new: true,
                    wasJustDelivered: false
                }).populate("shipper_id", "name phone vehicle vehicle_number");

            const fcmToken = await User.findOne({ _id: order.user_id }).select("fcmToken");
            if (fcmToken && fcmToken.fcmToken)
                await sendNotification(fcmToken.fcmToken, `Đơn hàng của bạn đang được chuẩn bị`, `Đơn hàng #${`${order._id}`.slice(0, 6)} của bạn đang được chúng mình chuẩn bị, chờ xíu nhe`, order._id.toString());
            
            // Thông báo socket
            const io = req.app.get("io");
            if (io) {
                io.to(`order_${order._id}`).emit("status_changed", {
                    orderId: order._id,
                    status: "confirmed",
                    timeline: order.timeline
                });
                io.emit("order_ready_for_shipping", { orderId: order._id });
            }

            res.status(200).json(order);
        } catch (error) {
            console.log(error);
            res.status(404).json(error);
        }
    },
    finishOrder: async (req, res) => {
        try {
            const order = await Order.findOneAndUpdate(
                {
                    _id: req.params.id,
                    user_id: req.user._id,
                    status: { $in: ["confirmed", "assigned", "delivering"] }
                },
                // sửa status
                {
                    status: "deliveried"
                },
                {
                    new: true,
                    wasJustDelivered: true
                });
            const fcmToken = await User.findOne({ email: req.user.email }).select("fcmToken");
            if (fcmToken.fcmToken)
                await sendNotification(fcmToken.fcmToken, `Đơn hàng của bạn đã hoàn thành`, `Đơn hàng #${`${order._id}`.slice(0, 6)} của bạn đã được giao, hãy cho chúng mình xin đánh giá mức độ hài lòng của bạn về sản phẩm nhé!`, order._id.toString());
            await notifyAdmins("Đơn hàng hoàn thành", "Khách hàng đã nhận được đơn");
            res.status(200).json(order);
        } catch (error) {
            console.log(error);
            res.status(404).json(error);
        }
    },
    getOrderAdmin: async (req, res) => {
        try {
            orders = await Order.find({
                status: { $ne: "init" },
            })
            .populate("user_id", "name phone email address pii_envelope")
            .populate("shipper_id", "name phone vehicle vehicle_number rating pii_envelope");
            const result = await Promise.all(
                orders.map(async (order) => {
                    let tmp = decryptOrderObject(order);
                    let items = await OrderItem.find({
                        order_id: order.id
                    }).populate('food_id', 'name price image_url is_available discount_percent');
                    tmp.items = items;
                    return tmp;
                })
            );
            return res.status(200).json(result);
        } catch (error) {
            console.log(error);
            res.status(404).json(error);
        }
    },
    getRevenueReport: async (req, res) => {
        try {
            const year = req.query.year ? Number.parseInt(req.query.year) : new Date().getFullYear();
            const result = await RevenueReport.find({ year: year });
            return res.status(200).json(result);
        } catch (error) {
            console.log(error);
            res.status(404).json(error);
        }
    },
    testNotification: async (req, res) => {
        try {
            const fcmToken = await User.findOne({ email: req.params.userid }).select("fcmToken");
            if (fcmToken && fcmToken.fcmToken)
                await sendNotification(fcmToken.fcmToken, `Notification`, `Test notification`);
            res.status(200).json({ success: true });
        } catch (error) {
            console.log(error);
            res.status(404).json(error);
        }
    },
    testNotificationAdmin: async (req, res) => {
        try {
            await notifyAdmins("Notification", "Test notification");
            res.status(200).json({ success: true });
        } catch (error) {
            console.log(error);
            res.status(404).json(error);
        }
    },
    getAvailableOrdersForShipper: async (req, res) => {
        try {
            const availableOrders = await Order.find({
                shipper_id: req.user._id,
                status: "assigned"
            })
            .populate("user_id", "name phone email address pii_envelope")
            .sort({ createdAt: -1, updatedAt: -1 });

            const latestStore = await getLatestStoreLocation();

            const result = await Promise.all(
                availableOrders.map(async (ord) => {
                    let tmp = decryptOrderObject(ord);
                    if (req.user?.role === "shipper" && tmp.user_id?.phone) {
                        tmp.user_id.masked_phone = maskPhoneNumber(tmp.user_id.phone);
                        // Đơn chưa nhận (assigned) -> che SĐT thật để chống thu thập PII
                        tmp.user_id.phone = tmp.user_id.masked_phone;
                    }
                    let items = await OrderItem.find({ order_id: ord._id }).populate('food_id', 'name price image_url');
                    tmp.items = (items || []).filter(Boolean);
                    tmp.store_location = latestStore;
                    return tmp;
                })
            );
            return res.status(200).json(result || []);
        } catch (error) {
            console.error("Lỗi getAvailableOrdersForShipper:", error);
            res.status(500).json({ message: "Lỗi tải đơn hàng cho shipper", error: error.message });
        }
    },

    getShipperOrders: async (req, res) => {
        try {
            const shipperOrders = await Order.find({
                shipper_id: req.user._id,
                status: { $in: ["delivering", "deliveried"] }
            }).populate("user_id", "name phone email address pii_envelope").sort({ updatedAt: -1 });

            const latestStore = await getLatestStoreLocation();

            const result = await Promise.all(
                shipperOrders.map(async (ord) => {
                    let tmp = decryptOrderObject(ord);
                    if (req.user?.role === "shipper" && tmp.user_id?.phone) {
                        tmp.user_id.masked_phone = maskPhoneNumber(tmp.user_id.phone);
                        // Đơn đã giao xong -> ẩn vĩnh viễn SĐT thật của khách
                        if (tmp.status === "deliveried") {
                            tmp.user_id.phone = tmp.user_id.masked_phone;
                        }
                    }
                    let items = await OrderItem.find({ order_id: ord._id }).populate('food_id', 'name price image_url');
                    tmp.items = (items || []).filter(Boolean);
                    tmp.store_location = latestStore;
                    return tmp;
                })
            );
            return res.status(200).json(result);
        } catch (error) {
            console.error("Lỗi getShipperOrders:", error);
            res.status(500).json({ message: "Lỗi tải đơn của shipper", error: error.message });
        }
    },

    acceptOrderShipper: async (req, res) => {
        try {
            const orderId = req.params.id;
            const shipperId = req.user._id;

            const existingOrder = await Order.findById(orderId);
            if (!existingOrder) {
                return res.status(404).json({ message: "Không tìm thấy đơn hàng" });
            }

            if (existingOrder.status !== "assigned" && existingOrder.status !== "delivering") {
                return res.status(400).json({ message: "Đơn hàng này không ở trạng thái sẵn sàng nhận" });
            }

            if (existingOrder.shipper_id && existingOrder.shipper_id.toString() !== shipperId.toString()) {
                return res.status(403).json({ message: "Đơn hàng này được phân công cho tài xế khác" });
            }

            const shipperUserDoc = await User.findById(shipperId).select("name phone vehicle vehicle_number rating image_url pii_envelope");
            const shipperUser = decryptUserObject(shipperUserDoc);
            const latestStore = await getLatestStoreLocation();

            // Cập nhật đơn hàng
            existingOrder.store_location = latestStore;
            existingOrder.shipper_id = shipperId;
            existingOrder.status = "delivering";
            if (!existingOrder.timeline) existingOrder.timeline = {};
            existingOrder.timeline.deliveringAt = new Date();
            
            // Nếu đơn đã có toạ độ shipper_location trong DB thì giữ nguyên; nếu chưa, ưu tiên toạ độ shipperUser hoặc quán
            if (!existingOrder.shipper_location || typeof existingOrder.shipper_location.latitude !== "number") {
                const sLat = (typeof shipperUser?.latitude === "number") ? shipperUser.latitude : (latestStore.latitude || 21.028511);
                const sLng = (typeof shipperUser?.longitude === "number") ? shipperUser.longitude : (latestStore.longitude || 105.854444);
                existingOrder.shipper_location = {
                    latitude: sLat,
                    longitude: sLng,
                    heading: 0,
                    updatedAt: new Date()
                };
            }

            await existingOrder.save();

            // Thông báo FCM cho khách hàng
            const customer = await User.findById(existingOrder.user_id).select("fcmToken");
            if (customer && customer.fcmToken) {
                const shipperName = shipperUser ? shipperUser.name : "Tài xế";
                await sendNotification(
                    customer.fcmToken,
                    "Tài xế đang giao hàng",
                    `${shipperName} đã nhận đơn #${orderId.slice(-6)} và đang trên đường giao đến bạn!`,
                    orderId.toString()
                );
            }

            // Báo cho Admin (Quán ăn) biết tài xế đã nhận đơn đi giao
            await notifyAdmins(
                "Tài xế đã bắt đầu giao đơn",
                `Tài xế ${shipperUser?.name || "nội bộ"} đã xác nhận đơn #${orderId.slice(-6)} và bắt đầu đi giao.`
            );

            // Phát Socket.IO
            const io = req.app.get("io");
            if (io) {
                io.to(`order_${orderId}`).to(orderId).emit("status_changed", {
                    orderId: existingOrder._id,
                    status: "delivering",
                    timeline: existingOrder.timeline,
                    shipper: shipperUser,
                    shipper_location: existingOrder.shipper_location
                });
                io.emit("order_delivering", { orderId: existingOrder._id, shipperId });
            }

            const updatedOrder = await Order.findById(orderId)
                .populate("user_id", "name phone email address")
                .populate("shipper_id", "name phone vehicle vehicle_number rating image_url");

            return res.status(200).json(updatedOrder);
        } catch (error) {
            console.error("Lỗi acceptOrderShipper:", error);
            res.status(500).json({ message: "Không thể nhận đơn", error: error.message });
        }
    },

    updateShipperLocation: async (req, res) => {
        try {
            const orderId = req.params.id;
            const { latitude, longitude, heading, isMocked } = req.body;

            if (isMocked === true) {
                return res.status(403).json({
                    message: "Phát hiện giả lập vị trí (Fake GPS). Hệ thống từ chối cập nhật tọa độ!"
                });
            }

            if (!latitude || !longitude) {
                return res.status(400).json({ message: "Thiếu toạ độ latitude / longitude" });
            }

            const order = await Order.findById(orderId);
            if (!order) {
                return res.status(404).json({ message: "Không tìm thấy đơn hàng" });
            }

            const nextLat = Number(latitude);
            const nextLng = Number(longitude);

            // Chống dịch chuyển bất thường (Teleportation / Fake GPS tốc độ > 180 km/h)
            if (
                order.shipper_location &&
                typeof order.shipper_location.latitude === "number" &&
                order.shipper_location.updatedAt
            ) {
                const distKm = calculateDistanceKm(
                    order.shipper_location.latitude,
                    order.shipper_location.longitude,
                    nextLat,
                    nextLng
                );
                const deltaHours = (Date.now() - new Date(order.shipper_location.updatedAt).getTime()) / 3600000;
                if (deltaHours > 0.0005 && distKm / deltaHours > 180) {
                    return res.status(403).json({
                        message: "Phát hiện tốc độ di chuyển bất thường (nghi vấn Fake GPS)!"
                    });
                }
            }

            order.shipper_location = {
                latitude: nextLat,
                longitude: nextLng,
                heading: Number(heading) || 0,
                updatedAt: new Date()
            };

            await order.save();

            // Phát Socket.IO tức thì cho người theo dõi
            const io = req.app.get("io");
            if (io) {
                io.to(`order_${orderId}`).emit("location_updated", {
                    orderId,
                    latitude: Number(latitude),
                    longitude: Number(longitude),
                    heading: Number(heading) || 0,
                    updatedAt: order.shipper_location.updatedAt
                });
            }

            return res.status(200).json({
                success: true,
                location: order.shipper_location
            });
        } catch (error) {
            console.error("Lỗi updateShipperLocation:", error);
            res.status(500).json({ message: "Không thể cập nhật toạ độ", error: error.message });
        }
    },

    completeOrderShipper: async (req, res) => {
        try {
            const orderId = req.params.id;
            const order = await Order.findById(orderId);
            if (!order) {
                return res.status(404).json({ message: "Không tìm thấy đơn hàng" });
            }

            order.status = "deliveried";
            if (!order.timeline) order.timeline = {};
            order.timeline.deliveredAt = new Date();
            if (req.body.delivery_proof_image) {
                order.delivery_proof_image = req.body.delivery_proof_image;
            }

            await order.save();

            // Cập nhật doanh thu
            const month = order.createdAt.getMonth() + 1;
            const year = order.createdAt.getFullYear();
            await RevenueReport.findOneAndUpdate(
                { month, year },
                {
                    $inc: {
                        total_revenue: order.total_amount,
                        total_orders: 1
                    }
                },
                { upsert: true }
            );

            // Bắn FCM cho khách
            const customer = await User.findById(order.user_id).select("fcmToken");
            if (customer && customer.fcmToken) {
                await sendNotification(
                    customer.fcmToken,
                    "Đơn hàng giao thành công",
                    `Đơn hàng #${order._id.toString().slice(-6)} đã được giao đến bạn. Chúc bạn ngon miệng!`,
                    order._id.toString()
                );
            }

            // Báo cho Admin (Quán ăn) biết đơn đã giao xong
            await notifyAdmins("Đơn hàng giao thành công", `Tài xế đã giao thành công đơn hàng #${order._id.toString().slice(-6)}`);

            // Phát Socket.IO
            const io = req.app.get("io");
            if (io) {
                io.to(`order_${orderId}`).emit("status_changed", {
                    orderId: order._id,
                    status: "deliveried",
                    timeline: order.timeline,
                    delivery_proof_image: order.delivery_proof_image
                });
            }

            return res.status(200).json({ success: true, order });
        } catch (error) {
            console.error("Lỗi completeOrderShipper:", error);
            res.status(500).json({ message: "Lỗi hoàn thành đơn", error: error.message });
        }
    },

    // --- API THEO DÕI ĐƠN HÀNG TRÊN BẢN ĐỒ (CHO KHÁCH HÀNG) ---
    getOrderTracking: async (req, res) => {
        try {
            const orderId = req.params.id;
            const order = await Order.findById(orderId)
                .populate("user_id", "name phone email address pii_envelope")
                .populate("shipper_id", "name phone vehicle vehicle_number rating image_url latitude longitude pii_envelope");

            if (!order) {
                return res.status(404).json({ message: "Không tìm thấy đơn hàng" });
            }

            const decryptedOrder = decryptOrderObject(order);

            const items = await OrderItem.find({ order_id: order._id })
                .populate("food_id", "name price image_url");

            // Lấy thông tin Quán ăn mới nhất từ tài khoản Admin đã đăng ký
            const storeLocation = await getLatestStoreLocation();

            let customerLocation = order.customer_location;
            const isOldDefaultHoanKiem = customerLocation &&
                Math.abs(customerLocation.latitude - 21.028511) < 0.0001 &&
                Math.abs(customerLocation.longitude - 105.854444) < 0.0001;

            if (!customerLocation || !customerLocation.latitude || customerLocation.latitude === 21.0368 || isOldDefaultHoanKiem) {
                if (decryptedOrder.shipping_address) {
                    const cCoords = await geocodeAddress(decryptedOrder.shipping_address, storeLocation);
                    if (Math.abs(cCoords.latitude - 21.028511) > 0.0001 || Math.abs(cCoords.longitude - 105.854444) > 0.0001) {
                        customerLocation = {
                            latitude: cCoords.latitude,
                            longitude: cCoords.longitude
                        };
                        order.customer_location = customerLocation;
                        await order.save();
                    }
                }
            }

            let shipperLocation = order.shipper_location;

            // Ưu tiên cao nhất: Dùng chính xác toạ độ shipper_location đã lưu trong Cơ sở dữ liệu
            if (!shipperLocation || typeof shipperLocation.latitude !== "number" || typeof shipperLocation.longitude !== "number") {
                // Nếu đơn chưa có toạ độ, kiểm tra toạ độ của tài xế đã đăng ký trong User
                if (order.shipper_id && typeof order.shipper_id.latitude === "number" && typeof order.shipper_id.longitude === "number") {
                    shipperLocation = {
                        latitude: order.shipper_id.latitude,
                        longitude: order.shipper_id.longitude,
                        heading: 0,
                        updatedAt: new Date()
                    };
                } else {
                    // Nếu chưa có, mặc định toạ độ quán
                    shipperLocation = {
                        latitude: storeLocation.latitude,
                        longitude: storeLocation.longitude,
                        heading: 0,
                        updatedAt: new Date()
                    };
                }
            }

            return res.status(200).json({
                orderId: order._id,
                _id: order._id,
                status: order.status,
                timeline: order.timeline || { placedAt: order.createdAt },
                storeLocation,
                customerLocation,
                shipperLocation,
                shippingAddress: decryptedOrder.shipping_address,
                note: decryptedOrder.note,
                paymentMethod: order.payment_method,
                totalAmount: order.total_amount,
                items,
                customer: decryptedOrder.user_id,
                shipper: decryptedOrder.shipper_id
                    ? {
                        ...decryptedOrder.shipper_id,
                        isStoreShipper: true,
                        badge: "Shipper của Quán",
                        storeName: storeLocation.name
                    }
                    : null,
                deliveryProofImage: order.delivery_proof_image,
                createdAt: order.createdAt,
                updatedAt: order.updatedAt
            });
        } catch (error) {
            console.error("Lỗi getOrderTracking:", error);
            res.status(500).json({ message: "Lỗi tải dữ liệu tracking", error: error.message });
        }
    },

    // --- QUẢN LÝ SHIPPER CỦA QUÁN (IN-HOUSE SHIPPERS) ---

    // 1. Lấy danh sách toàn bộ shipper nội bộ của quán
    getStoreShippers: async (req, res) => {
        try {
            const shippers = await User.find({
                role: "shipper"
            }).select("name email phone vehicle vehicle_number rating image_url created_at");

            const shippersWithStats = await Promise.all(
                shippers.map(async (sh) => {
                    const activeOrdersCount = await Order.countDocuments({
                        shipper_id: sh._id,
                        status: { $in: ["assigned", "delivering"] }
                    });
                    const completedOrdersCount = await Order.countDocuments({
                        shipper_id: sh._id,
                        status: "deliveried"
                    });
                    return {
                        ...sh.toJSON(),
                        activeOrdersCount,
                        completedOrdersCount,
                        isBusy: activeOrdersCount > 0
                    };
                })
            );
            return res.status(200).json(shippersWithStats);
        } catch (error) {
            console.error("Lỗi getStoreShippers:", error);
            res.status(500).json({ message: "Lỗi tải danh sách shipper của quán", error: error.message });
        }
    },

    // 2. Quán trực tiếp chỉ định/gán đơn cho Shipper của quán
    assignOrderToShipper: async (req, res) => {
        try {
            const { orderId } = req.params;
            const { shipperId } = req.body;

            if (!shipperId) {
                return res.status(400).json({ message: "Vui lòng chọn tài xế của quán" });
            }

            const orderToAssign = await Order.findById(orderId);
            if (!orderToAssign) {
                return res.status(404).json({ message: "Không tìm thấy đơn hàng" });
            }

            const shipper = await User.findById(shipperId);
            if (!shipper) {
                return res.status(404).json({ message: "Không tìm thấy thông tin tài xế này" });
            }

            orderToAssign.shipper_id = shipper._id;
            orderToAssign.status = "assigned";
            if (!orderToAssign.timeline) orderToAssign.timeline = {};
            orderToAssign.timeline.assignedAt = new Date();

            // Khởi tạo vị trí shipper: ưu tiên toạ độ đã có, hoặc toạ độ shipper đã đăng ký, hoặc toạ độ quán
            const latestStore = await getLatestStoreLocation();
            orderToAssign.store_location = latestStore;
            if (!orderToAssign.shipper_location || typeof orderToAssign.shipper_location.latitude !== "number") {
                const sLat = (typeof shipper?.latitude === "number") ? shipper.latitude : (latestStore.latitude || 21.028511);
                const sLng = (typeof shipper?.longitude === "number") ? shipper.longitude : (latestStore.longitude || 105.854444);
                orderToAssign.shipper_location = {
                    latitude: sLat,
                    longitude: sLng,
                    heading: 0,
                    updatedAt: new Date()
                };
            }

            await orderToAssign.save();

            // 1. Gửi FCM notification cho Shipper nhận việc
            if (shipper.fcmToken) {
                await sendNotification(
                    shipper.fcmToken,
                    "Đơn hàng mới được chỉ định!",
                    `Quán vừa giao đơn hàng #${orderId.slice(-6)} cho bạn. Vui lòng mở app xác nhận và nhận món để đi giao!`,
                    orderId.toString()
                );
            }

            // 2. Gửi FCM notification cho khách hàng
            const customer = await User.findById(orderToAssign.user_id).select("fcmToken");
            if (customer && customer.fcmToken) {
                const shipperName = shipper.name || "Tài xế của Quán";
                await sendNotification(
                    customer.fcmToken,
                    "Đã điều tài xế cho đơn hàng",
                    `Đơn hàng #${orderId.slice(-6)} đã được điều cho tài xế ${shipperName}. Quán đang chuẩn bị món để giao!`,
                    orderId.toString()
                );
            }

            // 3. Phát Socket.IO cho cả khách hàng, admin và shipper
            const io = req.app.get("io");
            if (io) {
                const shipperData = {
                    id: shipper._id,
                    name: shipper.name,
                    phone: shipper.phone,
                    vehicle: shipper.vehicle,
                    vehicle_number: shipper.vehicle_number,
                    rating: shipper.rating,
                    isStoreShipper: true,
                    badge: "Shipper của Quán"
                };
                io.to(`order_${orderId}`).to(orderId).emit("status_changed", {
                    orderId,
                    status: "assigned",
                    shipper: shipperData,
                    timeline: orderToAssign.timeline
                });
                io.emit("order_assigned", { orderId, shipperId: shipper._id, order: orderToAssign });
            }

            return res.status(200).json({
                message: `Đã giao đơn hàng cho tài xế ${shipper.name}. Đang chờ tài xế xác nhận nhận đơn.`,
                order: orderToAssign,
                shipper: {
                    name: shipper.name,
                    phone: shipper.phone,
                    vehicle: shipper.vehicle,
                    vehicle_number: shipper.vehicle_number,
                    isStoreShipper: true
                }
            });
        } catch (error) {
            console.error("Lỗi assignOrderToShipper:", error);
            res.status(500).json({ message: "Lỗi phân công đơn hàng", error: error.message });
        }
    },

    // 3. Quán thêm mới nhân viên giao hàng của quán
    createStoreShipper: async (req, res) => {
        try {
            const { name, email, phone, password, vehicle, vehicle_number } = req.body;
            if (!name || !email || !password) {
                return res.status(400).json({ message: "Vui lòng nhập họ tên, email và mật khẩu" });
            }

            const existing = await User.findOne({ email });
            if (existing) {
                return res.status(409).json({ message: "Email này đã được sử dụng" });
            }

            const salt = await bcrypt.genSalt(10);
            const hashed = await bcrypt.hash(password, salt);

            const newShipper = await User.create({
                name: name.trim(),
                email: email.trim().toLowerCase(),
                password: hashed,
                phone: phone ? phone.trim() : "",
                role: "shipper",
                vehicle: vehicle || "Honda Wave Alpha",
                vehicle_number: vehicle_number || "29-X1 567.89",
                rating: 5.0
            });

            return res.status(201).json({
                message: "Thêm nhân viên giao hàng thành công",
                shipper: {
                    id: newShipper._id,
                    name: newShipper.name,
                    email: newShipper.email,
                    phone: newShipper.phone,
                    vehicle: newShipper.vehicle,
                    vehicle_number: newShipper.vehicle_number
                }
            });
        } catch (error) {
            console.error("Lỗi createStoreShipper:", error);
            res.status(500).json({ message: "Lỗi tạo tài khoản shipper", error: error.message });
        }
    }
};
export default cartController;