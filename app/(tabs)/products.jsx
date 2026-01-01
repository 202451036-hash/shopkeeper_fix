import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from "expo-constants";
import * as ImagePicker from 'expo-image-picker';
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useColorScheme,
} from "react-native";
import { Picker } from '@react-native-picker/picker';
import { SafeAreaView } from "react-native-safe-area-context";

const BACKEND_URL = Constants.expoConfig.extra.BACKEND_URL;

// Product categories as per backend
const PRODUCT_CATEGORIES = [
  'Produce',
  'Beverages',
  'Snacks',
  'Spices',
  'Dairy',
  'Daily Needs',
  'Groceries'
];

function ProductCustomize() {
  // this screen shows only the shopkeeper's own products
  const { width } = Dimensions.get('window');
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
  // masterProducts not shown here — this screen lists only shopkeeper's own products (myProducts)
  const [search, setSearch] = useState("");
  const [shopId, setShopId] = useState(null);
  const [token, setToken] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [prices, setPrices] = useState({});
  const [stocks, setStocks] = useState({});
  const [savingIds, setSavingIds] = useState({});
  const [myProducts, setMyProducts] = useState([]);
  const [myProductsMap, setMyProductsMap] = useState({});
  // global products
  const [globalProducts, setGlobalProducts] = useState([]);
  const [, setLoadingGlobal] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState(null);

  // viewMode: "my" | "global"
  const [viewMode, setViewMode] = useState("my");

  // Add-from-global modal state
  const [addGlobalModal, setAddGlobalModal] = useState({ visible: false, product: null, price: "", stock: "" });

  // old inline add form removed; modal used via showAddModal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newProduct, setNewProduct] = useState({ name: '', description: '', category: '', price: '', stock: '', image: '' });
  const [editing, setEditing] = useState({});
  const [hasImagePermission, setHasImagePermission] = useState(false);
  const [, setAddErrors] = useState({});
  // preview modal removed — images are shown inline

  // API base (ensure no trailing slash)
  const API_BASE = (BACKEND_URL || "").replace(/\/$/, "") + "/api/shopkeeper";

  // Load token and shopId from AsyncStorage
  useEffect(() => {
    async function loadAuth() {
      try {
        const savedToken = await SecureStore.getItemAsync("shopkeeperToken");
        const savedUserId = await AsyncStorage.getItem("userId");
        console.log("Products: Loaded auth - userId:", savedUserId, "token:", savedToken ? "exists" : "missing");
        if (savedToken && savedUserId) {
          setToken(savedToken);
          setShopId(Number(savedUserId));
        }
      } catch (err) {
        console.log("Products: Auth load error:", err);
      }
      finally {
        setAuthLoading(false);
      }
    }
    loadAuth();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        setHasImagePermission(status === 'granted');
      } catch (_err) {
        // ImagePicker permission error
      }
    })();
  }, []);

  // Helper to fetch and parse JSON with clearer errors and auto-attach Authorization when token available
  const fetchJson = useCallback(async (url, opts = {}, timeoutMs = 15000) => {
    const headers = new Headers(opts.headers || {});
    if (token) headers.set('Authorization', `Bearer ${token}`);

    const controller = new AbortController();
    const signal = controller.signal;
    const id = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const finalOpts = { ...opts, headers, signal };
      const res = await fetch(url, finalOpts);
      clearTimeout(id);

      const text = await res.text();
      const contentType = res.headers.get("content-type") || "";
      let data = null;

      if (contentType.includes("application/json") || text.trim().startsWith("{") || text.trim().startsWith("[")) {
        try {
          data = JSON.parse(text);
        } catch (err) {
          throw new Error(`Failed to parse JSON from ${url}: ${err.message}`);
        }
      } else {
        throw new Error(`Non-JSON response from ${url}: ${text.slice(0, 200)}`);
      }

      if (!res.ok) {
        // Handle verification status errors
        if (res.status === 403 && data?.verification_status) {
          setVerificationStatus(data.verification_status);
          throw new Error('VERIFICATION_REQUIRED');
        }
        const serverMsg = (data && data.message) ? data.message : JSON.stringify(data);
        throw new Error(`HTTP ${res.status} ${res.statusText}: ${serverMsg}`);
      }
      
      // If we got here, user is verified
      if (verificationStatus !== 'approved') {
        setVerificationStatus('approved');
      }

      return data;
    } catch (err) {
      if (err.name === 'AbortError' || String(err).toLowerCase().includes('timeout')) {
        throw new Error(`Request timeout (${timeoutMs}ms) while fetching ${url}`);
      }
      throw err;
    }
  }, [token]);

  // Fetch products (both global and shop-specific)
  useEffect(() => {
    if (!shopId || !token) return;

    async function refreshProducts() {
      try {
        setLoading(true);

        // fetch shopkeeper-owned products (created by this shop)
        try {
          console.log("Fetching products from:", `${API_BASE}/products`);
          const myData = await fetchJson(`${API_BASE}/products`);
          console.log("Products response:", JSON.stringify(myData).slice(0, 500));
          const products = myData.products || [];
          console.log("Products count:", products.length);
          setMyProducts(products);
          const mp = {};
          const pStocks = {};
          const pPrices = {};
          products.forEach((p) => { mp[p.id] = p; pStocks[p.id] = p.stock != null ? String(p.stock) : ""; pPrices[p.id] = p.price != null ? String(p.price) : ""; });
          setMyProductsMap(mp);
          setStocks(pStocks);
          setPrices(pPrices);
        } catch (err) {
          console.log("Products fetch error:", err.message);
          if (err.message !== 'VERIFICATION_REQUIRED') {
            // Only show alert for non-verification errors
          }
        }

        // fetch global products
        try {
          setLoadingGlobal(true);
          const gdata = await fetchJson(`${API_BASE}/global-products`);
          setGlobalProducts(gdata.products || gdata.products || []);
        } catch (_err) {
          // Could not fetch global products
        } finally {
          setLoadingGlobal(false);
        }

      } catch (err) {
        Alert.alert("Error", "Failed to load products: " + (err.message || err));
      } finally {
        setLoading(false);
      }
    }

    refreshProducts();
  }, [shopId, token, fetchJson, API_BASE]);

  // helper to refresh later
  async function refreshProducts() {
    if (!shopId || !token) return;
    try {
      setLoading(true);
      try {
        const myData = await fetchJson(`${API_BASE}/products`);
        const products = myData.products || [];
        setMyProducts(products);
        const mp = {};
        const pStocks = {};
        const pPrices = {};
        products.forEach((p) => { mp[p.id] = p; pStocks[p.id] = p.stock != null ? String(p.stock) : ""; pPrices[p.id] = p.price != null ? String(p.price) : ""; });
        setMyProductsMap(mp);
        setStocks(pStocks);
        setPrices(pPrices);
      } catch (_err) {
        // Could not fetch my products
      }

      try {
        setLoadingGlobal(true);
        const gdata = await fetchJson(`${API_BASE}/global-products`);
        setGlobalProducts(gdata.products || []);
      } catch (err) {
        // Could not fetch global products
      } finally {
        setLoadingGlobal(false);
      }
    } catch (err) {
      // Refresh products error
    } finally {
      setLoading(false);
    }
  }

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    if (viewMode === "global") {
      return (globalProducts || []).filter((p) => (p.name || "").toLowerCase().includes(q));
    }
    // show only products created by this shopkeeper
    return (myProducts || []).filter((p) => (p.name || "").toLowerCase().includes(q));
  }, [search, myProducts, globalProducts, viewMode]);

  // Update a product's price/stock (owner edits own product)
  async function saveProduct(productId, priceVal, stockVal) {
    if (!token) { Alert.alert('Not authenticated'); return; }
    setSavingIds((s) => ({ ...s, [productId]: true }));
    try {
      // Build updates only for fields provided (avoid sending null unintentionally)
      const updates = {};
      if (priceVal !== "" && priceVal !== null && priceVal !== undefined) {
        const pnum = Number(priceVal);
        if (Number.isNaN(pnum) || pnum < 0) { Alert.alert('Invalid price'); return; }
        updates.price = pnum;
      }
      if (stockVal !== "" && stockVal !== null && stockVal !== undefined) {
        const snum = Number(stockVal);
        if (Number.isNaN(snum) || snum < 0) { Alert.alert('Invalid stock'); return; }
        updates.stock = snum;
      }

      if (Object.keys(updates).length === 0) {
        Alert.alert('No changes', 'Please change price or stock before saving');
        return;
      }

      const data = await fetchJson(`${API_BASE}/products/${productId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updates) });
      if (data.success) {
        Alert.alert('Updated', 'Product saved');
        // update local state optimistically
        setMyProducts((prev) => prev.map((p) => p.id === productId ? { ...p, ...updates } : p));
        setMyProductsMap((m) => ({ ...(m || {}), [productId]: { ...(m[productId] || {}), ...(updates) } }));
        if (updates.price !== undefined) setPrices((s) => ({ ...s, [productId]: String(updates.price) }));
        if (updates.stock !== undefined) setStocks((s) => ({ ...s, [productId]: String(updates.stock) }));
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
    if (!token) { Alert.alert('Not authenticated'); return; }
    Alert.alert('Delete product', 'Delete this product permanently?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          setSavingIds((s) => ({ ...s, [productId]: true }));
          try {
            const data = await fetchJson(`${API_BASE}/products/${productId}`, { method: 'DELETE' });
            if (data.success) {
              Alert.alert('Deleted', 'Product removed');
              setMyProducts((prev) => prev.filter((p) => p.id !== productId));
              const mp = { ...myProductsMap };
              delete mp[productId];
              setMyProductsMap(mp);
              const ps = { ...prices }; delete ps[productId]; setPrices(ps);
              const ss = { ...stocks }; delete ss[productId]; setStocks(ss);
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

  // Add new product (created by this shopkeeper)
  async function addProduct() {
    if (!token) { Alert.alert('Not authenticated'); return; }
    // client-side validation
    const errs = {};
    if (!newProduct.name || !newProduct.name.trim()) errs.name = 'Name is required';
    const parsedPrice = newProduct.price === '' ? null : Number(newProduct.price);
    const parsedStock = newProduct.stock === '' ? null : Number(newProduct.stock);
    if (parsedPrice == null || Number.isNaN(parsedPrice) || parsedPrice < 0) errs.price = 'Enter a valid non-negative price';
    if (parsedStock == null || Number.isNaN(parsedStock) || parsedStock < 0) errs.stock = 'Enter a valid non-negative stock';
    setAddErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setSavingIds((s) => ({ ...s, add: true }));
    try {
      // If image is a local device URI (not an http URL), send multipart/form-data with the image file.
      let data;
      const isLocalImage = newProduct.image && !String(newProduct.image).startsWith('http');
      if (isLocalImage) {
        const form = new FormData();
        form.append('name', newProduct.name);
        form.append('description', newProduct.description || '');
        form.append('category', newProduct.category || '');
        form.append('price', String(newProduct.price));
        form.append('stock', String(newProduct.stock));
        try {
          const uri = newProduct.image;
          const uriParts = uri.split('.');
          const ext = uriParts.length > 1 ? uriParts[uriParts.length - 1].split('?')[0] : 'jpg';
          const mimeType = ext.toLowerCase() === 'png' ? 'image/png' : 'image/jpeg';
          form.append('image', { uri: uri, name: `photo.${ext}`, type: mimeType });
        } catch (err) {
          // Could not append image to form data
        }

        const res = await fetch(`${API_BASE}/products`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            // DO NOT set Content-Type for multipart in RN; fetch will set boundary
          },
          body: form,
        });
        const text = await res.text();
        try {
          data = text ? JSON.parse(text) : {};
        } catch (_err) {
          const snippet = text ? text.slice(0, 2000) : '<empty response>';
          Alert.alert('Server response (non-JSON)', `Status ${res.status}\n\n${snippet}`);
          throw new Error(`Invalid JSON response when creating product: HTTP ${res.status}`);
        }
        if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      } else {
        const body = {
          name: newProduct.name,
          description: newProduct.description,
          category: newProduct.category,
          price: Number(newProduct.price),
          stock: Number(newProduct.stock),
          image: newProduct.image || null,
        };
        data = await fetchJson(`${API_BASE}/products`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      }
      if (data.success) {
        Alert.alert('Added', 'Product created successfully');
        const created = { id: data.id, shop_id: shopId, name: newProduct.name, description: newProduct.description, category: newProduct.category, price: parsedPrice, stock: parsedStock, image: newProduct.image || (data && data.product && data.product.image) || null, created_at: new Date().toISOString() };
        setMyProducts((prev) => [created, ...prev]);
        setMyProductsMap((m) => ({ ...(m || {}), [created.id]: created }));
        setPrices((p) => ({ ...(p || {}), [created.id]: String(parsedPrice) }));
        setStocks((s) => ({ ...(s || {}), [created.id]: String(parsedStock) }));
        setNewProduct({ name: '', description: '', category: '', price: '', stock: '', image: '' });
        setAddErrors({});
        Keyboard.dismiss();
        refreshProducts().catch((_e) => { });
      }
    } catch (err) {
      Alert.alert('Error', err.message || String(err));
    } finally {
      setSavingIds((s) => ({ ...s, add: false }));
    }
  }

  // Add from global products into shopkeeper catalog
  async function addFromGlobalConfirm() {
    const { product, price, stock } = addGlobalModal;
    if (!product) return;
    if (stock === "" || stock == null) { Alert.alert('Stock required'); return; }
    const parsedStock = Number(stock);
    if (Number.isNaN(parsedStock) || parsedStock < 0) { Alert.alert('Invalid stock'); return; }
    const parsedPrice = price === "" || price == null ? null : Number(price);
    if (parsedPrice != null && (Number.isNaN(parsedPrice) || parsedPrice < 0)) { Alert.alert('Invalid price'); return; }

    setSavingIds((s) => ({ ...s, addGlobal: true }));
    try {
      const body = { global_product_id: product.id, price: parsedPrice, stock: parsedStock };
      const data = await fetchJson(`${API_BASE}/products/from-global`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (data.success) {
        Alert.alert('Added', 'Product added to your catalog');
        // add returned product if provided, otherwise refresh
        if (data.product) {
          setMyProducts((prev) => [data.product, ...prev]);
          setMyProductsMap((m) => ({ ...(m || {}), [data.product.id]: data.product }));
          setPrices((p) => ({ ...(p || {}), [data.product.id]: String(data.product.price) }));
          setStocks((s) => ({ ...(s || {}), [data.product.id]: String(data.product.stock) }));
        } else {
          await refreshProducts();
        }
        setAddGlobalModal({ visible: false, product: null, price: "", stock: "" });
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
      Alert.alert('Permission required', 'Please allow photo library access in settings');
      return;
    }
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7, allowsEditing: true });
      const canceled = res.hasOwnProperty('cancelled') ? res.cancelled : res.hasOwnProperty('canceled') ? res.canceled : false;
      if (!canceled) {
        const uri = res.uri || (res.assets && res.assets[0] && res.assets[0].uri);
        if (uri) {
          setNewProduct((p) => ({ ...p, image: uri }));
        }
      }
    } catch (err) {
      // Pick image error
    }
  }

  async function pickImageForEdit(productId) {
    if (!hasImagePermission) {
      Alert.alert('Permission required', 'Please allow photo library access in settings');
      return;
    }
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7, allowsEditing: true });
      const canceled = res.hasOwnProperty('cancelled') ? res.cancelled : res.hasOwnProperty('canceled') ? res.canceled : false;
      if (!canceled) {
        const uri = res.uri || (res.assets && res.assets[0] && res.assets[0].uri);
        if (uri) {
          // update myProducts state for preview/edit
          setMyProducts((prev) => prev.map((p) => p.id === productId ? { ...p, image: uri } : p));
          setMyProductsMap((prev) => ({ ...prev, [productId]: { ...(prev[productId] || {}), image: uri } }));
        }
      }
    } catch (err) {
      // Pick image error
    }
  }

  // Update an existing product created by this shop
  async function updateMyProduct(productId, updates) {
    if (!token) { Alert.alert('Not authenticated'); return; }
    setSavingIds((s) => ({ ...s, [productId]: true }));
    try {
      // If image is a local device URI, send multipart/form-data
      let data;
      const isLocalImage = updates.image && !String(updates.image).startsWith('http');
      if (isLocalImage) {
        const form = new FormData();
        if (updates.name) form.append('name', updates.name);
        if (updates.category) form.append('category', updates.category);
        if (updates.description !== undefined) form.append('description', updates.description || '');
        try {
          const uri = updates.image;
          const uriParts = uri.split('.');
          const ext = uriParts.length > 1 ? uriParts[uriParts.length - 1].split('?')[0] : 'jpg';
          const mimeType = ext.toLowerCase() === 'png' ? 'image/png' : 'image/jpeg';
          form.append('image', { uri: uri, name: `photo.${ext}`, type: mimeType });
        } catch (err) {
          // Could not append image to form data for update
        }

        const res = await fetch(`${API_BASE}/products/${productId}`, {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
        const text = await res.text();
        try {
          data = text ? JSON.parse(text) : {};
        } catch (err) {
          throw new Error(`Invalid JSON response when updating product: ${err.message}`);
        }
        if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      } else {
        // only send fields present in 'updates'
        const payload = {};
        if (updates.name !== undefined) payload.name = updates.name;
        if (updates.category !== undefined) payload.category = updates.category;
        if (updates.description !== undefined) payload.description = updates.description;
        data = await fetchJson(`${API_BASE}/products/${productId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }
      if (data.success) {
        Alert.alert('Updated', 'Product updated');
        setEditing((e) => ({ ...e, [productId]: false }));
        await refreshProducts();
      } else {
        Alert.alert('Failed', data.message || 'Could not update product');
      }
    } catch (err) {
      Alert.alert('Error', err.message || String(err));
    } finally {
      setSavingIds((s) => ({ ...s, [productId]: false }));
    }
  }

  if (authLoading) {
    return (
      <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={{ marginTop: 12, color: colors.subtext }}>Checking authentication...</Text>
      </SafeAreaView>
    );
  }

  if (!token || !shopId) {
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
          onPress={() => router.replace("/signin")}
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

  // Show verification pending/rejected message
  if (verificationStatus && verificationStatus !== 'approved') {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <Text style={{ fontSize: 48, marginBottom: 16 }}>
            {verificationStatus === 'pending' ? '...' : 'X'}
          </Text>
          <Text style={{ fontSize: 22, fontWeight: '700', color: colors.text, textAlign: 'center', marginBottom: 12 }}>
            {verificationStatus === 'pending' ? 'Verification Pending' : 'Account Not Verified'}
          </Text>
          <Text style={{ fontSize: 15, color: colors.subtext, textAlign: 'center', lineHeight: 22 }}>
            {verificationStatus === 'pending' 
              ? 'Your account is awaiting admin approval. You will be able to manage products once verified.'
              : 'Your account verification was denied. Please contact support for assistance.'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: width < 500 ? 12 : 32, paddingTop: 16, paddingBottom: 8 }}>
          {/* Header */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <View>
              <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text }}>Products</Text>
              <Text style={{ color: colors.subtext, marginTop: 2 }}>{viewMode === "my" ? `${myProducts.length} in your catalog` : `${globalProducts.length} global products`}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flexDirection: 'row', borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
                <TouchableOpacity onPress={() => setViewMode("my")} style={{ paddingVertical: 8, paddingHorizontal: 12, backgroundColor: viewMode === "my" ? colors.button : colors.card }}>
                  <Text style={{ color: viewMode === "my" ? colors.buttonText : colors.text, fontWeight: '700' }}>My</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setViewMode("global")} style={{ paddingVertical: 8, paddingHorizontal: 12, backgroundColor: viewMode === "global" ? colors.button : colors.card }}>
                  <Text style={{ color: viewMode === "global" ? colors.buttonText : colors.text, fontWeight: '700' }}>Global</Text>
                </TouchableOpacity>
              </View>

              {/* Floating Add button now available; keep header compact */}
              {viewMode === "my" && (
                <TouchableOpacity onPress={() => setShowAddModal(true)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="Add Product" style={{ backgroundColor: colors.button, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12 }}>
                  <Text style={{ color: colors.buttonText, fontWeight: '700' }}>Add</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Add product modal is rendered below as a Modal to keep UI clean */}
          <View style={{ marginBottom: 16, alignSelf: 'center' }}>
            <Text style={{ fontWeight: '700', color: colors.subtext }}>{viewMode === "my" ? `${myProducts.length} in your catalog` : `${globalProducts.length} global products`}</Text>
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
          keyExtractor={(item) => (viewMode === "global" ? `g-${item.id}` : (item.id ? item.id.toString() : Math.random().toString()))}
          extraData={{ prices, stocks, savingIds, myProductsMap, editing, viewMode }}
          contentContainerStyle={{ paddingHorizontal: width < 500 ? 8 : 32, paddingBottom: 40, paddingTop: 6, flexGrow: 1 }}
          renderItem={({ item }) => {
            const isGlobal = viewMode === "global";
            // Prefer explicit category fields; fallback to common alternate keys or to first line of description
            const categoryDisplay =
              item.category ||
              item.category_name ||
              item.type ||
              item.subcategory ||
              (typeof item.description === "string" && item.description.trim() ? item.description.split("\n")[0] : "") ||
              "";
            const rawPrice = isGlobal ? (item.price != null ? String(item.price) : "") : (prices[item.id] ?? (item.price != null ? String(item.price) : ""));
            const rawStock = isGlobal ? "" : (stocks[item.id] ?? (item.stock != null ? String(item.stock) : ""));
            const price = rawPrice != null ? rawPrice : "";
            const stock = rawStock != null ? rawStock : "";
            const isSavedByShopkeeper = viewMode === "my" ? true : !!myProductsMap[item.id];
            return (
              <View
                style={{
                  backgroundColor: colors.card,
                  borderRadius: 14,
                  marginBottom: 18,
                  padding: width < 500 ? 12 : 16,
                  shadowColor: colors.shadow,
                  shadowOpacity: 0.08,
                  shadowRadius: 6,
                  elevation: 2,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Image source={{ uri: item.image }} style={{ width: width < 500 ? 64 : 88, height: width < 500 ? 64 : 88, borderRadius: 12 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '800', fontSize: width < 500 ? 16 : 18, color: colors.text }}>{item.name}</Text>
                    <Text style={{ color: colors.subtext, marginTop: 4 }}>{categoryDisplay || item.description || ""}</Text>
                    {isGlobal ? (
                      <Text style={{ color: colors.accent, marginTop: 6, fontWeight: '700' }}>Global product</Text>
                    ) : (
                      <Text style={{ color: colors.accent, marginTop: 6, fontWeight: '700' }}>Saved for your shop</Text>
                    )}
                    {viewMode === "my" && myProductsMap[item.id] && (
                      <View style={{ marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <View style={{ backgroundColor: isDark ? '#1f2937' : '#eef2ff', paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8 }}>
                          <Text style={{ color: isDark ? '#9ca3af' : '#4338ca', fontSize: 12, fontWeight: '700' }}>Owner</Text>
                        </View>
                      </View>
                    )}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ color: colors.subtext }}>ID: {item.id}</Text>
                  </View>
                </View>

                {/* Owner edit only shown when viewing my products */}
                {!isGlobal && editing[item.id] && myProductsMap[item.id] ? (
                  <View style={{ marginTop: 12, padding: 10, borderRadius: 10, backgroundColor: isDark ? '#111827' : '#fbfbff' }}>
                    <TextInput placeholder="Name" placeholderTextColor={colors.placeholder} defaultValue={String(myProductsMap[item.id].name || item.name)} onChangeText={(t) => setMyProducts((prev) => prev.map((p) => p.id === item.id ? { ...p, name: t } : p))} style={{ padding: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 8, marginBottom: 8, color: colors.text }} />
                    
                    {/* Category Dropdown for Edit */}
                    <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 8, marginBottom: 8, backgroundColor: colors.card }}>
                      <Picker
                        selectedValue={myProductsMap[item.id].category || item.category || ''}
                        onValueChange={(itemValue) => setMyProducts((prev) => prev.map((p) => p.id === item.id ? { ...p, category: itemValue } : p))}
                        style={{ color: colors.text }}
                        dropdownIconColor={colors.text}
                      >
                        <Picker.Item label="Select Category" value="" />
                        {PRODUCT_CATEGORIES.map((cat) => (
                          <Picker.Item key={cat} label={cat} value={cat} />
                        ))}
                      </Picker>
                    </View>

                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                      <TouchableOpacity onPress={() => pickImageForEdit(item.id)} style={{ padding: 8, backgroundColor: colors.card, borderRadius: 8 }}>
                        <Text style={{ color: colors.text, fontWeight: '700' }}>Pick image</Text>
                      </TouchableOpacity>
                      {(myProductsMap[item.id] && myProductsMap[item.id].image) || item.image ? (
                        <Image source={{ uri: (myProductsMap[item.id] && myProductsMap[item.id].image) || item.image }} style={{ width: 56, height: 56, borderRadius: 8 }} />
                      ) : null}
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity onPress={() => {
                        const current = myProducts.find((p) => p.id === item.id) || myProductsMap[item.id];
                        updateMyProduct(item.id, { name: current.name, category: current.category, image: current.image });
                      }} style={{ padding: 10, backgroundColor: colors.button, borderRadius: 8 }}>
                        {savingIds[item.id] ? <ActivityIndicator color={colors.buttonText} /> : <Text style={{ color: colors.buttonText, fontWeight: '700' }}>Save</Text>}
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => setEditing((e) => ({ ...e, [item.id]: false }))} style={{ padding: 10, backgroundColor: colors.card, borderRadius: 8, borderWidth: 1, borderColor: colors.border }}>
                        <Text style={{ color: colors.text, fontWeight: '700' }}>Cancel</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : null}

                {/* Price/stock inputs for owner view */}
                {!isGlobal && (
                  <View style={{ marginTop: 12, flexDirection: 'row', gap: 10 }}>
                    <TextInput placeholder="Price" placeholderTextColor={colors.placeholder} value={price} onChangeText={(text) => setPrices((prev) => ({ ...prev, [item.id]: text }))} keyboardType="numeric" style={{ flex: 1, padding: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 10, color: colors.text }} />
                    <TextInput placeholder="Stock" placeholderTextColor={colors.placeholder} value={stock} onChangeText={(text) => setStocks((prev) => ({ ...prev, [item.id]: text }))} keyboardType="numeric" style={{ flex: 1, padding: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 10, color: colors.text }} />
                  </View>
                )}

                <View style={{ marginTop: 12, flexDirection: 'row', gap: 10 }}>
                  {isGlobal ? (
                    <TouchableOpacity onPress={() => {
                      setAddGlobalModal({ visible: true, product: item, price: item.price != null ? String(item.price) : "", stock: "1" });
                    }} disabled={!!savingIds[`g-${item.id}`]} style={{ flex: 1, backgroundColor: colors.button, paddingVertical: 12, borderRadius: 10, alignItems: 'center' }}>
                      {savingIds[`g-${item.id}`] ? <ActivityIndicator color={colors.buttonText} /> : <Text style={{ color: colors.buttonText, fontWeight: '800' }}>Add to my shop</Text>}
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity onPress={() => saveProduct(item.id, prices[item.id] ?? price, stocks[item.id] ?? stock)} disabled={!!savingIds[item.id]} style={{ flex: 1, backgroundColor: colors.button, paddingVertical: 12, borderRadius: 10, alignItems: 'center' }}>
                      {savingIds[item.id] ? <ActivityIndicator color={colors.buttonText} /> : <Text style={{ color: colors.buttonText, fontWeight: '800' }}>{isSavedByShopkeeper ? 'Update' : 'Save'}</Text>}
                    </TouchableOpacity>
                  )}

                  {!isGlobal && isSavedByShopkeeper && (
                    <TouchableOpacity onPress={() => deleteProduct(item.id)} disabled={!!savingIds[item.id]} style={{ paddingVertical: 12, paddingHorizontal: 12, borderRadius: 10, alignItems: 'center', backgroundColor: '#ff3b30' }}>
                      {savingIds[item.id] ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '800' }}>Remove</Text>}
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 32 }}>
              <Text style={{ color: colors.subtext, fontWeight: '700', marginBottom: 8 }}>
                {search ? 'No matching products.' : viewMode === "global" ? 'No global products.' : 'No products in your catalog.'}
              </Text>
              {!search ? (
                <Text style={{ color: colors.subtext }}>{viewMode === "global" ? "Browse global products and tap 'Add to my shop'." : "Use \"Add Product\" to add items to your shop."}</Text>
              ) : null}
            </View>
          }
        />
        {/* Add Product Modal (existing) */}
        <Modal visible={showAddModal} animationType="slide" transparent={true} onRequestClose={() => setShowAddModal(false)}>
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.45)', padding: 20 }}>
            <View style={{ width: '100%', maxWidth: 700, backgroundColor: colors.card, borderRadius: 12, padding: 16 }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 8 }}>Add Product</Text>
              <TextInput placeholder="Name" value={newProduct.name} onChangeText={(t) => setNewProduct((p) => ({ ...p, name: t }))} placeholderTextColor={colors.placeholder} style={{ padding: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 10, marginBottom: 6, color: colors.text }} />
              
              {/* Category Dropdown */}
              <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, marginBottom: 10, backgroundColor: colors.card }}>
                <Picker
                  selectedValue={newProduct.category}
                  onValueChange={(itemValue) => setNewProduct((p) => ({ ...p, category: itemValue }))}
                  style={{ color: colors.text }}
                  dropdownIconColor={colors.text}
                >
                  <Picker.Item label="Select Category" value="" />
                  {PRODUCT_CATEGORIES.map((cat) => (
                    <Picker.Item key={cat} label={cat} value={cat} />
                  ))}
                </Picker>
              </View>

              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                <TextInput placeholder="Price" keyboardType="numeric" value={newProduct.price} onChangeText={(t) => setNewProduct((p) => ({ ...p, price: t }))} placeholderTextColor={colors.placeholder} style={{ flex: 1, padding: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 10, color: colors.text }} />
                <TextInput placeholder="Stock" keyboardType="numeric" value={newProduct.stock} onChangeText={(t) => setNewProduct((p) => ({ ...p, stock: t }))} placeholderTextColor={colors.placeholder} style={{ flex: 1, padding: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 10, color: colors.text }} />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 10 }}>
                <TouchableOpacity onPress={pickImageForNew} style={{ padding: 10, backgroundColor: colors.card, borderRadius: 8 }}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>Pick image</Text>
                </TouchableOpacity>
                {newProduct.image ? (
                  <>
                    <Image source={{ uri: newProduct.image }} style={{ width: 60, height: 60, borderRadius: 8 }} />
                    <TouchableOpacity onPress={() => setNewProduct((p) => ({ ...p, image: '' }))} style={{ marginLeft: 8 }}>
                      <Text style={{ color: 'crimson' }}>Clear</Text>
                    </TouchableOpacity>
                  </>
                ) : null}
              </View>
              <TextInput placeholder="Description" value={newProduct.description} onChangeText={(t) => setNewProduct((p) => ({ ...p, description: t }))} placeholderTextColor={colors.placeholder} style={{ padding: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 10, marginBottom: 10, color: colors.text }} />
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
                <TouchableOpacity onPress={() => setShowAddModal(false)} style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, backgroundColor: colors.card }}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={async () => { await addProduct(); setShowAddModal(false); }} disabled={!!savingIds.add} style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, backgroundColor: colors.button }}>
                  {savingIds.add ? <ActivityIndicator color={colors.buttonText} /> : <Text style={{ color: colors.buttonText, fontWeight: '700' }}>Create</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Add-from-global modal */}
        <Modal visible={addGlobalModal.visible} animationType="slide" transparent={true} onRequestClose={() => setAddGlobalModal({ visible: false, product: null, price: "", stock: "" })}>
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.45)', padding: 20 }}>
            <View style={{ width: '100%', maxWidth: 520, backgroundColor: colors.card, borderRadius: 12, padding: 16 }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 8 }}>Add Global Product</Text>
              <Text style={{ color: colors.subtext, marginBottom: 8 }}>{addGlobalModal.product ? addGlobalModal.product.name : ''}</Text>
              <TextInput placeholder="Price (optional)" keyboardType="numeric" value={addGlobalModal.price} onChangeText={(t) => setAddGlobalModal((s) => ({ ...s, price: t }))} placeholderTextColor={colors.placeholder} style={{ padding: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 10, marginBottom: 10, color: colors.text }} />
              <TextInput placeholder="Stock (required)" keyboardType="numeric" value={addGlobalModal.stock} onChangeText={(t) => setAddGlobalModal((s) => ({ ...s, stock: t }))} placeholderTextColor={colors.placeholder} style={{ padding: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 10, marginBottom: 10, color: colors.text }} />
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
                <TouchableOpacity onPress={() => setAddGlobalModal({ visible: false, product: null, price: "", stock: "" })} style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, backgroundColor: colors.card }}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => addFromGlobalConfirm()} disabled={!!savingIds.addGlobal} style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, backgroundColor: colors.button }}>
                  {savingIds.addGlobal ? <ActivityIndicator color={colors.buttonText} /> : <Text style={{ color: colors.buttonText, fontWeight: '700' }}>Add to my shop</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Floating Add button */}
        {viewMode === "my" && (
          <TouchableOpacity onPress={() => setShowAddModal(true)} style={{ position: 'absolute', right: 20, bottom: 30, backgroundColor: colors.button, padding: 16, borderRadius: 28, elevation: 6 }} accessibilityRole="button" accessibilityLabel="Add Product">
            <Text style={{ color: colors.buttonText, fontWeight: '800', fontSize: 16 }}>＋</Text>
          </TouchableOpacity>
        )}

      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export default ProductCustomize;