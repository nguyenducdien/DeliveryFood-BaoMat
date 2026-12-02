import express from "express";
import reviewController from "../controllers/reviewController.js";
import middlewareController from "../controllers/middlewareController.js";
import authController from "../controllers/authController.js";
const router = express.Router();

router.get("/review/:id", reviewController.getAll);
router.post("/review/:id",authController.requestAccessToken, middlewareController.verifiedToken, reviewController.addReview);
router.patch("/review/:id",authController.requestAccessToken, middlewareController.verifiedToken, reviewController.updateReview);
router.delete("/review/:id",authController.requestAccessToken, middlewareController.verifiedToken, reviewController.deleteReview);
export default router;