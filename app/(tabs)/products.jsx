import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import NotificationBell from "../components/NotificationBell";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import * as ImagePicker from "expo-image-picker";
import Constants from "expo-constants";

import BarcodeScanner from "../../components/BarcodeScanner";
import inventoryApi from "../../services/inventoryApi";

const BACKEND_URL = Constants.expoConfig?.extra?.BACKEND_URL;

const ProductCard = React.memo(({ item, cardWidth, imgHeight, onEdit, onDelete, onRestock }) => {
  const stockRatio = (Number(item.stock) || 0) / (item.maxStock || 100);
  const isLowStock = item.status === "LOW STOCK";
  const barColor = isLowStock ? "#D32F2F" : "#2EC4B6";

  return (
    <View style={{
      width: cardWidth,
      backgroundColor: "#FFFFFF",
      borderRadius: 16,
      borderWidth: 1,
      borderColor: "#EAEAEA",
      overflow: "hidden",
    }}>
      <View style={{
        width: "100%",
        height: imgHeight,
        backgroundColor: "#F2F3F6",
        position: "relative",
        justifyContent: "center",
        alignItems: "center",
      }}>
        {item.image ? (
          <Image source={{ uri: item.image }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
        ) : (
          <Ionicons name="image-outline" size={40} color="#C7C7CC" />
        )}
        {item.status && (
          <View style={{
            position: "absolute", top: 10, right: 10,
            backgroundColor: isLowStock ? "#FFFFFF" : "#1B3B2B",
            paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4,
            borderWidth: isLowStock ? 1 : 0, borderColor: "#D32F2F",
          }}>
            <Text style={{ fontSize: 8, fontWeight: "800", color: isLowStock ? "#D32F2F" : "#2EC4B6", textAlign: "center" }}>
              {isLowStock ? "LOW\nSTOCK" : "IN\nSTOCK"}
            </Text>
          </View>
        )}
      </View>
      <View style={{ padding: 12, justifyContent: "space-between" }}>
        <View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: "#1C1C1E", lineHeight: 18, flex: 1 }} numberOfLines={2}>{item.name}</Text>
            <View style={{ flexDirection: "row", gap: 4, marginLeft: 4 }}>
              <TouchableOpacity onPress={() => onEdit(item)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                <Ionicons name="pencil-outline" size={14} color="#8E8E93" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => onDelete(item)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                <Ionicons name="trash-outline" size={14} color="#D32F2F" />
              </TouchableOpacity>
            </View>
          </View>
          {item.price != null && (
            <Text style={{ fontSize: 12, fontWeight: "600", color: "#8E8E93", marginTop: 4 }}>Rs.{Number(item.price).toFixed(2)}</Text>
          )}
        </View>
        <View style={{ marginTop: 12 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontSize: 11, color: "#8E8E93" }}>Stock</Text>
            <Text style={{ fontSize: 11, fontWeight: "700", color: isLowStock ? "#D32F2F" : "#2EC4B6" }}>
              {item.stock} <Text style={{ color: "#8E8E93", fontWeight: "normal" }}>/ {item.maxStock}</Text>
            </Text>
          </View>
          <View style={{ height: 4, backgroundColor: "#E5E5EA", borderRadius: 2, marginTop: 6, overflow: "hidden" }}>
            <View style={{ width: `${Math.min(stockRatio * 100, 100)}%`, height: "100%", backgroundColor: barColor }} />
          </View>
          {item.timeLeft && (
            <Text style={{ fontSize: 9, color: "#8E8E93", textAlign: "right", marginTop: 4 }}>{item.timeLeft}</Text>
          )}
        </View>
      </View>
    </View>
  );
});
ProductCard.displayName = "ProductCard";

const StatCard = React.memo(({ label, children }) => (
  <View style={{ flex: 1, backgroundColor: "#FFFFFF", borderRadius: 12, padding: 16, borderWidth: 1, borderColor: "#EAEAEA" }}>
    <Text style={{ fontSize: 10, fontWeight: "600", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5 }}>{label}</Text>
    {children}
  </View>
));
StatCard.displayName = "StatCard";

const GlobalProductCard = React.memo(({ item, cardWidth, imgHeight, onAdd }) => {
  return (
    <View style={{
      width: cardWidth,
      backgroundColor: "#FFFFFF",
      borderRadius: 16,
      borderWidth: 1,
      borderColor: "#EAEAEA",
      overflow: "hidden",
    }}>
      <View style={{
        width: "100%",
        height: imgHeight,
        backgroundColor: "#F2F3F6",
        justifyContent: "center",
        alignItems: "center",
      }}>
        {item.image ? (
          <Image source={{ uri: item.image }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
        ) : (
          <Ionicons name="image-outline" size={40} color="#C7C7CC" />
        )}
        <View style={{
          position: "absolute", top: 10, left: 10,
          backgroundColor: "#2563EB",
          paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4,
        }}>
          <Text style={{ fontSize: 8, fontWeight: "800", color: "#FFFFFF", textAlign: "center" }}>GLOBAL</Text>
        </View>
      </View>
      <View style={{ padding: 12, justifyContent: "space-between" }}>
        <View>
          <Text style={{ fontSize: 13, fontWeight: "600", color: "#1C1C1E", lineHeight: 18 }} numberOfLines={2}>{item.name}</Text>
          {item.brand ? <Text style={{ fontSize: 11, color: "#8E8E93", marginTop: 2 }}>{item.brand}</Text> : null}
          {item.price != null && (
            <Text style={{ fontSize: 12, fontWeight: "600", color: "#8E8E93", marginTop: 4 }}>Rs.{Number(item.price).toFixed(2)}</Text>
          )}
          {item.category ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 }}>
              <Ionicons name="pricetag-outline" size={10} color="#8E8E93" />
              <Text style={{ fontSize: 10, color: "#8E8E93" }}>{item.category}</Text>
            </View>
          ) : null}
        </View>
        <TouchableOpacity
          onPress={() => onAdd(item)}
          style={{
            marginTop: 12,
            backgroundColor: "#f59e0b",
            borderRadius: 10,
            paddingVertical: 10,
            alignItems: "center",
          }}
        >
          <Text style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>Add to Inventory</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});
