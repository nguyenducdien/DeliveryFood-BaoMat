import express from "express";
import favouriteController from "../controllers/favouriteController.js";
import middlewareController from "../controllers/middlewareController.js";
const router = express.Router();

router.get("/favourite", middlewareController.verifyUserAuth, favouriteController.getAll);
router.post("/favourite/:id", middlewareController.verifyUserAuth, favouriteController.addFavourite);
router.delete("/favourite/:id", middlewareController.verifyUserAuth, favouriteController.deleteFavourite);
export default router;