import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from "expo-constants";
import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from "expo-secure-store";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  StatusBar,
  useColorScheme
} from "react-native";
import { Picker } from '@react-native-picker/picker';
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from '@expo/vector-icons';

// Import the Stock Selection component and Barcode Scanner
import StockSelectionModal from '../stock';
import BarcodeScanner from '../../components/BarcodeScanner';
import inventoryApi from '../../services/inventoryApi';

const BACKEND_URL = Constants.expoConfig?.extra?.BACKEND_URL;

// Product categories
const PRODUCT_CATEGORIES = [
  'Produce',
  'Beverages',
  'Snacks',
  'Spices',
  'Dairy',
  'Daily Needs',
  'Groceries'
];

// Theme Colors - Dynamic based on color scheme
const getTheme = (isDark) => ({
  background: isDark ? '#0D0D0F' : '#F8F9FB',
  card: isDark ? '#1C1C1E' : '#FFFFFF',
  cardFooter: isDark ? '#252529' : '#F3F4F6',
  text: isDark ? '#FFFFFF' : '#18181B',
  subtext: isDark ? '#A1A1AA' : '#71717A',
  accent: isDark ? '#22D3EE' : '#0EA5E9', // Cyan
  placeholder: isDark ? '#52525B' : '#A1A1AA',
  border: isDark ? '#27272A' : '#E4E4E7',
  button: isDark ? '#22D3EE' : '#0EA5E9',
  buttonText: isDark ? '#000000' : '#FFFFFF',
  danger: '#EF4444',
  warning: '#EAB308',
  inputBg: isDark ? '#27272A' : '#F4F4F5',
  successBg: isDark ? '#131F25' : '#ECFDF5',
  successBorder: isDark ? '#1E293B' : '#A7F3D0'
});

