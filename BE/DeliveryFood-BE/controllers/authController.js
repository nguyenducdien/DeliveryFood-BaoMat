import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import { geocodeAddress } from "../utils/geocoding.js";
import { encryptUserFields, decryptUserObject } from "../utils/cryptoEnvelope.js";
const authController = {
    registerUser: async (req, res) => {
        try {

            const user = await User.findOne({ email: req.body.email });
            if (user) {
                return res.status(409).json({ message: "username đã được sử dụng" });
            }

            const salt = await bcrypt.genSalt(10);
            const hashed = await bcrypt.hash(req.body.password, salt);


            const fullName = req.body.name || `${req.body.firstName || ''} ${req.body.lastName || ''}`.trim();
            const newUserId = new mongoose.Types.ObjectId();
            const encryptedPii = encryptUserFields(newUserId, {
                phone: req.body.phone || "",
                address: req.body.address || ""
            });

            const newUser = await User.create({
                _id: newUserId,
                name: fullName,
                email: req.body.email,
                phone: encryptedPii.phone,
                address: encryptedPii.address,
                pii_envelope: encryptedPii.pii_envelope,
                password: hashed
            });

            console.log("Đăng ký thành công cho:", newUser.email);
            return res.status(200).json(decryptUserObject(newUser));

        } catch (error) {
            console.error("Lỗi đăng ký:", error);
            return res.status(500).json({
                message: "Lỗi server nội bộ",
                error: error.message
            });
        }
    },
    generateAccessToken: (user) => {
        const role = user.role || (user.isAdmin ? 'admin' : (user.isShipper ? 'shipper' : 'user'));
        return jwt.sign({
            _id: user._id,
            email: user.email,
            role: role,
            isAdmin: role === 'admin',
            isShipper: role === 'shipper',
            tokenVersion: user.tokenVersion || 0
        }, process.env.JWT_ACCESS_KEY,
            { expiresIn: "15m" }); // Chuẩn bảo mật: Access Token sống 15 phút
    },
    generateRefreshToken: (user) => {
        const role = user.role || (user.isAdmin ? 'admin' : (user.isShipper ? 'shipper' : 'user'));
        return jwt.sign({
            _id: user._id,
            email: user.email,
            role: role,
            isAdmin: role === 'admin',
            isShipper: role === 'shipper',
            tokenVersion: user.tokenVersion || 0
        }, process.env.JWT_REFRESH_KEY,
            { expiresIn: "30d" }); // Refresh Token sống 30 ngày
    },
    loginUser: async (req, res) => {
        try {
            const email = (req.body.email || "").trim();
            const user = await User.findOne({ email: { $regex: new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, "i") } });
            if (!user) {
                return res.status(409).json({ message: "Tài khoản không tồn tại" });
            }
            const validPassword = await bcrypt.compare(
                req.body.password,
                user.password
            );
            if (!validPassword) {
                return res.status(404).json({ message: "Tài khoản hoặc mật khẩu không đúng" });
            }

            // Chặn Quản trị viên (Admin) và Tài xế (Shipper) đăng nhập vào ứng dụng người dùng thường
            if (user.role === 'admin' || user.role === 'shipper') {
                return res.status(403).json({
                    message: "Tài khoản Quản trị viên / Tài xế không thể đăng nhập vào ứng dụng khách hàng. Vui lòng đăng nhập trên ứng dụng Quản lý!"
                });
            }

            const access_token = authController.generateAccessToken(user);
            const refresh_token = authController.generateRefreshToken(user);
            res.cookie('refreshToken', refresh_token, {
                httpOnly: true,
                secure: false,
                sameSite: 'Lax',
                maxAge: 24 * 60 * 60 * 1000 * 200
            });
            const userEmail = user.email;
            if (req.body.fcmToken) {
                user.fcmToken = req.body.fcmToken;
                await user.save();
            }
            const userRole = user.role || 'user';
            const decryptedUser = decryptUserObject(user);
            return res.status(200).json({
                email: userEmail,
                access_token,
                refresh_token,
                role: userRole,
                name: decryptedUser.name,
                phone: decryptedUser.phone
            });
        } catch (error) {
            res.status(500).json(error);
        }
    },
    loginAdmin: async (req, res) => {
        try {
            const user = await User.findOne({ email: req.body.email });
            if (!user) {
                return res.status(409).json({ message: "Tài khoản không tồn tại!" });
            }
            const validPassword = await bcrypt.compare(
                req.body.password,
                user.password
            );
            if (!validPassword) {
                return res.status(404).json({ message: "Mật khẩu không chính xác!" });
            }

            const userRole = user.role || 'user';
            const requestedRole = req.body.role; // 'admin' | 'shipper' | undefined

            if (requestedRole === 'admin' && userRole !== 'admin') {
                return res.status(403).json({ message: "Tài khoản này không có quyền Quản trị viên (Admin)!" });
            }

            if (requestedRole === 'shipper' && userRole !== 'shipper' && userRole !== 'admin') {
                return res.status(403).json({ message: "Tài khoản này không có quyền Tài xế (Shipper)!" });
            }

            if (userRole !== 'admin' && userRole !== 'shipper') {
                return res.status(403).json({ message: "Bạn không có quyền truy cập hệ thống quản trị / giao hàng!" });
            }

            // Xác định role thực tế
            const finalRole = requestedRole || userRole;

            const access_token = authController.generateAccessToken(user);
            const refresh_token = authController.generateRefreshToken(user);
            res.cookie('refreshToken', refresh_token, {
                httpOnly: true,
                secure: false,
                sameSite: 'Lax',
                maxAge: 24 * 60 * 60 * 1000 * 200
            });

            if (req.body.fcmToken) {
                user.fcmToken = req.body.fcmToken;
                await user.save();
            }

            const decryptedAdmin = decryptUserObject(user);
            return res.status(200).json({
                email: user.email,
                name: decryptedAdmin.name,
                phone: decryptedAdmin.phone,
                role: finalRole,
                vehicle: user.vehicle || "Honda Wave Alpha",
                vehicle_number: user.vehicle_number || "29-X1 567.89",
                rating: user.rating || 4.9,
                access_token,
                refresh_token
            });
        } catch (error) {
            res.status(500).json(error);
        }
    },
    seedShipper: async (req, res) => {
        try {
            let shipper = await User.findOne({ email: "shipper@gmail.com" });
            if (!shipper) {
                const salt = await bcrypt.genSalt(10);
                const hashed = await bcrypt.hash("123456", salt);
                shipper = await User.create({
                    name: "Nguyễn Văn Shipper",
                    email: "shipper@gmail.com",
                    password: hashed,
                    phone: "0987654321",
                    address: "Hà Nội",
                    role: "shipper",
                    vehicle: "Honda Wave Alpha",
                    vehicle_number: "29-X1 567.89",
                    rating: 4.9
                });
                return res.status(200).json({ message: "Tạo tài khoản shipper mẫu thành công!", shipper });
            }
            // Đảm bảo role là shipper
            shipper.role = "shipper";
            if (!shipper.vehicle) shipper.vehicle = "Honda Wave Alpha";
            if (!shipper.vehicle_number) shipper.vehicle_number = "29-X1 567.89";
            await shipper.save();
            return res.status(200).json({ message: "Tài khoản shipper mẫu đã sẵn sàng!", shipper });
        } catch (err) {
            res.status(500).json(err);
        }
    },
    // API làm mới Access Token độc lập chuẩn bảo mật OAuth2/JWT
    refreshToken: async (req, res) => {
        try {
            const authHeader = req.headers.authorization;
            const tokenFromHeader = authHeader && authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
            const refreshToken = req.body?.refreshToken || tokenFromHeader || req.cookies?.refreshToken;

            if (!refreshToken) {
                return res.status(401).json({ message: "Không tìm thấy Refresh Token hợp lệ" });
            }

            jwt.verify(refreshToken, process.env.JWT_REFRESH_KEY, async (err, decoded) => {
                if (err || !decoded) {
                    return res.status(403).json({ message: "Refresh Token không hợp lệ hoặc đã hết hạn" });
                }
                const dbUser = await User.findById(decoded._id).select("tokenVersion email role");
                if (!dbUser || (dbUser.tokenVersion || 0) !== (decoded.tokenVersion || 0)) {
                    return res.status(403).json({ message: "Phiên đăng nhập đã bị thu hồi, vui lòng đăng nhập lại" });
                }
                const newAccessToken = authController.generateAccessToken(dbUser);
                return res.status(200).json({
                    access_token: newAccessToken,
                    refresh_token: refreshToken
                });
            });
        } catch (error) {
            console.error("Refresh token error:", error);
            res.status(500).json({ message: "Lỗi xử lý làm mới token", error: error.message });
        }
    },
    requestAccessToken: async (req, res, next) => {
        try {
            const refreshToken = req.headers.authorization.split(" ")[1];
            if (!refreshToken) {
                return res.status(401).json("You're not authenticated");
            }
            jwt.verify(refreshToken, process.env.JWT_REFRESH_KEY, (err, user) => {
                if (err) {
                    console.log(err);
                }
                const newAccessToken = authController.generateAccessToken(user);
                req.access_token = newAccessToken;
                next();
            });
        } catch (error) {
            console.log(error);
            res.status(500).json(error);
        }
    },
    logout: async (req, res) => {
        try {
            res.clearCookie('refreshToken', {
                httpOnly: true,
                secure: false,
                sameSite: 'Lax'
            });
            await User.findByIdAndUpdate(req.user._id, {
                $set: { fcmToken: "" },
                $inc: { tokenVersion: 1 }
            });
            return res.status(200).json("Logout !");
        } catch (error) {
            res.status(500).json(error);
        }
    },
    getMe: async (req, res) => {
        const token = req.headers.authorization.split(" ")[1];
        if (!token) return res.status(401).json({ message: 'Chưa đăng nhập' });
        try {
            const user = jwt.verify(token, process.env.JWT_REFRESH_KEY);
            const userData = await User.findOne({ email: user.email }).select('-password -__v -created_at');
            return res.status(200).json(decryptUserObject(userData));
        } catch (err) {
            return res.status(403).json({ message: 'Token không hợp lệ' });
        }
    },
    updateUserData: async (req, res) => {
        try {
            console.log("updateUserData for ID:", req.params.id);

            // Chống lỗ hổng Phân quyền Cấp Thuộc tính (BOPLA / Mass Assignment - OWASP API3:2023, Slide 62-73 KMA)
            const ALLOWED_PROFILE_FIELDS = new Set([
                "name", "phone", "address", "image_url", "latitude", "longitude",
                "fcmToken", "platform", "vehicle", "vehicle_number"
            ]);
            const incomingKeys = Object.keys(req.body || {});
            const disallowedKeys = incomingKeys.filter((key) => !ALLOWED_PROFILE_FIELDS.has(key));

            if (disallowedKeys.length > 0 && req.user?.role !== "admin") {
                return res.status(403).json({
                    message: `Truy cập bị từ chối (API3/BOPLA): Không được phép chỉnh sửa trường nhạy cảm [${disallowedKeys.join(", ")}]!`
                });
            }

            const updatePayload = {};
            for (const key of incomingKeys) {
                if (ALLOWED_PROFILE_FIELDS.has(key) || req.user?.role === "admin") {
                    updatePayload[key] = req.body[key];
                }
            }

            // Chỉ Shipper hoặc Admin mới được cập nhật thông tin phương tiện
            if (req.user?.role === "user" && (updatePayload.vehicle !== undefined || updatePayload.vehicle_number !== undefined)) {
                return res.status(403).json({
                    message: "Truy cập bị từ chối: Khách hàng không được phép chỉnh sửa thông tin phương tiện giao hàng!"
                });
            }

            // Nếu có cập nhật phone hoặc address -> mã hóa lại cả gói PII bằng AEAD AES-256-GCM
            if (req.body.phone !== undefined || req.body.address !== undefined) {
                const existingUser = await User.findById(req.params.id);
                const existingDecrypted = decryptUserObject(existingUser) || {};
                const nextPhone = req.body.phone !== undefined ? req.body.phone : existingDecrypted.phone;
                const nextAddress = req.body.address !== undefined ? req.body.address : existingDecrypted.address;
                const encryptedPii = encryptUserFields(req.params.id, {
                    phone: nextPhone,
                    address: nextAddress
                });
                updatePayload.phone = encryptedPii.phone;
                updatePayload.address = encryptedPii.address;
                updatePayload.pii_envelope = encryptedPii.pii_envelope;
            }

            // Nếu client truyền toạ độ trực tiếp từ bản đồ thì dùng luôn, ngược lại mới geocode từ địa chỉ
            if (req.body.latitude && req.body.longitude) {
                updatePayload.latitude = Number(req.body.latitude);
                updatePayload.longitude = Number(req.body.longitude);
            } else if (req.body.address && req.body.address.trim()) {
                const coords = await geocodeAddress(req.body.address);
                updatePayload.latitude = coords.latitude;
                updatePayload.longitude = coords.longitude;
            }

            const newUserData = await User.findOneAndUpdate(
                { _id: req.params.id },
                { $set: updatePayload },
                { new: true }).select('-password -__v -created_at');
            return res.status(200).json(decryptUserObject(newUserData));
        } catch (error) {
            res.status(500).json(error);
        }
    }
}
export default authController;