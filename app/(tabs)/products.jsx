// SecureStore import removed, now using AsyncStorage only
// import * as SecureStore from "expo-secure-store"; // No longer used
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from "expo-constants";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useColorScheme,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const BACKEND_URL = Constants.expoConfig.extra.BACKEND_URL;

export default function ProductCustomize() {
  const [activeTab, setActiveTab] = useState('all'); // 'all' or 'my'
  const { width } = require('react-native').Dimensions.get('window');
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  const colors = {
    background: isDark ? '#18181b' : '#f8fafc',
    card: isDark ? '#23232a' : '#fff',
    text: isDark ? '#fff' : '#1e293b',
    subtext: isDark ? '#a1a1aa' : '#64748b',
    accent: isDark ? '#00A6CB' : '#007aff',
    placeholder: isDark ? '#48484a' : '#c7c7cc',
    border: isDark ? '#38383a' : '#d1d1d6',
    button: isDark ? '#00A6CB' : '#007aff',
    buttonText: isDark ? '#18181b' : '#fff',
    shadow: isDark ? '#000' : '#cbd5e1',
  };

  const [loading, setLoading] = useState(true);
  const [masterProducts, setMasterProducts] = useState([]);
  const [shopProducts, setShopProducts] = useState({});
  const [search, setSearch] = useState("");
  const [shopId, setShopId] = useState(null);
  const [token, setToken] = useState(null);

  const [prices, setPrices] = useState({});
  const [stocks, setStocks] = useState({});

  // Load token and shopId from AsyncStorage
  useEffect(() => {
    async function loadAuth() {
      try {
        const savedToken = await AsyncStorage.getItem("token");
        let savedShopId = await AsyncStorage.getItem("shopId");
        if (!savedShopId) {
          // fallback to userId for compatibility
          savedShopId = await AsyncStorage.getItem("userId");
        }
        if (savedToken && savedShopId) {
          setToken(savedToken);
          setShopId(Number(savedShopId));
        }
      } catch (err) {
        console.error("Failed to load token/shopId from AsyncStorage:", err);
      }
    }
    loadAuth();
  }, []);

  // Fetch products
  useEffect(() => {
    if (!shopId || !token) return;

    async function fetchData() {
      try {
        // Fetch global products
        const res1 = await fetch(`${BACKEND_URL}/api/shopkeeper/shop-products`);
        const data1 = await res1.json();

        // Fetch shop-specific products
        const res2 = await fetch(`${BACKEND_URL}/api/shopkeeper/shops/${shopId}/products`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data2 = await res2.json();

        const spMap = {};
        data2.products?.forEach((p) => {
          spMap[p.product_id] = p;
        });

        setMasterProducts(data1.products || []);
        setShopProducts(spMap);
      } catch (err) {
        Alert.alert("Error", "Failed to load products: " + (err.message || err));
        console.error("Fetch products error:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [shopId, token]);

  const filtered = useMemo(
    () => {
      let products = masterProducts.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
      if (activeTab === 'my') {
        products = products.filter((p) => shopProducts[p.id]);
      }
      return products;
    },
    [search, masterProducts, activeTab, shopProducts]
  );

  async function saveProduct(productId, price, stock) {
    try {
      const res = await fetch(`${BACKEND_URL}/api/shopkeeper/shop-products`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ product_id: productId, price, stock }),
      });
      const data = await res.json();
      if (data.success) {
        Alert.alert("Success", "Product saved successfully!");
      } else {
        Alert.alert("Failed", data.message || "Could not save product");
      }
    } catch (err) {
      Alert.alert("Error", "Something went wrong: " + (err.message || err));
      console.error("Product save error:", err);
    }
  }

  if (!token || !shopId) {
    console.log("DEBUG: Not logged in - token:", token, "shopId:", shopId);
    return (
      <SafeAreaView
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.background,
          padding: 32,
        }}
      >
        <Text style={{ fontSize: 48, marginBottom: 16, color: colors.accent }}>🔒</Text>
        <Text style={{ color: colors.subtext, fontSize: 20, textAlign: "center", marginBottom: 16 }}>
          You are not logged in. Please sign in to view products.
        </Text>
        <TouchableOpacity
          onPress={() => { console.log('DEBUG: Sign In button pressed'); /* TODO: navigation to sign-in screen if available */ }}
          style={{ backgroundColor: colors.accent, paddingVertical: 12, paddingHorizontal: 32, borderRadius: 8 }}
        >
          <Text style={{ color: colors.buttonText, fontWeight: "700", fontSize: 16 }}>Sign In</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }
  if (loading) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={{ marginTop: 12, color: colors.subtext }}>Loading products...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingHorizontal: width < 500 ? 12 : 32, paddingTop: 16, paddingBottom: 8 }}>
        <View style={{ flexDirection: 'row', marginBottom: 16, alignSelf: 'center', backgroundColor: 'transparent', borderRadius: 16, overflow: 'visible' }}>
          <TouchableOpacity
            onPress={() => setActiveTab('all')}
            style={{
              flex: 1,
              paddingVertical: width < 500 ? 12 : 16,
              backgroundColor: activeTab === 'all' ? colors.button : colors.card,
              alignItems: 'center',
              borderTopLeftRadius: 16,
              borderBottomLeftRadius: 16,
              borderWidth: 1.5,
              borderColor: activeTab === 'all' ? colors.button : colors.border,
              marginRight: -1.5,
              shadowColor: activeTab === 'all' ? colors.shadow : 'transparent',
              shadowOpacity: activeTab === 'all' ? 0.12 : 0,
              shadowRadius: activeTab === 'all' ? 6 : 0,
              elevation: activeTab === 'all' ? 2 : 0,
            }}
          >
            <Text style={{ color: activeTab === 'all' ? colors.buttonText : colors.text, fontWeight: '700', fontSize: width < 500 ? 16 : 18 }}>All Products</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setActiveTab('my')}
            style={{
              flex: 1,
              paddingVertical: width < 500 ? 12 : 16,
              backgroundColor: activeTab === 'my' ? colors.button : colors.card,
              alignItems: 'center',
              borderTopRightRadius: 16,
              borderBottomRightRadius: 16,
              borderWidth: 1.5,
              borderColor: activeTab === 'my' ? colors.button : colors.border,
              marginLeft: -1.5,
              shadowColor: activeTab === 'my' ? colors.shadow : 'transparent',
              shadowOpacity: activeTab === 'my' ? 0.12 : 0,
              shadowRadius: activeTab === 'my' ? 6 : 0,
              elevation: activeTab === 'my' ? 2 : 0,
            }}
          >
            <Text style={{ color: activeTab === 'my' ? colors.buttonText : colors.text, fontWeight: '700', fontSize: width < 500 ? 16 : 18 }}>My Products</Text>
          </TouchableOpacity>
        </View>
        <TextInput
          placeholder="Search products..."
          placeholderTextColor={isDark ? '#a1a1aa' : '#6e6e73'}
          value={search}
          onChangeText={setSearch}
          style={{
            padding: width < 500 ? 12 : 18,
            borderRadius: 16,
            borderWidth: 1.5,
            borderColor: colors.border,
            backgroundColor: colors.card,
            color: colors.text,
            fontSize: width < 500 ? 16 : 18,
            marginBottom: 18,
            shadowColor: colors.shadow,
            shadowOpacity: 0.08,
            shadowRadius: 6,
            elevation: 2,
          }}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id.toString()}
        extraData={{ prices, stocks }}
        contentContainerStyle={{ paddingHorizontal: width < 500 ? 8 : 32, paddingBottom: 24 }}
        renderItem={({ item }) => {
          const custom = shopProducts[item.id] || {};
          const price = prices[item.id] ?? custom.price ?? "";
          const stock = stocks[item.id] ?? custom.stock ?? "";
          const isSavedByShopkeeper = !!shopProducts[item.id];
          return (
            <View
              style={{
                flexDirection: width < 500 ? "column" : "row",
                alignItems: width < 500 ? "flex-start" : "center",
                backgroundColor: colors.card,
                borderRadius: 18,
                marginBottom: 18,
                padding: width < 500 ? 12 : 20,
                shadowColor: colors.shadow,
                shadowOpacity: 0.09,
                shadowRadius: 8,
                elevation: 3,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Image
                source={{ uri: item.image }}
                style={{ width: width < 500 ? 56 : 80, height: width < 500 ? 56 : 80, borderRadius: 12, marginRight: width < 500 ? 0 : 18, marginBottom: width < 500 ? 10 : 0 }}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "700", fontSize: width < 500 ? 17 : 20, color: colors.text, marginBottom: 2 }}>{item.name}</Text>
                <Text style={{ fontSize: width < 500 ? 13 : 15, color: colors.subtext, marginBottom: 8 }}>{item.category}</Text>

                {isSavedByShopkeeper && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                    <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 14, marginRight: 6 }}>✔ Saved for your shop</Text>
                  </View>
                )}

                <View style={{ flexDirection: "row", gap: 10, marginBottom: 8 }}>
                  <TextInput
                    placeholder="Price"
                    placeholderTextColor={isDark ? '#a1a1aa' : '#6e6e73'}
                    value={String(price)}
                    onChangeText={(text) => setPrices((prev) => ({ ...prev, [item.id]: text }))}
                    keyboardType="numeric"
                    style={{
                      flex: 1,
                      padding: width < 500 ? 8 : 12,
                      borderWidth: 1,
                      borderRadius: 8,
                      borderColor: colors.border,
                      backgroundColor: colors.background,
                      color: colors.text,
                      fontSize: width < 500 ? 15 : 17,
                      marginRight: 8,
                    }}
                  />
                  <TextInput
                    placeholder="Stock"
                    placeholderTextColor={isDark ? '#a1a1aa' : '#6e6e73'}
                    value={String(stock)}
                    onChangeText={(text) => setStocks((prev) => ({ ...prev, [item.id]: text }))}
                    keyboardType="numeric"
                    style={{
                      flex: 1,
                      padding: width < 500 ? 8 : 12,
                      borderWidth: 1,
                      borderRadius: 8,
                      borderColor: colors.border,
                      backgroundColor: colors.background,
                      color: colors.text,
                      fontSize: width < 500 ? 15 : 17,
                    }}
                  />
                </View>

                <TouchableOpacity
                  onPress={() => saveProduct(item.id, price, stock)}
                  style={{
                    backgroundColor: colors.button,
                    paddingVertical: width < 500 ? 10 : 14,
                    borderRadius: 10,
                    marginTop: 2,
                    alignItems: "center",
                    shadowColor: colors.shadow,
                    shadowOpacity: 0.12,
                    shadowRadius: 6,
                    elevation: 2,
                    width:350 ,
                  }}
                >
                  <Text style={{ color: colors.buttonText, fontWeight: "700", fontSize: width < 500 ? 15 : 17 }}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 32 }}>
            <Text style={{ color: colors.subtext }}>No products found.</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}
