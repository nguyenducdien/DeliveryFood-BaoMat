import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Icon } from 'react-native-elements';
import { colors } from '../global/styles';

import { useTranslation } from 'react-i18next';

export const BOTTOM_NAV_HEIGHT = 70;
export const BOTTOM_NAV_MARGIN = 20;

// Khoảng trống cần chừa ở cuối danh sách để không bị thanh điều hướng dưới (và vùng cử chỉ hệ thống) che
export function useBottomNavSpace() {
  const insets = useSafeAreaInsets();
  return BOTTOM_NAV_HEIGHT + BOTTOM_NAV_MARGIN + insets.bottom + 16;
}

export default function BottomNavigation({ active = 'Home', onTabPress }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const tabs = [
    {
      key: 'Home',
      label: t('nav.home', { defaultValue: 'Trang chủ' }),
      iconDefault: 'home-outline',
      iconActive: 'home', 
      type: 'material-community'
    },
    {
      key: 'Menu',
      label: t('nav.search', { defaultValue: 'Tìm kiếm' }),
      iconDefault: 'magnify',
      iconActive: 'magnify', 
      type: 'material-community'
    },
    {
      key: 'Order',
      label: t('nav.orders', { defaultValue: 'Đơn hàng' }),
      iconDefault: 'basket-outline',
      iconActive: 'basket',
      type: 'material-community'
    },
    {
      key: 'Favourite',
      label: t('nav.favourite', { defaultValue: 'Yêu thích' }),
      iconDefault: 'heart-outline',
      iconActive: 'heart',
      type: 'material-community'
    },
  ];

  const handlePress = (key) => {
    if (onTabPress) {
      onTabPress(key);
    }
  };

  return (
    <View style={[styles.wrapper, { bottom: BOTTOM_NAV_MARGIN + insets.bottom }]}>
      <View style={styles.container}>
        {tabs.map((tab) => {
          const isActive = active === tab.key;
          
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tab, isActive && styles.tabActive]} 
              activeOpacity={0.7}
              onPress={() => handlePress(tab.key)}
            >
              <Icon
               
                name={isActive ? tab.iconActive : tab.iconDefault}
                type={tab.type}
                size={26}
                color={isActive ? colors.buttons : colors.grey3}
              />
              
         
              <Text 
                style={[
                  styles.label, 
                  isActive ? styles.labelActive : styles.labelInactive
                ]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute', 
    left: 20,
    right: 20,
    backgroundColor: 'transparent',
    alignItems: 'center',
  },
  container: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 20, 
    height: 70,
    width: '100%',
    paddingHorizontal: 5,
    justifyContent: 'space-between',
    alignItems: 'center',
    // Không dùng shadow/elevation (giảm GPU Overdraw); viền mảnh tách thanh khỏi nội dung
    borderWidth: 1,
    borderColor: '#eceff3',
  },
  tab: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 30,
  },

  tabActive: {

  },
  label: {
    fontSize: 10,
    marginTop: 4,
    textAlign: 'center',
  },
  labelInactive: {
    color: colors.grey3,
    fontWeight: '400',
  },
  labelActive: {
    color: colors.buttons,
    fontWeight: '700',
    fontSize:10, 
  },
});