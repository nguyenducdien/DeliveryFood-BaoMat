package com.deliveryfood.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class MyFirebaseMessagingService : FirebaseMessagingService() {

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        super.onMessageReceived(remoteMessage)

        val title = remoteMessage.data["title"]
            ?: remoteMessage.notification?.title
            ?: "Delivery Food"
        val body = remoteMessage.data["body"]
            ?: remoteMessage.notification?.body
            ?: "Bạn có thông báo mới"

        showNotification(title, body, remoteMessage.data)
    }

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        Log.d("FCM", "New Token: $token")
    }

    private fun showNotification(title: String, message: String, data: Map<String, String>) {
        val channelId = "fcm_user_default_channel"
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        // Đảm bảo notification channel tồn tại trên Android 8.0+
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                channelId,
                "Thông báo đơn hàng",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Kênh thông báo trạng thái đơn hàng"
                enableVibration(true)
                enableLights(true)
                setShowBadge(true)
            }
            manager.createNotificationChannel(channel)
        }

        // Tạo Deep Link URL: deliveryfood://order_history hoặc deliveryfood://order/ID
        val orderId = data["orderId"] ?: data["order_id"] ?: ""
        val deepLinkUri = if (orderId.isNotBlank()) {
            Uri.parse("deliveryfood://order_history?orderId=$orderId")
        } else {
            Uri.parse("deliveryfood://order_history")
        }

        // Intent sử dụng deep link scheme deliveryfood://
        val intent = Intent(Intent.ACTION_VIEW, deepLinkUri).apply {
            `package` = packageName
            addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            for ((key, value) in data) {
                putExtra(key, value)
            }
            putExtra("title", title)
            putExtra("body", message)
            putExtra("from_notification", true)
        }

        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }

        val notificationId = (System.currentTimeMillis() % 100000).toInt()
        val pendingIntent = PendingIntent.getActivity(
            this,
            notificationId,
            intent,
            flags
        )

        val notification = NotificationCompat.Builder(this, channelId)
            .setContentTitle(title)
            .setContentText(message)
            .setStyle(NotificationCompat.BigTextStyle().bigText(message))
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentIntent(pendingIntent)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .build()

        manager.notify(notificationId, notification)
    }
}