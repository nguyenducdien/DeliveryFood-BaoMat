import express from "express";
import { upload } from "../config/cloudinary.js";
import { uploadImage } from "../controllers/uploadImageController.js";

const router = express.Router();


router.post("/", upload.single("image"), uploadImage);

export default router;
