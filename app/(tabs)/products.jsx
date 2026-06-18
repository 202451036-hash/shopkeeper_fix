import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";

const BACKEND_URL = Constants.expoConfig?.extra?.BACKEND_URL;

const CATEGORY_ICONS = {
  all: "view-grid-outline",
  groceries: "basket-outline",
  "dairy & eggs": "cheese",
  dairy: "cheese",
  eggs: "egg",
  snacks: "pretzel",
  beverages: "cup-water",
  drinks: "glass-cocktail",
  sweets: "cupcake",
  desserts: "cupcake",
  fruits: "food-apple",
  vegetables: "carrot",
  meat: "food-steak",
  seafood: "fish",
  bakery: "bread-slice",
  bread: "bread-slice-outline",
  frozen: "snowflake",
  ice: "snowflake",
  grains: "barley",
  rice: "bowl-rice",
  pasta: "pasta",
  cereals: "bowl-outline",
  spices: "shaker-outline",
  condiments: "bottle-tonic",
  sauces: "bottle-tonic",
  oil: "bottle-wine",
  cleaning: "spray-bottle",
  "household supplies": "spray-bottle",
  "personal care": "lotion-outline",
  beauty: "lipstick",
  health: "medical-bag",
  baby: "baby-bottle-outline",
  pet: "paw",
  "pet supplies": "paw",
  household: "home-outline",
  electronics: "chip",
  stationery: "pencil-outline",
  produce: "food-apple",
};

const getCategoryIcon = (category) => {
  const lower = category.toLowerCase();
  if (CATEGORY_ICONS[lower]) return CATEGORY_ICONS[lower];
  for (const [key, icon] of Object.entries(CATEGORY_ICONS)) {
    if (lower.includes(key) || key.includes(lower)) return icon;
  }
  return "view-grid-outline";
};

export default function ProductsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [isReady, setIsReady] = useState(false);
  const slideUpAnim = useRef(new Animated.Value(80)).current;

  useEffect(() => {
    async function loadProducts() {
      try {
        const token = await SecureStore.getItemAsync("shopkeeperToken");
        const shopId = await AsyncStorage.getItem("userId");
        if (!token || !shopId) {
          setLoading(false);
          return;
        }
        const res = await fetch(`${BACKEND_URL}/api/shopkeeper/products`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success && Array.isArray(data.products)) {
          setProducts(data.products);
        }
      } catch (err) {
        console.log("Error loading products:", err);
      } finally {
        setLoading(false);
      }
    }
    loadProducts();
  }, []);

  const categories = useMemo(() => {
    const cats = products
      .map((p) => (typeof p.category === "string" ? p.category.trim() : ""))
      .filter(Boolean)
      .map((c) => c.charAt(0).toUpperCase() + c.slice(1).toLowerCase());
    return ["All", ...Array.from(new Set(cats))];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedCategory === "All") return true;
      return p.category?.toLowerCase() === selectedCategory.toLowerCase();
    });
  }, [products, selectedCategory]);

  useEffect(() => {
    const t = setTimeout(() => setIsReady(true), 600);
    return () => clearTimeout(t);
  }, []);

  if (!isReady || loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: "#F5F5F7" }} edges={["top"]}>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" color="#0EA5E9" />
          <Text style={{ marginTop: 12, color: "#71717A", fontSize: 14 }}>Loading products...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F5F5F7" }} edges={["top"]}>
      {/* Header */}
      <View
        style={{
          backgroundColor: "#003D9B",
          paddingHorizontal: 16,
          paddingTop: 8,
          paddingBottom: 10,
        }}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <TouchableOpacity onPress={() => router.replace("/(tabs)/dashboard")}>
              <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <View>
              <Text style={{ fontSize: 18, fontWeight: "700", color: "#FFFFFF" }}>
                All Products
              </Text>
              <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.8)" }}>
                {filteredProducts.length} items
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
            <TouchableOpacity onPress={() => router.push("/(tabs)/orders")}>
              <Ionicons name="document-text-outline" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.push("/(tabs)/profile")}>
              <Ionicons name="person-outline" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Category Sidebar + Product Grid */}
      <View style={{ flexDirection: "row", flex: 1 }}>
        {/* Left Category Sidebar */}
        <View style={{ width: 72, backgroundColor: "#FFFFFF", borderRightWidth: 0.5, borderRightColor: "#EEEEEE" }}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 8 }}>
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setSelectedCategory(cat)}
                  style={{
                    alignItems: "center",
                    paddingVertical: 10,
                    paddingHorizontal: 4,
                    backgroundColor: isSelected ? "#F0F7FF" : "transparent",
                    borderLeftWidth: 3,
                    borderLeftColor: isSelected ? "#0066CC" : "transparent",
                  }}
                >
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      backgroundColor: isSelected ? "#0066CC" : "#F5F5F5",
                      justifyContent: "center",
                      alignItems: "center",
                      marginBottom: 4,
                    }}
                  >
                    <MaterialCommunityIcons name={getCategoryIcon(cat)} size={20} color={isSelected ? "#FFFFFF" : "#666666"} />
                  </View>
                  <Text
                    style={{
                      fontSize: 9,
                      fontWeight: isSelected ? "700" : "500",
                      color: isSelected ? "#0066CC" : "#666666",
                      textAlign: "center",
                      lineHeight: 12,
                    }}
                    numberOfLines={2}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Right Product Grid */}
        <View style={{ flex: 1, padding: 10 }}>
          {filteredProducts.length === 0 ? (
            <View style={{ alignItems: "center", paddingVertical: 40 }}>
              <Ionicons name="cube-outline" size={48} color="#CCC" />
              <Text style={{ fontSize: 14, color: "#999", marginTop: 12 }}>No products found</Text>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {filteredProducts.map((item) => {
                  const stock = item.stock != null ? Number(item.stock) : 999;
                  const lowStock = stock < 10;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.9}
                      style={{
                        width: (width - 120) / 2,
                        backgroundColor: "#FFFFFF",
                        borderRadius: 10,
                        overflow: "hidden",
                        borderWidth: 1,
                        borderColor: "#EEEEEE",
                        marginBottom: 4,
                      }}
                    >
                      <View
                        style={{
                          width: "100%",
                          height: (width - 120) / 2,
                          backgroundColor: "#F9F3E8",
                          justifyContent: "center",
                          alignItems: "center",
                        }}
                      >
                        {item.image ? (
                          <Image source={{ uri: item.image }} style={{ width: "80%", height: "80%", borderRadius: 8 }} contentFit="contain" />
                        ) : (
                          <Ionicons name="image-outline" size={36} color="#CCC" />
                        )}
                      </View>
                      <View style={{ padding: 8 }}>
                        <Text style={{ fontSize: 11, fontWeight: "600", color: "#212121", marginBottom: 2 }} numberOfLines={2}>
                          {item.name}
                        </Text>
                        <Text style={{ fontSize: 10, color: "#757575", marginBottom: 6 }}>
                          {item.unit || item.category || ""}
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                          <Text style={{ fontSize: 13, fontWeight: "700", color: "#212121" }}>
                            ₹{item.price || 0}
                          </Text>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                            <View
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: 4,
                                backgroundColor: lowStock ? "#EF4444" : "#22C55E",
                              }}
                            />
                            <Text style={{ fontSize: 10, color: lowStock ? "#EF4444" : "#757575", fontWeight: "600" }}>
                              {stock}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}
