import express from "express";
import orderController from "../controllers/orderController.js";
import middlewareController from "../controllers/middlewareController.js"
import authController from "../controllers/authController.js";
const router = express.Router();

router.get("/cart",middlewareController.verifyUserAuth,orderController.getCart);
router.post("/cart",middlewareController.verifyUserAuth,orderController.addItem);
router.delete("/cart/:id",middlewareController.verifyUserAuth,orderController.removeItem);
router.patch("/cart/:id",middlewareController.verifyUserAuth,orderController.changeQuantity);
// router.post("/buynow",middlewareController.verifiedToken,cartController.buyNow);
router.post("/checkout",middlewareController.verifyUserAuth,orderController.checkOut);
router.get("/order",middlewareController.verifyUserAuth,orderController.getOrder);
router.get("/order/:id",middlewareController.verifyUserAuth,middlewareController.verifyOrderOwnership,orderController.getOrderDetail);
router.patch("/order/confirm/:id",authController.requestAccessToken,middlewareController.verifyTokenAndAdminAuth,orderController.confirmOrder);
router.patch("/order/finish/:id",authController.requestAccessToken,middlewareController.verifiedToken,middlewareController.verifyOrderOwnership,orderController.finishOrder);
// Admin routes
router.get("/admin/order",middlewareController.verifyAdminAuth,orderController.getOrderAdmin);
router.get("/revenue",authController.requestAccessToken,middlewareController.verifyTokenAndAdminAuth,orderController.getRevenueReport);
router.get("/testnotification/:userid",orderController.testNotification);
router.get("/admin/testnotification",orderController.testNotificationAdmin);
router.get("/admin/shippers", middlewareController.verifyAdminAuth, orderController.getStoreShippers);
router.post("/admin/shippers", middlewareController.verifyAdminAuth, orderController.createStoreShipper);
router.patch("/admin/assign/:orderId", middlewareController.verifyAdminAuth, orderController.assignOrderToShipper);

// Shipper routes
router.get("/shipper/available", middlewareController.verifyShipperAuth, orderController.getAvailableOrdersForShipper);
router.get("/shipper/my-orders", middlewareController.verifyShipperAuth, orderController.getShipperOrders);
router.patch("/shipper/accept/:id", middlewareController.verifyShipperAuth, middlewareController.verifyOrderOwnership, orderController.acceptOrderShipper);
router.patch("/shipper/location/:id", middlewareController.verifyShipperAuth, middlewareController.verifyOrderOwnership, orderController.updateShipperLocation);
router.patch("/shipper/complete/:id", middlewareController.verifyShipperAuth, middlewareController.verifyOrderOwnership, orderController.completeOrderShipper);

// Tracking route (Dành cho khách hàng / shipper / admin sở hữu đơn)
router.get("/order/track/:id", middlewareController.verifyUserAuth, middlewareController.verifyOrderOwnership, orderController.getOrderTracking);

export default router;