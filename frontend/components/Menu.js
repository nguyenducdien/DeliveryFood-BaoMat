import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Switch,
  ScrollView,
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../global/styles';

export default function Menu({ visible, onClose, navigation }) {
  const { t } = useTranslation();
  const { userInfo, logout } = useAuth();
  const [userData, setUserData] = useState({
    name: t('menu.default_name', 'Tên người dùng'),
    email: 'email@example.com'
  });

  useEffect(() => {
    if (userInfo) {
      const fullName = userInfo.firstName && userInfo.lastName 
        ? `${userInfo.lastName} ${userInfo.firstName}`.trim()
        : userInfo.name || t('menu.default_name', 'Tên người dùng');
      
      setUserData({
        name: fullName,
        email: userInfo.email || 'email@example.com'
      });
    }
  }, [userInfo, t]);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [faceIdEnabled, setFaceIdEnabled] = useState(true);

  const menuItems = [
    { key: 'profile', label: t('menu.profile_info', 'Thông tin cá nhân') },
    { key: 'orders', label: t('menu.my_orders', 'Đơn hàng của tôi') },
    { key: 'promo', label: t('menu.promotions', 'Mã khuyến mãi') },
    { key: 'guide', label: t('menu.guide', 'Hướng dẫn') },
  ];

  const renderArrowItem = (item, index) => (
    <TouchableOpacity key={index} style={styles.menuRow} activeOpacity={0.7}>
      <Text style={styles.menuText}>{item.label}</Text>
      <Text style={styles.arrow}>{'>'}</Text>
    </TouchableOpacity>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableWithoutFeedback>
          <SafeAreaView style={styles.container}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
            >
              <View style={styles.profileSection}>
                <Image
                  source={{ uri: 'https://i.pravatar.cc/150?img=12' }}
                  style={styles.avatar}
                />
                <View>
                  <Text style={styles.profileName}>{userData.name}</Text>
                  <Text style={styles.profileEmail}>{userData.email}</Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.menuSection}>
                {menuItems.map(renderArrowItem)}
              </View>

              <View style={styles.divider} />

              <View style={styles.switchRow}>
                <Text style={styles.menuText}>{t('menu.notifications', 'Thông báo')}</Text>
                <Switch
                  value={notificationsEnabled}
                  onValueChange={setNotificationsEnabled}
                  trackColor={{ false: colors.grey5, true: colors.buttons }}
                  thumbColor="white"
                />
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.menuText}>{t('menu.face_id', 'Face ID')}</Text>
                <Switch
                  value={faceIdEnabled}
                  onValueChange={setFaceIdEnabled}
                  trackColor={{ false: colors.grey5, true: colors.buttons }}
                  thumbColor="white"
                />
              </View>

              <View style={styles.menuRowNoBorder}>
                <Text style={styles.menuText}>{t('menu.support', 'Trung tâm hỗ trợ')}</Text>
              </View>

              <TouchableOpacity 
                style={styles.signOutRow} 
                activeOpacity={0.7}
                onPress={async () => {
                  try {
                    onClose();
                    await logout();
                    if (navigation.canGoBack()) {
                      navigation.popToTop();
                    }
                    // Navigate to SignInScreen
                    navigation.navigate('SignIn');
                  } catch (error) {
                    console.error('Logout error:', error);
                  }
                }}
              >
                <Text style={styles.signOutText}>{t('menu.logout', 'Đăng xuất')}</Text>
              </TouchableOpacity>
            </ScrollView>
          </SafeAreaView>
        </TouchableWithoutFeedback>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  container: {
    width: '75%',
    height: '100%',
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  scrollContent: {
    paddingBottom: 40,
    flex: 1,
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    marginTop: 50,
    paddingRight: 20,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginRight: 16,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.grey1,
  },
  profileEmail: {
    fontSize: 14,
    color: colors.grey3,
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: colors.grey5,
    marginVertical: 16,
  },
  menuSection: {
    marginBottom: 8,
  },
  menuRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingRight: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.grey5,
  },
  menuRowNoBorder: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  menuText: {
    fontSize: 16,
    color: colors.grey1,
  },
  arrow: {
    fontSize: 18,
    color: colors.grey3,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.grey5,
  },
  signOutRow: {
    marginTop: 20,
  },
  signOutText: {
    fontSize: 16,
    color: '#ff3b30',
    fontWeight: '500',
  },
});