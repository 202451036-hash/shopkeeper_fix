import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { jwtDecode } from "jwt-decode";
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
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  // Colors...
  const colors = {
    background: isDark ? '#1c1c1e' : '#ffffff',
    text: isDark ? '#ffffff' : '#000000',
    subtext: isDark ? '#8e8e93' : '#6e6e73',
    accent: '#007aff',
    placeholder: isDark ? '#48484a' : '#c7c7cc',
    border: isDark ? '#38383a' : '#d1d1d6',
    buttonText: '#ffffff'
  };

  const [loading, setLoading] = useState(true);
  const [masterProducts, setMasterProducts] = useState([]);
  const [shopProducts, setShopProducts] = useState({});
  const [search, setSearch] = useState("");
  const [shopId, setShopId] = useState(null);
  const [token, setToken] = useState(null);

  const [prices, setPrices] = useState({});
  const [stocks, setStocks] = useState({});

  // Load shopkeeper ID from token
  useEffect(() => {
    async function loadAuth() {
      const savedToken = await SecureStore.getItemAsync("token");
      if (savedToken) {
        setToken(savedToken);
        const decoded = jwtDecode(savedToken);
        setShopId(decoded.id);
      }
    }
    loadAuth();
  }, []);

  // Fetch products
  useEffect(() => {
    if (!shopId || !token) return;
    async function fetchData() {
      try {
        const res1 = await fetch(`${BACKEND_URL}/api/shopkeeper/shop-products`);
        let data1;
        let text1 = await res1.text();
        try {
          data1 = JSON.parse(text1);
        } catch (_e) {
          Alert.alert("Error", "Shop products API did not return JSON. Raw response: " + text1);
          throw new Error(text1);
        }
        console.log("Fetched shop products:", data1);

        const res2 = await fetch(
          `${BACKEND_URL}/api/shopkeeper/shops/${shopId}/products`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        let data2;
        let text2 = await res2.text();
        try {
          data2 = JSON.parse(text2);
        } catch (_e) {
          Alert.alert("Error", "Shop custom products API did not return JSON. Raw response: " + text2);
          throw new Error(text2);
        }

        const spMap = {};
        data2.products?.forEach((p) => {
          spMap[p.product_id] = p;
        });

        setMasterProducts(data1.products || []);
        setShopProducts(spMap);
      } catch (err) {
        Alert.alert("Error", "Failed to load products: " + (err.message || err));
        console.error("Failed to fetch products:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [shopId, token]);

  const filtered = useMemo(
    () => masterProducts.filter((p) => p.name.toLowerCase().includes(search.toLowerCase())),
    [search, masterProducts]
  );

  async function saveProduct(productId, price, stock) {
    try {
      const res = await fetch(`${BACKEND_URL}/api/shopkeeper/shop-products`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ product_id: productId, price, stock }), // shop_id is not needed, backend gets it from token
      });
      let text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (_e) {
        Alert.alert("Error", "Product save API did not return JSON. Raw response: " + text);
        throw new Error(text);
      }
      if (data.success) Alert.alert("Success", "Product saved successfully!");
      else Alert.alert("Failed", data.message || "Could not save product");
    } catch (err) {
      Alert.alert("Error", "Something went wrong: " + (err.message || err));
    }
  }

  if (loading || !shopId) {
    return (
      <SafeAreaView style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={{ marginTop: 12, color: colors.subtext }}>Loading products...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <TextInput
        placeholder="Search products..."
        placeholderTextColor={colors.placeholder}
        value={search}
        onChangeText={setSearch}
        style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: colors.border, color: colors.text }}
      />

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => {
          const custom = shopProducts[item.id] || {};
          const price = prices[item.id] ?? custom.price ?? "";
          const stock = stocks[item.id] ?? custom.stock ?? "";

          return (
            <View style={{ flexDirection: 'row', padding: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <Image source={{ uri: item.image }} style={{ width: 60, height: 60, borderRadius: 8, marginRight: 12 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "600", fontSize: 16, color: colors.text }}>{item.name}</Text>
                <Text style={{ fontSize: 13, color: colors.subtext }}>{item.category}</Text>

                <View style={{ flexDirection: "row", marginTop: 8 }}>
                  <TextInput
                    placeholder="Price"
                    value={price.toString()}
                    onChangeText={(text) => setPrices({ ...prices, [item.id]: text })}
                    keyboardType="numeric"
                    style={{ flex: 1, marginRight: 8, padding: 8, borderWidth: 1, borderRadius: 4, borderColor: colors.border }}
                  />
                  <TextInput
                    placeholder="Stock"
                    value={stock.toString()}
                    onChangeText={(text) => setStocks({ ...stocks, [item.id]: text })}
                    keyboardType="numeric"
                    style={{ flex: 1, padding: 8, borderWidth: 1, borderRadius: 4, borderColor: colors.border }}
                  />
                </View>

                <TouchableOpacity onPress={() => saveProduct(item.id, price, stock)} style={{ backgroundColor: colors.accent, padding: 8, borderRadius: 4, marginTop: 8, alignItems: 'center' }}>
                  <Text style={{ color: colors.buttonText, fontWeight: "700" }}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}
