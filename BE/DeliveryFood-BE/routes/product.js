import express from "express";
import productController from "../controllers/productController.js";
import middlewareController from "../controllers/middlewareController.js";
import authController from "../controllers/authController.js";
const router = express.Router();
//user
router.get("/all_product",productController.getAll);
router.get("/foods",productController.getFoods);
router.get("/foods/:category",productController.getFoodsByCategory);
router.get("/beverages",productController.getBeverages);
router.get("/product",productController.getProductDetail);
router.get("/search",productController.search);
router.get("/trending",productController.getTrending);
//admin
router.get("/admin/all_product",middlewareController.verifyAdminAuth,productController.getAllAdmin);
router.get("/admin/search",middlewareController.verifyAdminAuth,productController.searchAdmin);
router.get("/admin/product",middlewareController.verifyAdminAuth,productController.getProductDetailAdmin);
router.post("/add",authController.requestAccessToken,middlewareController.verifyTokenAndAdminAuth,productController.addProduct);
router.patch("/update/:id",authController.requestAccessToken,middlewareController.verifyTokenAndAdminAuth,productController.updateProduct);
router.delete("/product/:id",authController.requestAccessToken,middlewareController.verifyTokenAndAdminAuth,productController.deleteProduct);
export default router;