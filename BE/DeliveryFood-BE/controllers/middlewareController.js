import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import Order from "../models/Order.js";
import User from "../models/User.js";

/**
 * Xác minh JWT (từ chối alg: none) và đọc quyền + tokenVersion HIỆN HÀNH từ CSDL (Slide 27 & 74-80 KMA).
 * Đảm bảo: nếu user bị thu hồi quyền hoặc đăng xuất giữa phiên, access_token cũ bị chặn ngay lập tức.
 */
async function verifyJwtAndLoadLiveUser(token, secretKey) {
    const decoded = jwt.verify(token, secretKey, { algorithms: ["HS256"] });
    if (!decoded || !decoded._id) {
        const err = new Error("Token không hợp lệ");
        err.statusCode = 401;
        throw err;
    }

    const dbUser = await User.findById(decoded._id).select("_id email role tokenVersion");
    if (!dbUser) {
        const err = new Error("Tài khoản không còn tồn tại");
        err.statusCode = 401;
        throw err;
    }

    if ((dbUser.tokenVersion || 0) !== (decoded.tokenVersion || 0)) {
        const err = new Error("Phiên đăng nhập đã bị thu hồi, vui lòng đăng nhập lại!");
        err.statusCode = 401;
        throw err;
    }

    return {
        _id: dbUser._id,
        email: dbUser.email,
        role: dbUser.role || "user",
        tokenVersion: dbUser.tokenVersion || 0,
        isAdmin: dbUser.role === "admin",
        isShipper: dbUser.role === "shipper"
    };
}

const middlewareController = {
    verifiedToken: async (req, res, next) => {
        const authHeader = req.headers.authorization;
        const token = req.access_token || (authHeader && authHeader.split(" ")[1]);

        if (!token) {
            return res.status(401).json("You're not authenticated");
        }
        try {
            req.user = await verifyJwtAndLoadLiveUser(token, process.env.JWT_ACCESS_KEY);
            return next();
        } catch (err) {
            return res.status(err.statusCode || 403).json({ message: err.message || "Token is not valid" });
        }
    },

    verifyUserAuth: async (req, res, next) => {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({ message: "Bạn chưa đăng nhập" });
        }
        const token = authHeader.split(" ")[1];

        try {
            // 1. Ưu tiên xác thực bằng Access Token + đối chiếu quyền hiện hành trong DB
            req.user = await verifyJwtAndLoadLiveUser(token, process.env.JWT_ACCESS_KEY);
            return next();
        } catch (accessErr) {
            if (accessErr.statusCode === 401) {
                return res.status(401).json({ message: accessErr.message });
            }
            // 2. Dự phòng tương thích Refresh Token + đối chiếu quyền hiện hành trong DB
            try {
                req.user = await verifyJwtAndLoadLiveUser(token, process.env.JWT_REFRESH_KEY);
                return next();
            } catch (refreshErr) {
                return res.status(401).json({ message: refreshErr.message || "Token đã hết hạn hoặc không hợp lệ" });
            }
        }
    },

    verifyAdminAuth: async (req, res, next) => {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({ message: "Bạn chưa đăng nhập" });
        }
        const token = authHeader.split(" ")[1];

        let liveUser = null;
        try {
            liveUser = await verifyJwtAndLoadLiveUser(token, process.env.JWT_ACCESS_KEY);
        } catch (err) {
            if (err.statusCode === 401) {
                return res.status(401).json({ message: err.message });
            }
            try {
                liveUser = await verifyJwtAndLoadLiveUser(token, process.env.JWT_REFRESH_KEY);
            } catch (err2) {
                return res.status(401).json({ message: err2.message || "Token đã hết hạn hoặc không hợp lệ" });
            }
        }

        if (liveUser.role !== "admin") {
            return res.status(403).json({ message: "Bạn không có quyền Quản trị viên (Admin)" });
        }
        req.user = liveUser;
        return next();
    },

    verifyShipperAuth: async (req, res, next) => {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({ message: "Bạn chưa đăng nhập" });
        }
        const token = authHeader.split(" ")[1];

        let liveUser = null;
        try {
            liveUser = await verifyJwtAndLoadLiveUser(token, process.env.JWT_ACCESS_KEY);
        } catch (err) {
            if (err.statusCode === 401) {
                return res.status(401).json({ message: err.message });
            }
            try {
                liveUser = await verifyJwtAndLoadLiveUser(token, process.env.JWT_REFRESH_KEY);
            } catch (err2) {
                return res.status(401).json({ message: err2.message || "Token đã hết hạn hoặc không hợp lệ" });
            }
        }

        if (liveUser.role !== "shipper" && liveUser.role !== "admin") {
            return res.status(403).json({ message: "Bạn không có quyền Shipper hoặc Admin" });
        }
        req.user = liveUser;
        return next();
    },

    verifyTokenAndAdminAuth: async (req, res, next) => {
        const authHeader = req.headers.authorization;
        const token = req.access_token || (authHeader && authHeader.split(" ")[1]);

        if (!token) {
            return res.status(401).json("You're not authenticated");
        }
        try {
            const liveUser = await verifyJwtAndLoadLiveUser(token, process.env.JWT_ACCESS_KEY);
            if (liveUser.role !== "admin") {
                return res.status(403).json("You're not Admin");
            }
            req.user = liveUser;
            return next();
        } catch (err) {
            return res.status(err.statusCode || 403).json({ message: err.message || "Token is not valid" });
        }
    },

    /**
     * Chống lỗ hổng BOLA / IDOR (OWASP API1:2023):
     * Kiểm tra quyền sở hữu đối tượng đơn hàng (Customer sở hữu, Shipper được phân công, hoặc Admin).
     */
    verifyOrderOwnership: async (req, res, next) => {
        try {
            const orderId = req.params.id || req.params.orderId;
            if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
                return res.status(400).json({ message: "Mã đơn hàng không hợp lệ" });
            }

            if (!req.user || !req.user._id) {
                return res.status(401).json({ message: "Bạn chưa đăng nhập" });
            }

            if (req.user.role === "admin") {
                return next();
            }

            const order = await Order.findById(orderId).select("user_id shipper_id");
            if (!order) {
                return res.status(404).json({ message: "Không tìm thấy đơn hàng" });
            }

            const currentUserId = String(req.user._id);
            const isCustomerOwner = order.user_id && String(order.user_id) === currentUserId;
            const isAssignedShipper = order.shipper_id && String(order.shipper_id) === currentUserId;

            if (!isCustomerOwner && !isAssignedShipper) {
                return res.status(403).json({
                    message: "Bạn không có quyền truy cập đơn hàng này!"
                });
            }

            return next();
        } catch (error) {
            console.error("Lỗi kiểm tra quyền sở hữu đơn hàng (BOLA):", error);
            return res.status(500).json({ message: "Lỗi kiểm tra quyền truy cập đơn hàng" });
        }
    },

    /**
     * Chống lỗ hổng BOLA / IDOR trên tài nguyên User (/auth/update/:id):
     * Chỉ chính chủ tài khoản hoặc Admin mới được phép sửa thông tin tài khoản.
     */
    verifyUserOwnership: (req, res, next) => {
        if (!req.user || !req.user._id) {
            return res.status(401).json({ message: "Bạn chưa đăng nhập" });
        }
        if (req.user.role === "admin" || String(req.user._id) === String(req.params.id)) {
            return next();
        }
        return res.status(403).json({
            message: "Bạn không có quyền chỉnh sửa tài khoản của người khác!"
        });
    }
};

export default middlewareController;