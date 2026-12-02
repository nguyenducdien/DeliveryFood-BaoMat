import express from "express";
import {
  createEvent,
  updateEvent,
  deleteEvent,
  getAllEvents,
  getActiveEvents,
  getEventById,
  getEventProducts
} from "../controllers/eventController.js";
import middlewareController from "../controllers/middlewareController.js";
import authController from "../controllers/authController.js";

const router = express.Router();

// Admin routes
router.post("/", authController.requestAccessToken, middlewareController.verifyTokenAndAdminAuth, createEvent);
router.put("/:id", authController.requestAccessToken, middlewareController.verifyTokenAndAdminAuth, updateEvent);
router.delete("/:id", authController.requestAccessToken, middlewareController.verifyTokenAndAdminAuth, deleteEvent);
router.get("/all", middlewareController.verifyAdminAuth, getAllEvents);

// Customer routes
router.get("/active", getActiveEvents);
router.get("/detail/:id", getEventById);
router.get("/:id/products", getEventProducts);

export default router;
