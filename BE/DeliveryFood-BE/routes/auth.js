import authController from "../controllers/authController.js";

import express from "express";
import middlewareController from "../controllers/middlewareController.js";
import { loginRateLimiter } from "../middlewares/security.js";
const router = express.Router();

router.post("/register",authController.registerUser);
router.post("/login",loginRateLimiter,authController.loginUser);
router.post("/login_admin",loginRateLimiter,authController.loginAdmin);
router.post("/refresh", authController.refreshToken);
router.post("/refresh_token", authController.refreshToken);
router.get("/logout",middlewareController.verifyUserAuth,authController.logout);
router.get("/request_token",authController.requestAccessToken);
router.get("/me",authController.getMe);
router.patch("/update/:id",middlewareController.verifyUserAuth,middlewareController.verifyUserOwnership,authController.updateUserData);
router.post("/seed_shipper", authController.seedShipper);
export default router;