function ProductCustomize() {
  // Detect color scheme
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const THEME = getTheme(isDark);
  // State
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [shopId, setShopId] = useState(null);
  const [token, setToken] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [prices, setPrices] = useState({});
  const [baselineQtys, setBaselineQtys] = useState({});
  const [stocks, setStocks] = useState({});
  const [savingIds, setSavingIds] = useState({});
  const [myProducts, setMyProducts] = useState([]);
  const [myProductsMap, setMyProductsMap] = useState({});
  
  const [globalProducts, setGlobalProducts] = useState([]);
  const [, setLoadingGlobal] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState(null);

  const [viewMode, setViewMode] = useState("my"); // "my" | "global"

  // Modals
  const [addGlobalModal, setAddGlobalModal] = useState({ visible: false, product: null, price: "", baselineQty: "" });
  const [showStockSelection, setShowStockSelection] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);
  const [barcodeRestockModal, setBarcodeRestockModal] = useState({ visible: false, product: null, quantity: "" });
  
  const [newProduct, setNewProduct] = useState({ name: '', description: '', category: '', price: '', baselineQty: '', barcode: '', image: '' });
  const [hasImagePermission, setHasImagePermission] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState(false);
  const [addErrors, setAddErrors] = useState({});

  const API_BASE = (BACKEND_URL || "").replace(/\/$/, "") + "/api/shopkeeper";

  // --- Permissions & Auth ---
  useEffect(() => {
    async function loadAuth() {
      try {
        const savedToken = await SecureStore.getItemAsync("shopkeeperToken");
        const savedUserId = await AsyncStorage.getItem("userId");
        if (savedToken && savedUserId) {
          setToken(savedToken);
          setShopId(Number(savedUserId));
        }
      } catch (err) {
        console.log("Products: Auth load error:", err);
      } finally {
        setAuthLoading(false);
      }
    }
    loadAuth();

    (async () => {
      try {
        const libStatus = await ImagePicker.requestMediaLibraryPermissionsAsync();
        setHasImagePermission(libStatus.status === 'granted');
        const camStatus = await ImagePicker.requestCameraPermissionsAsync();
        setHasCameraPermission(camStatus.status === 'granted');
      } catch (_err) {}
    })();
  }, []);

  // --- Fetch Helper ---
  const fetchJson = useCallback(async (url, opts = {}, timeoutMs = 15000) => {
    const headers = new Headers(opts.headers || {});
    if (token) headers.set('Authorization', `Bearer ${token}`);

    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const finalOpts = { ...opts, headers, signal: controller.signal };
      const res = await fetch(url, finalOpts);
      clearTimeout(id);

      const text = await res.text();
      const contentType = res.headers.get("content-type") || "";
      let data = null;

      if (contentType.includes("application/json") || text.trim().startsWith("{") || text.trim().startsWith("[")) {
        try {
          data = JSON.parse(text);
        } catch (err) {
          throw new Error(`Failed to parse JSON: ${err.message}`);
        }
      } else {
        if (res.status === 204) return null;
        throw new Error(`Non-JSON response`);
      }

      if (!res.ok) {
        if (res.status === 403 && data?.verification_status) {
          setVerificationStatus(data.verification_status);
          throw new Error('VERIFICATION_REQUIRED');
        }
        const serverMsg = (data && data.message) ? data.message : JSON.stringify(data);
        throw new Error(`HTTP ${res.status}: ${serverMsg}`);
      }
      
      if (verificationStatus !== 'approved' && verificationStatus !== null) {
        setVerificationStatus('approved');
      }

      return data;
    } catch (err) {
      if (err.name === 'AbortError') throw new Error(`Timeout`);
      throw err;
    }
  }, [token, verificationStatus]);

  // --- Data Loading ---
  const refreshProducts = useCallback(async () => {
    if (!shopId || !token) return;
    try {
      if (myProducts.length === 0) setLoading(true);
      
      try {
        const myData = await fetchJson(`${API_BASE}/products`);
        const products = myData.products || [];
        setMyProducts(products);
        
        const mp = {};
        const pPrices = {};
        const pBaselineQtys = {};
        const pStocks = {};
        products.forEach((p) => { 
          mp[p.id] = p; 
          pPrices[p.id] = p.price != null ? String(p.price) : "";
          pBaselineQtys[p.id] = p.baselineQty != null ? String(p.baselineQty) : "";
          pStocks[p.id] = p.stock != null ? String(p.stock) : "";
        });
        setMyProductsMap(mp);
        setPrices(pPrices);
        setBaselineQtys(pBaselineQtys);
        setStocks(pStocks);
      } catch (err) {
        if (err.message !== 'VERIFICATION_REQUIRED') {
          console.log("Error fetching my products:", err);
        }
      }

      try {
        setLoadingGlobal(true);
        const gdata = await fetchJson(`${API_BASE}/global-products`);
        setGlobalProducts(gdata.products || []);
      } catch (_err) {
        console.log("Error fetching global products:", _err);
      } finally {
        setLoadingGlobal(false);
      }
    } catch (err) {
      Alert.alert("Error", "Failed to load products: " + (err.message || err));
    } finally {
      setLoading(false);
    }
  }, [shopId, token, fetchJson, API_BASE, myProducts.length]);

  useEffect(() => {
    if (shopId && token) {
        refreshProducts();
    }
  }, [shopId, token, refreshProducts]);

  // --- Filtering ---
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    const list = viewMode === "global" ? globalProducts : myProducts;
    return (list || []).filter((p) => (p.name || "").toLowerCase().includes(q));
  }, [search, myProducts, globalProducts, viewMode]);

  // --- Actions ---
  async function saveProduct(productId, priceVal, baselineQtyVal, stockVal) {
    if (!token) { Alert.alert('Not authenticated'); return; }
    setSavingIds((s) => ({ ...s, [productId]: true }));
    try {
      const updates = {};
      if (priceVal !== "" && priceVal !== null) {
        const pnum = Number(priceVal);
        if (Number.isNaN(pnum) || pnum < 0) { Alert.alert('Invalid price'); setSavingIds((s) => ({ ...s, [productId]: false })); return; }
        updates.price = pnum;
      }
      if (baselineQtyVal !== "" && baselineQtyVal !== null) {
        const bnum = Number(baselineQtyVal);
        if (Number.isNaN(bnum) || bnum < 0) { Alert.alert('Invalid baseline quantity'); setSavingIds((s) => ({ ...s, [productId]: false })); return; }
        updates.baselineQty = bnum;
      }
      if (stockVal !== "" && stockVal !== null) {
        const snum = Number(stockVal);
        if (Number.isNaN(snum) || snum < 0) { Alert.alert('Invalid stock'); setSavingIds((s) => ({ ...s, [productId]: false })); return; }
        updates.stock = snum;
      }

      if (Object.keys(updates).length === 0) {
        Alert.alert('No changes', 'Please change price, baseline quantity, or stock before saving');
        setSavingIds((s) => ({ ...s, [productId]: false }));
        return;
      }

      const data = await fetchJson(`${API_BASE}/products/${productId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updates) });
      if (data.success) {
        Alert.alert('Updated', 'Product saved successfully');
        setMyProducts((prev) => prev.map((p) => p.id === productId ? { ...p, ...updates } : p));
        setMyProductsMap((m) => ({ ...(m || {}), [productId]: { ...(m[productId] || {}), ...(updates) } }));
      } else {
        Alert.alert('Failed', data.message || 'Could not save product');
      }
    } catch (err) {
      Alert.alert('Error', err.message || String(err));
    } finally {
      setSavingIds((s) => ({ ...s, [productId]: false }));
    }
  }

  async function deleteProduct(productId) {
    Alert.alert('Delete product', 'Delete this product permanently?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
          setSavingIds((s) => ({ ...s, [productId]: true }));
          try {
            const data = await fetchJson(`${API_BASE}/products/${productId}`, { method: 'DELETE' });
            if (data.success) {
              setMyProducts((prev) => prev.filter((p) => p.id !== productId));
              const mp = { ...myProductsMap }; delete mp[productId]; setMyProductsMap(mp);
            } else {
              Alert.alert('Failed', data.message || 'Could not delete product');
            }
          } catch (err) {
            Alert.alert('Error', err.message || String(err));
          } finally {
            setSavingIds((s) => ({ ...s, [productId]: false }));
          }
        }
      }
    ]);
  }

  async function addProduct() {
    if (!token) return;
    const errs = {};
    if (!newProduct.name || !newProduct.name.trim()) errs.name = 'Name is required';
    const parsedPrice = newProduct.price === '' ? null : Number(newProduct.price);
    const parsedBaselineQty = newProduct.baselineQty === '' ? 0 : Number(newProduct.baselineQty);
    const parsedStock = newProduct.stock === '' ? parsedBaselineQty : Number(newProduct.stock);
    if (parsedPrice == null || Number.isNaN(parsedPrice) || parsedPrice < 0) errs.price = 'Valid price required';
    if (Number.isNaN(parsedBaselineQty) || parsedBaselineQty < 0) errs.baselineQty = 'Valid baseline quantity required';
    if (Number.isNaN(parsedStock) || parsedStock < 0) errs.stock = 'Valid stock required';
    
    setAddErrors(errs);
    if (Object.keys(errs).length > 0) return;
    
    setSavingIds((s) => ({ ...s, add: true }));
    try {
      let data;
      const isLocalImage = newProduct.image && !String(newProduct.image).startsWith('http');
      
      if (isLocalImage) {
        const form = new FormData();
        form.append('name', newProduct.name);
        form.append('description', newProduct.description || '');
        form.append('category', newProduct.category || '');
        form.append('price', String(newProduct.price));
        form.append('baselineQty', String(parsedBaselineQty));
        form.append('stock', String(parsedStock));
        if (newProduct.barcode && newProduct.barcode.trim()) {
          form.append('barcode', newProduct.barcode.trim());
        }
        
        const uri = newProduct.image;
        const uriParts = uri.split('.');
        const ext = uriParts.length > 1 ? uriParts[uriParts.length - 1].split('?')[0] : 'jpg';
        const mimeType = ext.toLowerCase() === 'png' ? 'image/png' : 'image/jpeg';
        form.append('image', { uri: uri, name: `photo.${ext}`, type: mimeType });

        const res = await fetch(`${API_BASE}/products`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
        const text = await res.text();
        data = text ? JSON.parse(text) : {};
        if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      } else {
        const body = {
          name: newProduct.name,
          description: newProduct.description,
          category: newProduct.category,
          price: Number(newProduct.price),
          baselineQty: parsedBaselineQty,
          stock: parsedStock,
          image: newProduct.image || null,
        };
        if (newProduct.barcode && newProduct.barcode.trim()) {
          body.barcode = newProduct.barcode.trim();
        }
        data = await fetchJson(`${API_BASE}/products`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      }

      if (data.success) {
        Alert.alert('Added', 'Product created');
        const created = { 
          id: data.id, 
          shop_id: shopId, 
          name: newProduct.name, 
          description: newProduct.description, 
          category: newProduct.category, 
          price: parsedPrice, 
          baselineQty: parsedBaselineQty,
          stock: parsedStock,
          image: newProduct.image || (data.product && data.product.image) || null 
        };
        
        setMyProducts((prev) => [created, ...prev]);
        setMyProductsMap((m) => ({ ...(m || {}), [created.id]: created }));
        setPrices((p) => ({ ...(p || {}), [created.id]: String(parsedPrice) }));
        setBaselineQtys((b) => ({ ...(b || {}), [created.id]: String(parsedBaselineQty) }));
        setStocks((s) => ({ ...(s || {}), [created.id]: String(parsedStock) }));
        
        setNewProduct({ name: '', description: '', category: '', price: '', baselineQty: '', stock: '', barcode: '', image: '' });
        setShowAddModal(false);
        refreshProducts().catch(() => {});
      } else {
        Alert.alert('Failed', data.message || 'Could not add product');
      }
    } catch (err) {
      Alert.alert('Error', err.message || String(err));
    } finally {
      setSavingIds((s) => ({ ...s, add: false }));
    }
  }

  async function addFromGlobalConfirm() {
    const { product, price, baselineQty } = addGlobalModal;
    if (!product) return;
    if (baselineQty === "" || baselineQty == null) { Alert.alert('Baseline quantity required'); return; }
    const parsedBaselineQty = Number(baselineQty);
    if (Number.isNaN(parsedBaselineQty) || parsedBaselineQty < 0) { Alert.alert('Invalid baseline quantity'); return; }
    const parsedPrice = price === "" || price == null ? null : Number(price);
    
    setSavingIds((s) => ({ ...s, addGlobal: true }));
    try {
      const body = { global_product_id: product.id, price: parsedPrice, baselineQty: parsedBaselineQty };
      const data = await fetchJson(`${API_BASE}/products/from-global`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (data.success) {
        Alert.alert('Added', 'Product added to your catalog');
        if (data.product) {
          setMyProducts((prev) => [data.product, ...prev]);
          setMyProductsMap((m) => ({ ...(m || {}), [data.product.id]: data.product }));
          setPrices((p) => ({ ...(p || {}), [data.product.id]: String(data.product.price) }));
          setBaselineQtys((b) => ({ ...(b || {}), [data.product.id]: String(data.product.baselineQty) }));
        } else {
          await refreshProducts();
        }
        setAddGlobalModal({ visible: false, product: null, price: "", baselineQty: "" });
        setViewMode("my");
      } else {
        Alert.alert('Failed', data.message || 'Could not add product');
      }
    } catch (err) {
      Alert.alert('Error', err.message || String(err));
    } finally {
      setSavingIds((s) => ({ ...s, addGlobal: false }));
    }
  }

  async function pickImageForNew() {
    if (!hasImagePermission) {
        Alert.alert('Permission', 'Please allow gallery access to pick images');
        return;
    }
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ 
        mediaTypes: ImagePicker.MediaTypeOptions.Images, 
        quality: 0.7, 
        allowsEditing: true 
      });
      if (!res.canceled) {
        const uri = res.uri || res.assets[0]?.uri;
        if (uri) setNewProduct((p) => ({ ...p, image: uri }));
      }
    } catch (err) {}
  }

  // Handle barcode scan result
  async function handleBarcodeScan(barcode) {
    setShowBarcodeScanner(false);
    
    if (!barcode || !shopId) return;
    
    try {
      setSavingIds((s) => ({ ...s, barcodeLookup: true }));
      
      // Lookup product by barcode
      const result = await inventoryApi.lookupBarcode(barcode);
      
      if (result.success && result.product) {
        const product = result.product;
        
        // Check if product already exists in shop
        if (result.source === 'shop_product') {
          // Product exists - show restock modal
          setBarcodeRestockModal({
            visible: true,
            product: product,
            quantity: "10"
          });
        } else {
          // Product from global catalog - add to shop
          Alert.alert(
            'Product Found',
            `${product.name}\nPrice: ₹${product.price || 0}\n\nAdd to your shop?`,
            [
              { text: 'Cancel', style: 'cancel' },
              { 
                text: 'Add', 
                onPress: () => {
                  setAddGlobalModal({
                    visible: true,
                    product: product,
                    price: product.price ? String(product.price) : "",
                    baselineQty: "10"
                  });
                }
              }
            ]
          );
        }
      } else {
        Alert.alert(
          'Product Not Found',
          `Barcode: ${barcode}\n\nProduct not found in catalog. Add manually?`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Add Manually', onPress: () => setShowAddModal(true) }
          ]
        );
      }
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to lookup barcode');
    } finally {
      setSavingIds((s) => ({ ...s, barcodeLookup: false }));
    }
  }

  // Handle restock from barcode
  async function handleBarcodeRestock() {
    const { product, quantity } = barcodeRestockModal;
    if (!product || !quantity) return;
    
    const parsedQty = Number(quantity);
    if (Number.isNaN(parsedQty) || parsedQty <= 0) {
      Alert.alert('Invalid Quantity', 'Please enter a valid quantity');
      return;
    }
    
    try {
      setSavingIds((s) => ({ ...s, barcodeRestock: true }));
      
      const result = await inventoryApi.restockProduct(product.barcode, parsedQty, shopId);
      
      if (result.success) {
        Alert.alert('Success', `Added ${parsedQty} units to ${product.name}`);
        setBarcodeRestockModal({ visible: false, product: null, quantity: "" });
        
        // Refresh products to show updated stock
        await refreshProducts();
      } else {
        Alert.alert('Failed', result.message || 'Could not restock product');
      }
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to restock product');
    } finally {
      setSavingIds((s) => ({ ...s, barcodeRestock: false }));
    }
  }

  // Handle actions from the StockSelectionModal
  async function handleSelectionMode(mode) {
    setShowStockSelection(false);
    
    if (mode === 'manual') {
        setShowAddModal(true);
    } else if (mode === 'camera') {
        if (!hasCameraPermission) {
            Alert.alert('Permission Required', 'Camera access is needed to add products via camera.');
            return;
        }
        try {
            const res = await ImagePicker.launchCameraAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                quality: 0.6,
                allowsEditing: true,
            });
            
            if (!res.canceled) {
                const uri = res.uri || res.assets[0]?.uri;
                if (uri) {
                    setNewProduct(p => ({ ...p, image: uri }));
                    // Slight delay to allow modal to close smoothly before opening form
                    setTimeout(() => setShowAddModal(true), 500);
                }
            }
        } catch (err) {
            Alert.alert('Camera Error', 'Could not launch camera');
        }
    } else if (mode === 'barcode') {
        setShowBarcodeScanner(true);
    }
  }

  if (authLoading || loading) {
    return (
      <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: THEME.background }}>
        <ActivityIndicator size="large" color={THEME.accent} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: THEME.background }}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={THEME.background} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 }}>
          {/* Header Row */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <View>
              <Text style={{ fontSize: 26, fontWeight: '800', color: THEME.text }}>Inventory</Text>
              <Text style={{ color: THEME.subtext, fontSize: 14 }}>
                {viewMode === "my" ? `${myProducts.length} in your catalog` : `${globalProducts.length} global products`}
              </Text>
            </View>
            
            <TouchableOpacity 
              onPress={() => setShowStockSelection(true)} 
              style={{ backgroundColor: THEME.button, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 6 }}
            >
              <Ionicons name="add" size={20} color={THEME.buttonText} />
              <Text style={{ color: THEME.buttonText, fontWeight: '700', fontSize: 14 }}>Add Product</Text>
            </TouchableOpacity>
          </View>

          {/* Search & Toggle */}
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 12 }}>
            <View style={{ flex: 1, position: 'relative' }}>
                <View style={{ position: 'absolute', left: 14, top: 14, zIndex: 1 }}>
                    <Ionicons name="search" size={20} color={THEME.subtext} />
                </View>
                <TextInput
                    placeholder={viewMode === "my" ? "Search inventory..." : "Search global..."}
                    placeholderTextColor={THEME.subtext}
                    value={search}
                    onChangeText={setSearch}
                    style={{ 
                        backgroundColor: THEME.border, 
                        color: THEME.text, 
                        borderRadius: 12, 
                        paddingVertical: 12, 
                        paddingLeft: 44, 
                        paddingRight: 12, 
                        fontSize: 16 
                    }}
                />
            </View>
            <View style={{ flexDirection: 'row', backgroundColor: THEME.border, borderRadius: 12, padding: 4 }}>
                <TouchableOpacity onPress={() => setViewMode("my")} style={{ paddingHorizontal: 12, paddingVertical: 8, backgroundColor: viewMode === 'my' ? THEME.card : 'transparent', borderRadius: 8 }}>
                   <Text style={{ color: viewMode === 'my' ? THEME.text : THEME.subtext, fontWeight: '600', fontSize: 12 }}>My</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setViewMode("global")} style={{ paddingHorizontal: 12, paddingVertical: 8, backgroundColor: viewMode === 'global' ? THEME.card : 'transparent', borderRadius: 8 }}>
                   <Text style={{ color: viewMode === 'global' ? THEME.text : THEME.subtext, fontWeight: '600', fontSize: 12 }}>Global</Text>
                </TouchableOpacity>
            </View>
          </View>

          {/* Restocking Banner (Only in My View) */}
          {viewMode === "my" && (
            <View style={{ marginBottom: 8, backgroundColor: THEME.successBg, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: THEME.successBorder, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Ionicons name="sync-circle" size={32} color={THEME.accent} />
                <View style={{ flex: 1 }}>
                    <Text style={{ color: THEME.accent, fontWeight: '700', fontSize: 15, marginBottom: 2 }}>Automatic Restocking Enabled</Text>
                    <Text style={{ color: THEME.subtext, fontSize: 13 }}>Low stock will be automatically reordered to baseline</Text>
                </View>
            </View>
          )}
        </View>

        {/* Product List */}
        <FlatList
          data={filtered}
          keyExtractor={(item) => (viewMode === "global" ? `g-${item.id}` : String(item.id))}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 100 }}
          renderItem={({ item }) => {
            const isGlobal = viewMode === "global";
            const categoryDisplay = item.category || item.category_name || (typeof item.description === "string" ? item.description.split("\n")[0] : "") || "Uncategorized";
            
            const price = isGlobal ? "" : (prices[item.id] ?? (item.price != null ? String(item.price) : ""));
            const baselineQty = isGlobal ? "" : (baselineQtys[item.id] ?? (item.baselineQty != null ? String(item.baselineQty) : ""));
            const stock = isGlobal ? "" : (stocks[item.id] ?? (item.stock != null ? String(item.stock) : ""));
            const currentStock = item.stock != null ? item.stock : 0;
            const lowStock = currentStock < 10;

            return (
              <View style={{ backgroundColor: THEME.card, borderRadius: 16, marginBottom: 16, overflow: 'hidden', borderWidth: 1, borderColor: THEME.border }}>
                <View style={{ flexDirection: 'row', padding: 16 }}>
                    {/* Image Column */}
                    <View style={{ alignItems: 'center', marginRight: 16 }}>
                        <Image source={{ uri: item.image }} style={{ width: 80, height: 80, borderRadius: 12, backgroundColor: THEME.border }} />
                        {!isGlobal && (
                            <View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center' }}>
                                <Text style={{ color: THEME.text, fontWeight: '600', fontSize: 12 }}>- 5 </Text>
                                <Ionicons name="arrow-forward" size={12} color={THEME.subtext} />
                            </View>
                        )}
                    </View>

                    {/* Info Column */}
                    <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <View style={{ flex: 1 }}>
                                <Text style={{ color: THEME.text, fontSize: 17, fontWeight: '700', marginBottom: 4 }}>{item.name}</Text>
                                <Text style={{ color: THEME.subtext, fontSize: 14 }}>{categoryDisplay}</Text>
                            </View>
                            <Text style={{ color: THEME.subtext, fontSize: 12 }}>ID: {item.id}</Text>
                        </View>

                        {!isGlobal && (
                            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, marginBottom: 12 }}>
                                <Ionicons name="refresh-circle" size={16} color={THEME.accent} style={{ marginRight: 4 }} />
                                <Text style={{ color: THEME.accent, fontSize: 12, fontWeight: '600' }}>Auto Restocking: On</Text>
                            </View>
                        )}

                        {/* Daily Baseline, Stock & Price Section */}
                        {!isGlobal && (
                            <View style={{ marginTop: 8, gap: 10 }}>
                                {/* Daily Baseline Input */}
                                <View>
                                    <Text style={{ color: THEME.subtext, fontSize: 12, marginBottom: 6, fontWeight: '600' }}>Daily Baseline Quantity</Text>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                        <View style={{ flex: 1, backgroundColor: THEME.inputBg, borderRadius: 10, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, borderWidth: 1.5, borderColor: THEME.border }}>
                                            <TextInput 
                                                value={baselineQty}
                                                onChangeText={(t) => setBaselineQtys(b => ({...b, [item.id]: t}))}
                                                keyboardType="numeric"
                                                placeholder="Enter daily limit"
                                                placeholderTextColor={THEME.placeholder}
                                                style={{ color: THEME.text, flex: 1, paddingVertical: 12, fontSize: 16, fontWeight: '600' }}
                                            />
                                            <Text style={{ color: THEME.subtext, fontSize: 14, fontWeight: '500' }}>units</Text>
                                        </View>
                                    </View>
                                </View>

                                {/* Current Stock Input */}
                                <View>
                                    <Text style={{ color: THEME.subtext, fontSize: 12, marginBottom: 6, fontWeight: '600' }}>Current Stock</Text>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                        <View style={{ flex: 1, backgroundColor: THEME.inputBg, borderRadius: 10, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, borderWidth: 1.5, borderColor: THEME.border }}>
                                            <TextInput 
                                                value={stock}
                                                onChangeText={(t) => setStocks(s => ({...s, [item.id]: t}))}
                                                keyboardType="numeric"
                                                placeholder="Enter current stock"
                                                placeholderTextColor={THEME.placeholder}
                                                style={{ color: THEME.text, flex: 1, paddingVertical: 12, fontSize: 16, fontWeight: '600' }}
                                            />
                                            <Text style={{ color: THEME.subtext, fontSize: 14, fontWeight: '500' }}>units</Text>
                                        </View>
                                        <TouchableOpacity 
                                            onPress={() => saveProduct(item.id, price, baselineQty, stock)} 
                                            disabled={!!savingIds[item.id]}
                                            style={{ backgroundColor: THEME.button, paddingVertical: 12, paddingHorizontal: 18, borderRadius: 10, minWidth: 70, alignItems: 'center' }}
                                        >
                                            {savingIds[item.id] ? <ActivityIndicator color={THEME.buttonText} size="small" /> : <Text style={{ color: THEME.buttonText, fontWeight: '700', fontSize: 14 }}>Save</Text>}
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                {/* Price & Delete Row */}
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                                        <Text style={{ color: THEME.subtext, fontSize: 13, marginRight: 8, fontWeight: '600' }}>Price:</Text>
                                        <View style={{ backgroundColor: THEME.inputBg, borderRadius: 8, borderWidth: 1.5, borderColor: THEME.border, paddingHorizontal: 12, paddingVertical: 8, minWidth: 80 }}>
                                            <TextInput 
                                                value={price}
                                                onChangeText={(t) => setPrices(p => ({...p, [item.id]: t}))}
                                                keyboardType="numeric"
                                                placeholder="0"
                                                placeholderTextColor={THEME.placeholder}
                                                style={{ color: THEME.text, fontSize: 15, fontWeight: '600', textAlign: 'right' }}
                                            />
                                        </View>
                                        <Text style={{ color: THEME.subtext, fontSize: 13, marginLeft: 6 }}>₹</Text>
                                    </View>
                                    <TouchableOpacity 
                                        onPress={() => deleteProduct(item.id)} 
                                        style={{ backgroundColor: THEME.dangerBg || '#fee', padding: 10, borderRadius: 8, marginLeft: 12 }}
                                    >
                                        <Ionicons name="trash-outline" color={THEME.danger} size={20} />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}

                        {/* Reorder Warning */}
                        {!isGlobal && lowStock && (
                            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
                                <Ionicons name="alert-circle-outline" size={16} color={THEME.warning} style={{ marginRight: 4 }} />
                                <Text style={{ color: THEME.warning, fontSize: 12, fontWeight: '600' }}>Reorder Soon</Text>
                            </View>
                        )}
                    </View>
                </View>

                {/* Card Footer */}
                {!isGlobal && (
                    <View style={{ backgroundColor: THEME.cardFooter, paddingVertical: 10, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View>
                            <Text style={{ color: THEME.accent, fontWeight: '600', fontSize: 13 }}>Daily Baseline: {baselineQty || '...'} units</Text>
                            <Text style={{ color: THEME.subtext, fontSize: 11, marginTop: 2 }}>Current Stock: {currentStock} units</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={THEME.subtext} />
                    </View>
                )}
                {isGlobal && (
                   <View style={{ padding: 16, paddingTop: 0 }}>
                      <TouchableOpacity 
                        onPress={() => setAddGlobalModal({ visible: true, product: item, price: item.price ? String(item.price) : "", baselineQty: "10" })}
                        style={{ backgroundColor: THEME.button, padding: 12, borderRadius: 12, alignItems: 'center' }}
                      >
                          <Text style={{ color: THEME.buttonText, fontWeight: '700' }}>Add to my shop</Text>
                      </TouchableOpacity>
                   </View>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={{ alignItems: "center", padding: 32 }}>
              <Text style={{ color: THEME.subtext, fontWeight: '600' }}>No items found.</Text>
            </View>
          }
        />

        {/* Stock Selection Modal */}
        <StockSelectionModal 
            visible={showStockSelection}
            onClose={() => setShowStockSelection(false)}
            onSelect={handleSelectionMode}
            colors={THEME}
        />

        {/* Manual Add Product Modal */}
        <Modal visible={showAddModal} animationType="slide" transparent={true} onRequestClose={() => setShowAddModal(false)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 20 }}>
            <View style={{ backgroundColor: THEME.card, borderRadius: 20, padding: 20 }}>
              <Text style={{ color: THEME.text, fontSize: 20, fontWeight: '800', marginBottom: 16 }}>New Product</Text>
              
              <TextInput placeholder="Name" value={newProduct.name} onChangeText={t => setNewProduct(p=>({...p,name:t}))} placeholderTextColor={THEME.placeholder} style={{ backgroundColor: THEME.inputBg, color: THEME.text, borderRadius: 10, padding: 12, marginBottom: 4 }} />
              {addErrors.name && <Text style={{color: THEME.danger, fontSize: 12, marginBottom: 8, marginLeft: 4}}>{addErrors.name}</Text>}
              {!addErrors.name && <View style={{height: 12}} />}

              <View style={{ backgroundColor: THEME.inputBg, borderRadius: 10, marginBottom: 12, overflow:'hidden', borderWidth: 1, borderColor: THEME.border }}>
                <Picker 
                  selectedValue={newProduct.category} 
                  onValueChange={v => setNewProduct(p=>({...p,category:v}))} 
                  style={{ color: THEME.text, height: 50 }} 
                  dropdownIconColor={THEME.text}
                  itemStyle={{ color: THEME.text }}
                >
                  <Picker.Item label="Select Category" value="" />
                  {PRODUCT_CATEGORIES.map(c => <Picker.Item key={c} label={c} value={c} />)}
                </Picker>
              </View>

              <TextInput placeholder="Price" keyboardType="numeric" value={newProduct.price} onChangeText={t => setNewProduct(p=>({...p,price:t}))} placeholderTextColor={THEME.placeholder} style={{ backgroundColor: THEME.inputBg, color: THEME.text, borderRadius: 10, padding: 12, marginBottom: 4 }} />
              {addErrors.price && <Text style={{color: THEME.danger, fontSize: 12, marginBottom: 8, marginLeft: 4}}>{addErrors.price}</Text>}
              {!addErrors.price && <View style={{height: 12}} />}

              <TextInput 
                placeholder="Daily Baseline Quantity (auto-restock limit)" 
                keyboardType="numeric" 
                value={newProduct.baselineQty} 
                onChangeText={t => setNewProduct(p=>({...p,baselineQty:t}))} 
                placeholderTextColor={THEME.placeholder} 
                style={{ backgroundColor: THEME.inputBg, color: THEME.text, borderRadius: 10, padding: 12, marginBottom: 4 }} 
              />
              {addErrors.baselineQty && <Text style={{color: THEME.danger, fontSize: 12, marginBottom: 8, marginLeft: 4}}>{addErrors.baselineQty}</Text>}
              {!addErrors.baselineQty && <View style={{height: 12}} />}

              <TextInput 
                placeholder="Current Stock (defaults to baseline)" 
                keyboardType="numeric" 
                value={newProduct.stock} 
                onChangeText={t => setNewProduct(p=>({...p,stock:t}))} 
                placeholderTextColor={THEME.placeholder} 
                style={{ backgroundColor: THEME.inputBg, color: THEME.text, borderRadius: 10, padding: 12, marginBottom: 4 }} 
              />
              {addErrors.stock && <Text style={{color: THEME.danger, fontSize: 12, marginBottom: 8, marginLeft: 4}}>{addErrors.stock}</Text>}
              {!addErrors.stock && <View style={{height: 12}} />}

              <TextInput 
                placeholder="Barcode (optional)" 
                value={newProduct.barcode} 
                onChangeText={t => setNewProduct(p=>({...p,barcode:t}))} 
                placeholderTextColor={THEME.placeholder} 
                style={{ backgroundColor: THEME.inputBg, color: THEME.text, borderRadius: 10, padding: 12, marginBottom: 12 }} 
              />

              <TouchableOpacity onPress={pickImageForNew} style={{ backgroundColor: THEME.inputBg, padding: 12, borderRadius: 10, marginBottom: 16, alignItems: 'center' }}>
                <Text style={{ color: THEME.accent, fontWeight: '600' }}>{newProduct.image ? 'Change Image' : 'Pick Image'}</Text>
              </TouchableOpacity>
              <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
                <TouchableOpacity onPress={() => setShowAddModal(false)} style={{ padding: 12 }}><Text style={{ color: THEME.subtext, fontWeight: '600' }}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity onPress={addProduct} style={{ backgroundColor: THEME.button, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10 }}><Text style={{ color: THEME.buttonText, fontWeight: '700' }}>Create</Text></TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Add Global Modal */}
        <Modal visible={addGlobalModal.visible} animationType="slide" transparent={true} onRequestClose={() => setAddGlobalModal({ visible: false, product: null, price: "", baselineQty: "" })}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 20 }}>
            <View style={{ backgroundColor: THEME.card, borderRadius: 20, padding: 20 }}>
               <Text style={{ color: THEME.text, fontSize: 18, fontWeight: '700', marginBottom: 4 }}>Add Global Item</Text>
               <Text style={{ color: THEME.subtext, marginBottom: 16 }}>{addGlobalModal.product?.name}</Text>
               <TextInput placeholder="Price" keyboardType="numeric" value={addGlobalModal.price} onChangeText={t => setAddGlobalModal(s=>({...s,price:t}))} placeholderTextColor={THEME.placeholder} style={{ backgroundColor: THEME.inputBg, color: THEME.text, borderRadius: 10, padding: 12, marginBottom: 12 }} />
               <TextInput placeholder="Daily Baseline Quantity" keyboardType="numeric" value={addGlobalModal.baselineQty} onChangeText={t => setAddGlobalModal(s=>({...s,baselineQty:t}))} placeholderTextColor={THEME.placeholder} style={{ backgroundColor: THEME.inputBg, color: THEME.text, borderRadius: 10, padding: 12, marginBottom: 16 }} />
               <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                 <TouchableOpacity onPress={() => setAddGlobalModal({visible:false, product:null, price:"", baselineQty:""})} style={{ padding: 12 }}><Text style={{ color: THEME.subtext, fontWeight: '600' }}>Cancel</Text></TouchableOpacity>
                 <TouchableOpacity onPress={addFromGlobalConfirm} style={{ backgroundColor: THEME.button, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10 }}><Text style={{ color: THEME.buttonText, fontWeight: '700' }}>Add</Text></TouchableOpacity>
               </View>
            </View>
          </View>
        </Modal>

        {/* Barcode Restock Modal */}
        <Modal visible={barcodeRestockModal.visible} animationType="slide" transparent={true} onRequestClose={() => setBarcodeRestockModal({ visible: false, product: null, quantity: "" })}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 20 }}>
            <View style={{ backgroundColor: THEME.card, borderRadius: 20, padding: 20 }}>
               <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
                 <Ionicons name="cube-outline" size={24} color={THEME.accent} style={{ marginRight: 12 }} />
                 <Text style={{ color: THEME.text, fontSize: 18, fontWeight: '700' }}>Restock Product</Text>
               </View>
               <Text style={{ color: THEME.text, fontSize: 16, marginBottom: 4 }}>{barcodeRestockModal.product?.name}</Text>
               <Text style={{ color: THEME.subtext, fontSize: 14, marginBottom: 16 }}>Current Stock: {barcodeRestockModal.product?.stock || 0} units</Text>
               <TextInput 
                 placeholder="Quantity to add" 
                 keyboardType="numeric" 
                 value={barcodeRestockModal.quantity} 
                 onChangeText={t => setBarcodeRestockModal(s=>({...s,quantity:t}))} 
                 placeholderTextColor={THEME.placeholder} 
                 style={{ backgroundColor: THEME.inputBg, color: THEME.text, borderRadius: 10, padding: 12, marginBottom: 16, fontSize: 16 }} 
               />
               <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                 <TouchableOpacity onPress={() => setBarcodeRestockModal({visible:false, product:null, quantity:""})} style={{ padding: 12 }}>
                   <Text style={{ color: THEME.subtext, fontWeight: '600' }}>Cancel</Text>
                 </TouchableOpacity>
                 <TouchableOpacity 
                   onPress={handleBarcodeRestock} 
                   disabled={!!savingIds.barcodeRestock}
                   style={{ backgroundColor: THEME.button, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}
                 >
                   {savingIds.barcodeRestock ? (
                     <ActivityIndicator color={THEME.buttonText} size="small" />
                   ) : (
                     <>
                       <Ionicons name="add-circle" size={18} color={THEME.buttonText} />
                       <Text style={{ color: THEME.buttonText, fontWeight: '700' }}>Restock</Text>
                     </>
                   )}
                 </TouchableOpacity>
               </View>
            </View>
          </View>
        </Modal>

        {/* Barcode Scanner */}
        <BarcodeScanner 
          visible={showBarcodeScanner}
          onClose={() => setShowBarcodeScanner(false)}
          onScan={handleBarcodeScan}
          colors={THEME}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export default ProductCustomize;