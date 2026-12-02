import admin from "../config/firebase.js";
import User from "../models/User.js";

export const sendNotification = async (fcmToken, title, body, data = {}) => {
  let customData = {};
  if (typeof data === "string") {
    customData = { orderId: data, type: "order" };
  } else if (data && typeof data === "object") {
    customData = { ...data };
  }

  const message = {
    token: fcmToken,
    android: {
      priority: "HIGH",
    },
    data: {
      title: String(title || ""),
      body: String(body || ""),
      type: String(customData.type || "order"),
      ...Object.fromEntries(
        Object.entries(customData).map(([k, v]) => [k, String(v ?? "")])
      ),
    },
  };

  try {
    const response = await admin.messaging().send(message);
    console.log("Notification sent:", response);
  } catch (error) {
    console.error("Error sending notification:", error);
  }
};

export const notifyAdmins = async (title, body, data = {}) => {
  const admins = await User.find({ role: "admin", fcmToken: { $exists: true, $ne: null } });
  const tokens = admins.map(u => u.fcmToken);
  if (tokens.length > 0) {
    let customData = {};
    if (typeof data === "string") {
      customData = { orderId: data, type: "order" };
    } else if (data && typeof data === "object") {
      customData = { ...data };
    }

    const message = {
      tokens: tokens,
      android: {
        priority: "HIGH",
      },
      data: {
        title: String(title || ""),
        body: String(body || ""),
        type: String(customData.type || "order"),
        ...Object.fromEntries(
          Object.entries(customData).map(([k, v]) => [k, String(v ?? "")])
        ),
      },
    };
    try {
      const response = await admin.messaging().sendEachForMulticast(message);
      console.log(response);
      response.responses.forEach((res, index) => {
        if (!res.success) {
          console.log(`Token lỗi: ${tokens[index]}`);
          console.log("Error:", res.error.code, res.error.message);
        }
      });
      console.log("Gửi thành công:", response.successCount, "token");
    } catch (error) {
      console.log("Thất bại:", error);
    }
  }
};



