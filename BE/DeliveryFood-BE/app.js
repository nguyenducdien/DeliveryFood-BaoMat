import express from "express";
import http from "http";
import { Server } from "socket.io";
import Order from "./models/Order.js";
import bodyParser from "body-parser";
import cors from "cors";
import authRoute from './routes/auth.js';
import productRoute from "./routes/product.js";
import orderRoute from "./routes/order.js";
import favouriteRoute from "./routes/favourite.js";
import reviewRoute from "./routes/review.js";
import uploadRouter from "./routes/uploadImage.js";
import cookieParser from "cookie-parser";
import connectDB from "./config/db.js";
import eventRoute from "./routes/eventRoutes.js";
import startEventCronJobs from "./utils/cronJobs.js";
import { securityHeaders, sanitizeNoSql, apiRateLimiter } from "./middlewares/security.js";

const app = express();
app.disable("x-powered-by");
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PATCH"]
  }
});

// Lưu io vào app để các controller có thể truy cập qua req.app.get('io')
app.set("io", io);

// Xử lý kết nối Socket.IO
io.on("connection", (socket) => {
  console.log("Socket client connected:", socket.id);

  // Tham gia phòng theo dõi đơn hàng cụ thể
  socket.on("join_order", (orderId) => {
    socket.join(`order_${orderId}`);
    console.log(`Socket ${socket.id} joined room order_${orderId}`);
  });

  // Rời phòng
  socket.on("leave_order", (orderId) => {
    socket.leave(`order_${orderId}`);
    console.log(`Socket ${socket.id} left room order_${orderId}`);
  });

  // Shipper gửi toạ độ trực tiếp qua socket
  socket.on("shipper_location", async ({ orderId, latitude, longitude, heading }) => {
    io.to(`order_${orderId}`).emit("location_updated", {
      orderId,
      latitude,
      longitude,
      heading,
      updatedAt: new Date()
    });

    // Cập nhật toạ độ vào Database (chạy ngầm)
    try {
      if (orderId) {
        await Order.findByIdAndUpdate(orderId, {
          shipper_location: {
            latitude,
            longitude,
            heading,
            updatedAt: new Date()
          }
        });
      }
    } catch (err) {
      console.log("Lỗi cập nhật toạ độ qua socket:", err);
    }
  });

  socket.on("disconnect", () => {
    console.log("Socket client disconnected:", socket.id);
  });
});

app.use(securityHeaders);
app.use(apiRateLimiter);
app.use(bodyParser.urlencoded({ extended: true }));
app.use(cors({
  origin: '*',
  credentials: true
}));
app.use(cookieParser()); 
app.use(express.json());
app.use(sanitizeNoSql);
const port = process.env.PORT || 4000;
connectDB();
//routes
app.use("/auth",authRoute);
app.use("/",productRoute);
app.use("/",orderRoute);
app.use("/",favouriteRoute);
app.use("/",reviewRoute);
app.use("/events", eventRoute);

// Initialize Cron Jobs
startEventCronJobs();

//api upload Image
app.use("/api/upload", uploadRouter);

server.listen(port,'0.0.0.0', () => {
  console.log(`API & Socket.IO server is running at http://localhost:${port}`);
});