GlobalProductCard.displayName = "GlobalProductCard";

export default function ProductsScreen() {
  const { width } = useWindowDimensions();
  const cardWidth = (width - 44) / 2;
  const imgHeight = cardWidth;

  const [products, setProducts] = useState([]);
  const [globalProducts, setGlobalProducts] = useState([]);
  const [addedGlobalIds, setAddedGlobalIds] = useState(new Set());
  const [stats, setStats] = useState({ totalStock: 0, estValue: 0, lowStockCount: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);
  const [saving, setSaving] = useState(false);
  const [addGlobalModal, setAddGlobalModal] = useState({ visible: false, product: null, price: "", baselineQty: "" });
  const [baselineModal, setBaselineModal] = useState({ visible: false, value: "7" });

  const [restockModal, setRestockModal] = useState({ visible: false, product: null, quantity: "7" });
  const [editModal, setEditModal] = useState({ visible: false, product: null, price: "", baselineQty: "" });
  const [addManualModal, setAddManualModal] = useState(false);
  const [newProduct, setNewProduct] = useState({ name: "", price: "", baselineQty: "", category: "", barcode: "" });

  const API_BASE = (BACKEND_URL || "").replace(/\/$/, "") + "/api/shopkeeper";

  const loadProducts = useCallback(async () => {
    try {
      const token = await SecureStore.getItemAsync("shopkeeperToken");
      const shopId = await AsyncStorage.getItem("userId");
      if (!token || !shopId) { setLoading(false); return; }
      const headers = { Authorization: `Bearer ${token}` };
      const [productsRes, statsRes, globalRes] = await Promise.all([
        fetch(`${BACKEND_URL}/api/shopkeeper/products`, { headers }),
        fetch(`${BACKEND_URL}/api/shopkeeper/stats`, { headers }),
        fetch(`${BACKEND_URL}/api/shopkeeper/global-products`, { headers }),
      ]);
      const [productsData, statsData, globalData] = await Promise.all([
        productsRes.json(),
        statsRes.json(),
        globalRes.json(),
      ]);
      if (productsData.success && Array.isArray(productsData.products)) {
        const mapped = productsData.products.map((p, idx) => ({
          id: p.id || p._id || `backend-${idx}`,
          global_product_id: p.global_product_id || null,
          name: p.name,
          price: p.price,
          stock: p.stock || 0,
          maxStock: p.baselineQty || p.maxStock || 100,
          baselineQty: p.baselineQty || 0,
          category: p.category || "",
          status: (p.stock || 0) < 3 ? "LOW STOCK" : "IN STOCK",
          timeLeft: (p.stock || 0) < 3 ? "~2 days left" : null,
          image: p.image || null,
        }));
        setProducts(mapped);
        const existingIds = new Set(mapped.map(p => p.global_product_id).filter(Boolean));
        setAddedGlobalIds(existingIds);
      } else {
        setProducts([]);
      }
      if (globalData.success && Array.isArray(globalData.products)) {
        const mapped = globalData.products.map((p, idx) => ({
          id: p.id || `global-${idx}`,
          name: p.name,
          price: p.price,
          category: p.category || "",
          description: p.description || "",
          image: p.image || null,
          brand: p.brand || "",
          barcode: p.barcode || "",
          shopScales: p.shopScales || [],
        }));
        setGlobalProducts(mapped);
      } else {
        setGlobalProducts([]);
      }
      if (statsData.success) {
        setStats({
          totalStock: statsData.totalStock || 0,
          estValue: statsData.estValue || 0,
          lowStockCount: statsData.lowStockCount || 0,
        });
      }
    } catch (err) {
      console.log("Error loading products:", err);
      setProducts([]);
      setGlobalProducts([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const onRefresh = useCallback(() => { setRefreshing(true); loadProducts(); }, [loadProducts]);

  useFocusEffect(useCallback(() => { loadProducts(); }, [loadProducts]));

  const socketRef = useRef(null);
  useEffect(() => {
    import("../../services/socket").then(({ default: socketService }) => {
      socketService.connect().then(() => {
        AsyncStorage.getItem("userId").then((id) => {
          if (id) socketService.emit("joinShop", Number(id));
        });
      });

      const reload = () => loadProducts();
      socketService.on("newOrderReceived", reload);
      socketService.on("newOrder", reload);
      socketService.on("orderCreated", reload);
      socketService.on("orderStatusUpdated", reload);
      socketService.on("orderStatusUpdate", reload);
      socketRef.current = socketService;

      return () => {
        socketService.off("newOrderReceived", reload);
        socketService.off("newOrder", reload);
        socketService.off("orderCreated", reload);
        socketService.off("orderStatusUpdated", reload);
        socketService.off("orderStatusUpdate", reload);
      };
    });
  }, [loadProducts]);

  const filteredProducts = useMemo(() => {
    let result = products;
    if (selectedCategory !== "All") {
      result = result.filter(p => p.category === selectedCategory);
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(p => p.name.toLowerCase().includes(q));
    }
    return result;
  }, [products, searchQuery, selectedCategory]);

  const categories = useMemo(() => {
    const cats = new Set(products.map(p => p.category).filter(Boolean));
    return ["All", ...Array.from(cats).sort()];
  }, [products]);

  const filteredGlobalProducts = useMemo(() => {
    const available = globalProducts.filter(p => !addedGlobalIds.has(p.id));
    if (!searchQuery) return available;
    const q = searchQuery.toLowerCase();
    return available.filter(p => p.name.toLowerCase().includes(q));
  }, [globalProducts, addedGlobalIds, searchQuery]);

  const totalItems = stats.totalStock || products.reduce((sum, p) => sum + (Number(p.stock) || 0), 0);
  const estValue = stats.estValue || products.reduce((sum, p) => sum + (Number(p.price) || 0) * (Number(p.stock) || 0), 0);
  const lowStockProducts = useMemo(() => products.filter(p => (Number(p.stock) || 0) < 3), [products]);
  const lowStockCount = stats.lowStockCount || lowStockProducts.length;

  const productRows = useMemo(() => {
    const rows = [];
    for (let i = 0; i < filteredProducts.length; i += 2) {
      rows.push({
        key: `row-${i}`,
        type: "shop",
        items: filteredProducts.slice(i, i + 2),
      });
    }
    return rows;
  }, [filteredProducts]);

  const globalProductRows = useMemo(() => {
    const rows = [];
    for (let i = 0; i < filteredGlobalProducts.length; i += 2) {
      rows.push({
        key: `global-row-${i}`,
        type: "global",
        items: filteredGlobalProducts.slice(i, i + 2),
      });
    }
    return rows;
  }, [filteredGlobalProducts]);

  const allRows = useMemo(() => {
    if (globalProductRows.length === 0) return productRows;
    const globalHeader = { key: "global-header", type: "header", label: "Global Catalog" };
    return [...productRows, globalHeader, ...globalProductRows];
  }, [productRows, globalProductRows]);

  const formatCurrency = (n) => {
    if (n >= 100000) return `${(n / 100000).toFixed(1)}L`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return String(n);
  };

  const handleEdit = useCallback((item) => {
    setEditModal({ visible: true, product: item, price: String(item.price || ""), baselineQty: String(item.baselineQty || "") });
  }, []);

  const handleDelete = useCallback((item) => {
    Alert.alert("Delete Product", `Are you sure you want to delete "${item.name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete", style: "destructive",
        onPress: async () => {
          try {
            setSaving(true);
            const token = await SecureStore.getItemAsync("shopkeeperToken");
            const res = await fetch(`${API_BASE}/products/${item.id}`, {
              method: "DELETE",
              headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (data.success) loadProducts();
            else Alert.alert("Failed", data.message || "Could not delete product");
          } catch (err) { Alert.alert("Error", err.message); } finally { setSaving(false); }
        },
      },
    ]);
  }, [API_BASE, loadProducts]);

  const handleBarcodeScan = useCallback(async (barcode) => {
    setShowBarcodeScanner(false);
    if (!barcode) return;
    try {
      setSaving(true);
      const result = await inventoryApi.lookupBarcode(barcode);
      if (result.success && result.product) {
        if (result.source === "shop_product") {
          setRestockModal({ visible: true, product: result.product, quantity: "7" });
        } else {
          setNewProduct({ name: result.product.name || "", price: result.product.price ? String(result.product.price) : "", baselineQty: "7", category: result.product.category || "", barcode });
          setAddManualModal(true);
        }
      } else {
        setNewProduct({ name: "", price: "", baselineQty: "", category: "", barcode });
        setAddManualModal(true);
      }
    } catch (_err) {
      setNewProduct({ name: "", price: "", baselineQty: "", category: "", barcode });
      setAddManualModal(true);
    } finally { setSaving(false); }
  }, []);

  const handleRestock = useCallback(async () => {
    const { product, quantity } = restockModal;
    if (!product || !quantity) return;
    const qty = Number(quantity);
    if (Number.isNaN(qty) || qty <= 0) { Alert.alert("Invalid Quantity"); return; }
    try {
      setSaving(true);
      const result = await inventoryApi.restockProduct(product.barcode || product.name, qty);
      if (result.success) { setRestockModal({ visible: false, product: null, quantity: "7" }); loadProducts(); }
    } catch (err) { Alert.alert("Error", err.message || "Failed to restock"); } finally { setSaving(false); }
  }, [restockModal, loadProducts]);

  const handleManualAdd = useCallback(async () => {
    if (!newProduct.name.trim()) { Alert.alert("Name required"); return; }
    if (!newProduct.price) { Alert.alert("Price required"); return; }
    try {
      setSaving(true);
      const token = await SecureStore.getItemAsync("shopkeeperToken");
      const body = {
        name: newProduct.name,
        price: Number(newProduct.price),
        baselineQty: Number(newProduct.baselineQty) || 0,
        stock: Number(newProduct.baselineQty) || 0,
        category: newProduct.category,
        barcode: newProduct.barcode || null,
      };
      const res = await fetch(`${API_BASE}/products`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        setAddManualModal(false);
        setNewProduct({ name: "", price: "", baselineQty: "", category: "", barcode: "" });
        loadProducts();
      } else { Alert.alert("Failed", data.message || "Could not add product"); }
    } catch (err) { Alert.alert("Error", err.message); } finally { setSaving(false); }
  }, [newProduct, API_BASE, loadProducts]);

  const handleEditSave = useCallback(async () => {
    const { product, price, baselineQty } = editModal;
    if (!product) return;
    try {
      setSaving(true);
      const token = await SecureStore.getItemAsync("shopkeeperToken");
      const body = { price: Number(price) || product.price, baselineQty: Number(baselineQty) || product.baselineQty };
      const res = await fetch(`${API_BASE}/products/${product.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) { setEditModal({ visible: false, product: null, price: "", baselineQty: "" }); loadProducts(); }
      else { Alert.alert("Failed", data.message || "Could not update product"); }
    } catch (err) { Alert.alert("Error", err.message); } finally { setSaving(false); }
  }, [editModal, API_BASE, loadProducts]);

  const handleOpenAddGlobal = useCallback((product) => {
    setAddGlobalModal({
      visible: true,
      product,
      price: String(product.price || ""),
      baselineQty: "7",
    });
  }, []);

  const handleAddFromGlobal = useCallback(async () => {
    const { product, price, baselineQty } = addGlobalModal;
    if (!product) return;
    const qty = Number(baselineQty);
    if (Number.isNaN(qty) || qty <= 0) { Alert.alert("Invalid Quantity"); return; }
    try {
      setSaving(true);
      const token = await SecureStore.getItemAsync("shopkeeperToken");
      const res = await fetch(`${API_BASE}/products/from-global`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          global_product_id: product.id,
          price: Number(price) || product.price,
          baselineQty: qty,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setAddGlobalModal({ visible: false, product: null, price: "", baselineQty: "" });
        setAddedGlobalIds((prev) => new Set([...prev, product.id]));
        loadProducts();
      } else {
        Alert.alert("Failed", data.message || "Could not add product");
      }
    } catch (err) { Alert.alert("Error", err.message); } finally { setSaving(false); }
  }, [addGlobalModal, API_BASE, loadProducts]);

  const handleSetAllBaseline = useCallback(async () => {
    const qty = Number(baselineModal.value);
    if (Number.isNaN(qty) || qty <= 0) { Alert.alert("Invalid Quantity"); return; }
    if (products.length === 0) { Alert.alert("No products to update"); return; }
    Alert.alert(
      "Set Baseline for All",
      `Set baseline quantity to ${qty} for all ${products.length} products?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Update All",
          onPress: async () => {
            try {
              setSaving(true);
              const token = await SecureStore.getItemAsync("shopkeeperToken");
              const results = await Promise.allSettled(
                products.map((p) =>
                  fetch(`${API_BASE}/products/${p.id}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                    body: JSON.stringify({ baselineQty: qty }),
                  }).then((r) => r.json())
                )
              );
              const succeeded = results.filter((r) => r.status === "fulfilled" && r.value.success).length;
              setBaselineModal({ visible: false, value: "7" });
              loadProducts();
              Alert.alert("Done", `Updated ${succeeded} of ${products.length} products`);
            } catch (err) { Alert.alert("Error", err.message); } finally { setSaving(false); }
          },
        },
      ]
    );
  }, [baselineModal, products, API_BASE, loadProducts]);

  const renderRow = useCallback(({ item }) => {
    if (item.type === "header") {
      return (
        <View style={{ paddingHorizontal: 16, marginTop: 24, marginBottom: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ width: 4, height: 20, borderRadius: 2, backgroundColor: "#2563EB" }} />
            <Text style={{ fontSize: 16, fontWeight: "700", color: "#1C1C1E" }}>{item.label}</Text>
            {filteredGlobalProducts.length > 0 && (
              <Text style={{ fontSize: 12, color: "#8E8E93", fontWeight: "500" }}>({filteredGlobalProducts.length} available)</Text>
            )}
          </View>
          <Text style={{ fontSize: 12, color: "#8E8E93", marginTop: 4, marginLeft: 12 }}>Browse and add products to your inventory</Text>
        </View>
      );
    }
    return (
      <View style={{ flexDirection: "row", gap: 12, marginBottom: 12, paddingHorizontal: 16 }}>
        {item.items.map((p) => (
          item.type === "global" ? (
            <GlobalProductCard
              key={p.id}
              item={p}
              cardWidth={cardWidth}
              imgHeight={imgHeight}
              onAdd={handleOpenAddGlobal}
            />
          ) : (
            <ProductCard
              key={p.id}
              item={p}
              cardWidth={cardWidth}
              imgHeight={imgHeight}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onRestock={(item) => setRestockModal({ visible: true, product: item, quantity: "7" })}
            />
          )
        ))}
        {item.items.length < 2 && <View style={{ width: cardWidth }} />}
      </View>
    );
  }, [cardWidth, imgHeight, handleEdit, handleDelete, handleOpenAddGlobal, filteredGlobalProducts]);

  const keyExtractor = useCallback((item) => item.key, []);

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFC" }} edges={["top"]}>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" color="#000" />
          <Text style={{ marginTop: 12, color: "#8E8E93" }}>Loading inventory...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFC" }} edges={["top"]}>
      <View style={{
        height: 56,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        backgroundColor: "#FFFFFF",
        borderBottomWidth: 1,
        borderBottomColor: "#F0F0F0",
      }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <TouchableOpacity>
            <Ionicons name="menu-outline" size={24} color="#1A1A1A" />
          </TouchableOpacity>
          <TouchableOpacity>
            <Ionicons name="storefront-outline" size={20} color="#1A1A1A" />
          </TouchableOpacity>
        </View>
        <Text style={{ fontSize: 18, fontWeight: "700", color: "#000000" }}>ShopKeeper</Text>
        <NotificationBell />
      </View>

      <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, backgroundColor: "#F9FAFC" }}>
        <View style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: "#FFFFFF",
          borderRadius: 12,
          paddingHorizontal: 12,
          height: 48,
          borderWidth: 1,
          borderColor: "#EAEAEA",
        }}>
          <Ionicons name="search-outline" size={20} color="#999999" style={{ marginRight: 8 }} />
          <TextInput
            placeholder="Search products, SKUs, or categories..."
            placeholderTextColor="#999999"
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={{ flex: 1, fontSize: 14, color: "#1A1A1A" }}
          />
          {searchQuery.length > 0 ? (
            <TouchableOpacity onPress={() => setSearchQuery("")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close-circle" size={20} color="#999999" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={() => setShowBarcodeScanner(true)}>
              <Ionicons name="qr-code-outline" size={20} color="#999999" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <FlatList
        data={allRows}
        renderItem={renderRow}
        keyExtractor={keyExtractor}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 80 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews={true}
        initialNumToRender={4}
        maxToRenderPerBatch={6}
        windowSize={5}
        ListHeaderComponent={() => (
          <>
            <View style={{ paddingHorizontal: 16, marginTop: 16 }}>
              <View style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
                <StatCard label="Total Items">
                  <Text style={{ fontSize: 24, fontWeight: "700", color: "#1C1C1E", marginTop: 8 }}>{totalItems.toLocaleString()}</Text>
                </StatCard>
                <StatCard label="Low Stock">
                  <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4, marginTop: 8 }}>
                    <Text style={{ fontSize: 24, fontWeight: "700", color: "#D32F2F" }}>{lowStockCount}</Text>
                    <Text style={{ fontSize: 12, color: "#D32F2F", fontWeight: "500" }}>items</Text>
                  </View>
                </StatCard>
              </View>
              <View style={{ backgroundColor: "#F2F3F6", borderRadius: 12, padding: 16 }}>
                <Text style={{ fontSize: 10, fontWeight: "600", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5 }}>Est. Value</Text>
                <Text style={{ fontSize: 24, fontWeight: "700", color: "#1C1C1E", marginTop: 8 }}>Rs.{formatCurrency(estValue)}</Text>
              </View>
            </View>

            {lowStockProducts.length > 0 && (
              <View style={{ paddingHorizontal: 16, marginTop: 24 }}>
                <Text style={{ fontSize: 16, fontWeight: "700", color: "#1C1C1E", marginBottom: 12 }}>Action Required</Text>
                {lowStockProducts.slice(0, 3).map((item) => (
                  <View key={item.id} style={{
                    flexDirection: "row", backgroundColor: "#FFFFFF", borderRadius: 12, padding: 16,
                    borderWidth: 1, borderColor: "#EAEAEA", borderLeftWidth: 4, borderLeftColor: "#D32F2F",
                    alignItems: "center", marginBottom: 8,
                  }}>
                    <View style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: "#FFEBEE", justifyContent: "center", alignItems: "center", marginRight: 12 }}>
                      <Ionicons name="warning-outline" size={22} color="#D32F2F" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: "700", color: "#1C1C1E" }} numberOfLines={1}>{item.name}</Text>
                      <Text style={{ fontSize: 12, color: "#8E8E93", marginTop: 2 }}>Only {item.stock} units remaining</Text>
                      <TouchableOpacity onPress={() => setRestockModal({ visible: true, product: item, quantity: "7" })} style={{ marginTop: 8 }}>
                        <Text style={{ fontSize: 12, fontWeight: "800", color: "#D32F2F", textTransform: "uppercase" }}>Restock Now</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {categories.length > 1 && (
              <View style={{ marginTop: 24 }}>
                <View style={{ paddingHorizontal: 16, marginBottom: 10 }}>
                  <Text style={{ fontSize: 14, fontWeight: "700", color: "#1C1C1E" }}>Categories</Text>
                </View>
                <FlatList
                  horizontal
                  data={categories}
                  keyExtractor={(item) => item}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
                  renderItem={({ item }) => {
                    const isActive = selectedCategory === item;
                    const count = item === "All" ? products.length : products.filter(p => p.category === item).length;
                    return (
                      <TouchableOpacity
                        onPress={() => setSelectedCategory(item)}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                          backgroundColor: isActive ? "#1C1C1E" : "#FFFFFF",
                          paddingHorizontal: 14,
                          paddingVertical: 8,
                          borderRadius: 20,
                          borderWidth: 1,
                          borderColor: isActive ? "#1C1C1E" : "#EAEAEA",
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: "600", color: isActive ? "#FFFFFF" : "#1C1C1E" }}>{item}</Text>
                        <View style={{ backgroundColor: isActive ? "rgba(255,255,255,0.25)" : "#F2F3F6", borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, fontWeight: "700", color: isActive ? "#FFFFFF" : "#8E8E93" }}>{count}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  }}
                />
              </View>
            )}

            <View style={{ paddingHorizontal: 16, marginTop: 24, marginBottom: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <View style={{ width: 4, height: 20, borderRadius: 2, backgroundColor: "#1C1C1E" }} />
                  <Text style={{ fontSize: 16, fontWeight: "700", color: "#1C1C1E" }}>All Products</Text>
                  {products.length > 0 && (
                    <Text style={{ fontSize: 12, color: "#8E8E93", fontWeight: "500" }}>({products.length})</Text>
                  )}
                </View>
                {products.length > 0 && (
                  <TouchableOpacity
                    onPress={() => setBaselineModal({ visible: true, value: "7" })}
                    style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#F2F3F6", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: "#EAEAEA" }}
                  >
                    <Ionicons name="options-outline" size={14} color="#1C1C1E" />
                    <Text style={{ fontSize: 11, fontWeight: "600", color: "#1C1C1E" }}>Set Baseline</Text>
                  </TouchableOpacity>
                )}
              </View>
              <Text style={{ fontSize: 12, color: "#8E8E93", marginTop: 4, marginLeft: 12 }}>Your shop inventory</Text>
            </View>
          </>
        )}
        ListEmptyComponent={() => (
          <View style={{ alignItems: "center", paddingVertical: 40 }}>
            <Ionicons name="cube-outline" size={48} color="#C7C7CC" />
            <Text style={{ fontSize: 14, color: "#8E8E93", marginTop: 12 }}>No products yet</Text>
            <Text style={{ fontSize: 12, color: "#C7C7CC", marginTop: 4 }}>Tap + to add your first product</Text>
          </View>
        )}
      />

      <TouchableOpacity onPress={() => setIsModalVisible(true)} style={{
        position: "absolute", right: 20, bottom: 20, width: 56, height: 56, borderRadius: 28,
        backgroundColor: "#000000", justifyContent: "center", alignItems: "center",
        shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 3.84, elevation: 5,
      }}>
        <Ionicons name="add" size={30} color="#FFFFFF" />
      </TouchableOpacity>

      <Modal animationType="fade" transparent={true} visible={isModalVisible} onRequestClose={() => setIsModalVisible(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", alignItems: "center", padding: 20 }}>
          <View style={{ backgroundColor: "#FFFFFF", borderRadius: 24, width: "100%", maxWidth: 340, padding: 24 }}>
            <Text style={{ fontSize: 18, fontWeight: "700", color: "#000000", textAlign: "center", marginBottom: 20 }}>Add to Inventory</Text>

            <TouchableOpacity onPress={() => { setIsModalVisible(false); setShowBarcodeScanner(true); }} style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "#EAEAEA", borderRadius: 16, padding: 14, marginBottom: 12 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "#F2F3F6", justifyContent: "center", alignItems: "center", marginRight: 12 }}>
                <Ionicons name="barcode-outline" size={20} color="#000000" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: "#1C1C1E" }}>Via Barcode</Text>
                <Text style={{ fontSize: 11, color: "#8E8E93", marginTop: 2 }}>Scan product barcode to lookup</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#8E8E93" />
            </TouchableOpacity>

            <TouchableOpacity onPress={async () => {
              setIsModalVisible(false);
              try {
                const camStatus = await ImagePicker.requestCameraPermissionsAsync();
                if (camStatus.status !== "granted") { Alert.alert("Permission needed"); return; }
                const res = await ImagePicker.launchCameraAsync({ quality: 0.6, allowsEditing: true });
                if (!res.canceled) {
                  setNewProduct({ name: "", price: "", baselineQty: "", category: "", barcode: "" });
                  setAddManualModal(true);
                }
              } catch (_e) { Alert.alert("Error", "Could not launch camera"); }
            }} style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "#EAEAEA", borderRadius: 16, padding: 14, marginBottom: 12 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "#F2F3F6", justifyContent: "center", alignItems: "center", marginRight: 12 }}>
                <Ionicons name="camera-outline" size={20} color="#000000" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: "#1C1C1E" }}>Via Camera</Text>
                <Text style={{ fontSize: 11, color: "#8E8E93", marginTop: 2 }}>Take a photo to create item</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#8E8E93" />
            </TouchableOpacity>

            <TouchableOpacity onPress={() => { setIsModalVisible(false); setNewProduct({ name: "", price: "", baselineQty: "", category: "", barcode: "" }); setAddManualModal(true); }} style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "#EAEAEA", borderRadius: 16, padding: 14, marginBottom: 20 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "#F2F3F6", justifyContent: "center", alignItems: "center", marginRight: 12 }}>
                <Ionicons name="document-text-outline" size={20} color="#000000" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: "#1C1C1E" }}>Manual Entry</Text>
                <Text style={{ fontSize: 11, color: "#8E8E93", marginTop: 2 }}>Fill in details yourself</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#8E8E93" />
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setIsModalVisible(false)} style={{ backgroundColor: "#F2F3F6", borderRadius: 12, height: 48, justifyContent: "center", alignItems: "center" }}>
              <Text style={{ fontSize: 14, fontWeight: "600", color: "#1C1C1E" }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal animationType="slide" transparent={true} visible={addManualModal} onRequestClose={() => setAddManualModal(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", padding: 20 }}>
          <View style={{ backgroundColor: "#FFFFFF", borderRadius: 20, padding: 20 }}>
            <Text style={{ fontSize: 18, fontWeight: "700", color: "#000", marginBottom: 16 }}>New Product</Text>
            <TextInput placeholder="Product name *" placeholderTextColor="#999" value={newProduct.name} onChangeText={(t) => setNewProduct((p) => ({ ...p, name: t }))} style={{ backgroundColor: "#F2F3F6", borderRadius: 10, padding: 12, marginBottom: 12, fontSize: 14, color: "#1C1C1E" }} />
            <TextInput placeholder="Price (Rs.) *" keyboardType="numeric" placeholderTextColor="#999" value={newProduct.price} onChangeText={(t) => setNewProduct((p) => ({ ...p, price: t }))} style={{ backgroundColor: "#F2F3F6", borderRadius: 10, padding: 12, marginBottom: 12, fontSize: 14, color: "#1C1C1E" }} />
            <TextInput placeholder="Daily stock quantity" keyboardType="numeric" placeholderTextColor="#999" value={newProduct.baselineQty} onChangeText={(t) => setNewProduct((p) => ({ ...p, baselineQty: t }))} style={{ backgroundColor: "#F2F3F6", borderRadius: 10, padding: 12, marginBottom: 12, fontSize: 14, color: "#1C1C1E" }} />
            <TextInput placeholder="Category" placeholderTextColor="#999" value={newProduct.category} onChangeText={(t) => setNewProduct((p) => ({ ...p, category: t }))} style={{ backgroundColor: "#F2F3F6", borderRadius: 10, padding: 12, marginBottom: 12, fontSize: 14, color: "#1C1C1E" }} />
            {newProduct.barcode ? <Text style={{ fontSize: 12, color: "#8E8E93", marginBottom: 12 }}>Barcode: {newProduct.barcode}</Text> : null}
            <View style={{ flexDirection: "row", gap: 10, justifyContent: "flex-end" }}>
              <TouchableOpacity onPress={() => setAddManualModal(false)} style={{ padding: 12 }}><Text style={{ color: "#8E8E93", fontWeight: "600" }}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity onPress={handleManualAdd} disabled={saving} style={{ backgroundColor: "#000", paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10 }}>
                {saving ? <ActivityIndicator color="#FFF" /> : <Text style={{ color: "#FFF", fontWeight: "700" }}>Create</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal animationType="fade" transparent={true} visible={restockModal.visible} onRequestClose={() => setRestockModal({ visible: false, product: null, quantity: "7" })}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", padding: 20 }}>
          <View style={{ backgroundColor: "#FFFFFF", borderRadius: 20, padding: 20 }}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
              <Ionicons name="cube-outline" size={24} color="#000" style={{ marginRight: 12 }} />
              <Text style={{ fontSize: 18, fontWeight: "700", color: "#1C1C1E" }}>Restock Product</Text>
            </View>
            <Text style={{ fontSize: 16, fontWeight: "600", color: "#1C1C1E", marginBottom: 4 }}>{restockModal.product?.name}</Text>
            <Text style={{ fontSize: 13, color: "#8E8E93", marginBottom: 16 }}>Current Stock: {restockModal.product?.stock || 0} units</Text>
            <TextInput placeholder="Quantity to add" keyboardType="numeric" placeholderTextColor="#999" value={restockModal.quantity} onChangeText={(t) => setRestockModal((s) => ({ ...s, quantity: t }))} style={{ backgroundColor: "#F2F3F6", borderRadius: 10, padding: 12, marginBottom: 16, fontSize: 16, color: "#1C1C1E" }} />
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
              <TouchableOpacity onPress={() => setRestockModal({ visible: false, product: null, quantity: "7" })} style={{ padding: 12 }}><Text style={{ color: "#8E8E93", fontWeight: "600" }}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity onPress={handleRestock} disabled={saving} style={{ backgroundColor: "#000", paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10, flexDirection: "row", alignItems: "center", gap: 8 }}>
                {saving ? <ActivityIndicator color="#FFF" size="small" /> : <><Ionicons name="add-circle" size={18} color="#FFF" /><Text style={{ color: "#FFF", fontWeight: "700" }}>Restock</Text></>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal animationType="slide" transparent={true} visible={editModal.visible} onRequestClose={() => setEditModal({ visible: false, product: null, price: "", baselineQty: "" })}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", padding: 20 }}>
          <View style={{ backgroundColor: "#FFFFFF", borderRadius: 20, padding: 20 }}>
            <Text style={{ fontSize: 18, fontWeight: "700", color: "#000", marginBottom: 4 }}>Edit Product</Text>
            <Text style={{ fontSize: 14, color: "#8E8E93", marginBottom: 16 }}>{editModal.product?.name}</Text>
            <TextInput placeholder="Price (Rs.)" keyboardType="numeric" placeholderTextColor="#999" value={editModal.price} onChangeText={(t) => setEditModal((s) => ({ ...s, price: t }))} style={{ backgroundColor: "#F2F3F6", borderRadius: 10, padding: 12, marginBottom: 12, fontSize: 14, color: "#1C1C1E" }} />
            <TextInput placeholder="Daily stock quantity" keyboardType="numeric" placeholderTextColor="#999" value={editModal.baselineQty} onChangeText={(t) => setEditModal((s) => ({ ...s, baselineQty: t }))} style={{ backgroundColor: "#F2F3F6", borderRadius: 10, padding: 12, marginBottom: 16, fontSize: 14, color: "#1C1C1E" }} />
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
              <TouchableOpacity onPress={() => setEditModal({ visible: false, product: null, price: "", baselineQty: "" })} style={{ padding: 12 }}><Text style={{ color: "#8E8E93", fontWeight: "600" }}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity onPress={handleEditSave} disabled={saving} style={{ backgroundColor: "#000", paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10 }}>
                {saving ? <ActivityIndicator color="#FFF" /> : <Text style={{ color: "#FFF", fontWeight: "700" }}>Save</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal animationType="slide" transparent={true} visible={addGlobalModal.visible} onRequestClose={() => setAddGlobalModal({ visible: false, product: null, price: "", baselineQty: "" })}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", padding: 20 }}>
          <View style={{ backgroundColor: "#FFFFFF", borderRadius: 20, padding: 20 }}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "#EFF6FF", justifyContent: "center", alignItems: "center", marginRight: 12 }}>
                <Ionicons name="cloud-download-outline" size={20} color="#2563EB" />
              </View>
              <Text style={{ fontSize: 18, fontWeight: "700", color: "#1C1C1E" }}>Add from Catalog</Text>
            </View>
            <Text style={{ fontSize: 16, fontWeight: "600", color: "#1C1C1E", marginBottom: 2 }}>{addGlobalModal.product?.name}</Text>
            {addGlobalModal.product?.brand ? <Text style={{ fontSize: 13, color: "#8E8E93", marginBottom: 12 }}>{addGlobalModal.product.brand}</Text> : <View style={{ marginBottom: 12 }} />}
            <TextInput placeholder="Selling Price (Rs.)" keyboardType="numeric" placeholderTextColor="#999" value={addGlobalModal.price} onChangeText={(t) => setAddGlobalModal((s) => ({ ...s, price: t }))} style={{ backgroundColor: "#F2F3F6", borderRadius: 10, padding: 12, marginBottom: 12, fontSize: 14, color: "#1C1C1E" }} />
            <TextInput placeholder="Stock Quantity" keyboardType="numeric" placeholderTextColor="#999" value={addGlobalModal.baselineQty} onChangeText={(t) => setAddGlobalModal((s) => ({ ...s, baselineQty: t }))} style={{ backgroundColor: "#F2F3F6", borderRadius: 10, padding: 12, marginBottom: 16, fontSize: 14, color: "#1C1C1E" }} />
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
              <TouchableOpacity onPress={() => setAddGlobalModal({ visible: false, product: null, price: "", baselineQty: "" })} style={{ padding: 12 }}><Text style={{ color: "#8E8E93", fontWeight: "600" }}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity onPress={handleAddFromGlobal} disabled={saving} style={{ backgroundColor: "#f59e0b", paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10, flexDirection: "row", alignItems: "center", gap: 8 }}>
                {saving ? <ActivityIndicator color="#FFF" size="small" /> : <><Ionicons name="add-circle" size={18} color="#FFF" /><Text style={{ color: "#FFF", fontWeight: "700" }}>Add</Text></>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal animationType="fade" transparent={true} visible={baselineModal.visible} onRequestClose={() => setBaselineModal({ visible: false, value: "7" })}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", padding: 20 }}>
          <View style={{ backgroundColor: "#FFFFFF", borderRadius: 20, padding: 20 }}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "#F0FDF4", justifyContent: "center", alignItems: "center", marginRight: 12 }}>
                <Ionicons name="options-outline" size={20} color="#16A34A" />
              </View>
              <Text style={{ fontSize: 18, fontWeight: "700", color: "#1C1C1E" }}>Set All Baseline</Text>
            </View>
            <Text style={{ fontSize: 13, color: "#8E8E93", marginBottom: 12 }}>Set the baseline (daily stock) quantity for all {products.length} products at once.</Text>
            <TextInput placeholder="Baseline quantity" keyboardType="numeric" placeholderTextColor="#999" value={baselineModal.value} onChangeText={(t) => setBaselineModal((s) => ({ ...s, value: t }))} style={{ backgroundColor: "#F2F3F6", borderRadius: 10, padding: 12, marginBottom: 16, fontSize: 16, color: "#1C1C1E", fontWeight: "600" }} />
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
              <TouchableOpacity onPress={() => setBaselineModal({ visible: false, value: "7" })} style={{ padding: 12 }}><Text style={{ color: "#8E8E93", fontWeight: "600" }}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity onPress={handleSetAllBaseline} disabled={saving} style={{ backgroundColor: "#16A34A", paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10, flexDirection: "row", alignItems: "center", gap: 8 }}>
                {saving ? <ActivityIndicator color="#FFF" size="small" /> : <><Ionicons name="checkmark-circle" size={18} color="#FFF" /><Text style={{ color: "#FFF", fontWeight: "700" }}>Update All</Text></>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <BarcodeScanner visible={showBarcodeScanner} onClose={() => setShowBarcodeScanner(false)} onScan={handleBarcodeScan} colors={{ card: "#FFF", text: "#1C1C1E", subtext: "#8E8E93", accent: "#0EA5E9", border: "#EAEAEA", inputBg: "#F2F3F6" }} />
    </SafeAreaView>
  );
}
