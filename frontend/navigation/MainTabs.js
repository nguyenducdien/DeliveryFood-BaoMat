import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import HomeScreen from '../screens/HomeScreen';
import SearchScreen from '../screens/SearchScreen';
import MyFavouriteScreen from '../screens/MyFavouriteScreen';
import OrderHistoryScreen from '../screens/OrderHistoryScreen';
import BottomNavigation from '../components/BottomNavigation';

const Tab = createBottomTabNavigator();

export default function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false }}
      tabBar={({ state, navigation }) => {
        const routeName = state.routes[state.index].name;
        let activeTab = 'Home';
        if (routeName === 'Search') activeTab = 'Menu';
        else if (routeName === 'OrderHistoryScreen') activeTab = 'Order';
        else if (routeName === 'MyFavourite') activeTab = 'Favourite';

        const handleTabPress = (key) => {
          let targetRoute = 'Home';
          if (key === 'Home') targetRoute = 'Home';
          else if (key === 'Menu') targetRoute = 'Search';
          else if (key === 'Order') targetRoute = 'OrderHistoryScreen';
          else if (key === 'Favourite') targetRoute = 'MyFavourite';

          navigation.navigate(targetRoute);
        };

        return (
          <BottomNavigation active={activeTab} onTabPress={handleTabPress} />
        );
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Search" component={SearchScreen} />
      <Tab.Screen name="OrderHistoryScreen" component={OrderHistoryScreen} />
      <Tab.Screen name="MyFavourite" component={MyFavouriteScreen} />
    </Tab.Navigator>
  );
}
