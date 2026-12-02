import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon, withBadge } from 'react-native-elements';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useCart } from '../context/CartContext';
import { useFavourite } from '../context/FavouriteContext';
import { API_BASE_URL } from '../api/config';
import { colors } from '../global/styles';

const { width } = Dimensions.get('window');

export default function FoodDetailScreen(cartCount = 0, onCartPress) {
  const { t } = useTranslation();
  const BadgeIcon = withBadge(cartCount > 0 ? cartCount : 0)(Icon)
  const navigation = useNavigation();
  const route = useRoute();
  const { foodId } = route.params;
  const [food, setFood] = useState([])
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);

  const { addItem } = useCart();
  const { isFavourite, toggleItem } = useFavourite();
  const handleCartPress = () => {
    if (onCartPress) {
      onCartPress()
    } else if (navigation) {

      console.log('Cart pressed')
    }
  }
  useEffect(() => {
    fetchFoodDetails();
  }, [foodId]);

  const fetchFoodDetails = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/foods/${foodId}`);
      const data = await response.json();
      setFood(data);
    } catch (error) {
      console.error('Error fetching food details:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = () => {
    if (food) {
      addItem({
        ...food,
        quantity,
        price: food.price * quantity
      });
      navigation.navigate('MyOrder');
    }
  };

  const handleToggleFavourite = () => {
    if (food) {
      toggleItem(food);
    }
  };

  if (loading || !food) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon
            type="material-community"
            name="arrow-left"
            size={28}
            color={colors.grey1}
          />
        </TouchableOpacity>

        <View style={styles.rightIcons}>
          <TouchableOpacity
            onPress={handleCartPress}
            activeOpacity={0.7}
            style={{ marginLeft: 15 }}
          >
            <BadgeIcon
              type="material-community"
              name="cart-outline"
              size={35}
              color={colors.cardbackground}
            />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.scrollView}>
        <View style={styles.imageContainer}>
          <Image source={{ uri: food.image_url }} style={styles.foodImage} />
          <View style={styles.newBadge}>
            <Text style={styles.newBadgeText}>NEW</Text>
          </View>
        </View>

        <View style={styles.detailsContainer}>
          <Text style={styles.foodName}>{food.name}</Text>

          <View style={styles.metaContainer}>
            <View style={styles.metaItem}>
              <Icon
                type="material-community"
                name="fire"
                size={20}
                color={colors.grey2}
              />
              <Text style={styles.metaText}>110 kcal</Text>
            </View>
            <View style={styles.metaDivider} />
            <View style={styles.metaItem}>
              <Icon
                type="material-community"
                name="weight"
                size={20}
                color={colors.grey2}
              />
              <Text style={styles.metaText}>200g</Text>
            </View>
          </View>

          <Text style={styles.description}>
            {food.description || 'Creamy pasta with grilled chicken, mushrooms, and a rich alfredo sauce.'}
          </Text>

          <View style={styles.priceContainer}>
            <Text style={styles.price}>{food?.price ? food.price.toLocaleString('vi-VN') : '0'} {t('common.currency', 'đ')}</Text>

            <View style={styles.quantityContainer}>
              <TouchableOpacity
                style={styles.quantityButton}
                onPress={() => setQuantity(Math.max(1, quantity - 1))}
              >
                <Text style={styles.quantityButtonText}>-</Text>
              </TouchableOpacity>

              <Text style={styles.quantityText}>{quantity}</Text>

              <TouchableOpacity
                style={styles.quantityButton}
                onPress={() => setQuantity(quantity + 1)}
              >
                <Text style={styles.quantityButtonText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.addToCartButton}
          onPress={handleAddToCart}
        >
          <Text style={styles.addToCartText}>{t('product.add_to_cart', 'Thêm vào giỏ hàng')}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  backButton: {
    padding: 8,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  priceText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.primary,
    marginRight: 16,
  },
  cartButton: {
    padding: 8,
    marginRight: 8,
  },
  favoriteButton: {
    padding: 8,
  },
  imageContainer: {
    width: '100%',
    height: 250,
    position: 'relative',
  },
  foodImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  newBadge: {
    position: 'absolute',
    top: 16,
    right: 16,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
    transform: [{ rotate: '15deg' }],
  },
  newBadgeText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
  },
  detailsContainer: {
    padding: 20,
  },
  foodName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.grey1,
    marginBottom: 12,
  },
  metaContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
  },
  metaText: {
    marginLeft: 4,
    color: colors.grey2,
    fontSize: 14,
  },
  metaDivider: {
    width: 1,
    height: 16,
    backgroundColor: colors.grey4,
    marginRight: 16,
  },
  description: {
    fontSize: 15,
    color: colors.grey2,
    lineHeight: 22,
    marginBottom: 24,
  },
  priceContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  price: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.primary,
  },
  quantityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 20,
    padding: 2,
  },
  quantityButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityButtonText: {
    fontSize: 18,
    color: colors.grey1,
    fontWeight: 'bold',
  },
  rightIcons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quantityText: {
    width: 36,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.grey1,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  addToCartButton: {
    backgroundColor: '#00b0b9',
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
  },
  addToCartText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});