import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from "expo-constants";
import * as ImagePicker from 'expo-image-picker';
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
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
import { SafeAreaView } from "react-native-safe-area-context";

const BACKEND_URL = Constants.expoConfig.extra.BACKEND_URL;

export default function ProductCustomize() {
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
  // old inline add form removed; modal used via showAddModal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newProduct, setNewProduct] = useState({ name: '', description: '', category: '', price: '', stock: '', image: '' });
  const [editing, setEditing] = useState({});
  const [hasImagePermission, setHasImagePermission] = useState(false);
  const [addErrors, setAddErrors] = useState({});
  // preview modal removed — images are shown inline

  // Load token and shopId from AsyncStorage
  useEffect(() => {
    async function loadAuth() {
      try {
        const savedToken = await AsyncStorage.getItem("token");
        const savedUserId = await AsyncStorage.getItem("userId");
        if (savedToken && savedUserId) {
          setToken(savedToken);
          setShopId(Number(savedUserId));
        }
      } catch (err) {
        console.error("Failed to load token/userId from AsyncStorage:", err);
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
      } catch (err) {
        console.warn('ImagePicker permission error', err);
      }
    })();
  }, []);

  // Helper to fetch and parse JSON with clearer errors
  const fetchJson = React.useCallback(async (url, opts = {}) => {
    const res = await fetch(url, opts);
    const text = await res.text();
    const contentType = res.headers.get("content-type") || "";
    let data = null;
    if (contentType.includes("application/json") || text.trim().startsWith("{" ) || text.trim().startsWith("[")) {
      try {
        data = JSON.parse(text);
      } catch (err) {
        const msg = `Failed to parse JSON from ${url}: ${err.message}`;
        throw new Error(msg);
      }
    } else {
      // non-json response (HTML error page, etc.)
      const msg = `Non-JSON response from ${url}: ${text.slice(0, 200)}`;
      throw new Error(msg);
    }

    if (!res.ok) {
      const serverMsg = (data && data.message) ? data.message : JSON.stringify(data);
      throw new Error(`HTTP ${res.status} ${res.statusText}: ${serverMsg}`);
    }
    return data;
  }, []);

  // No fallback: call precise API endpoints defined by the backend router

  // Fetch products (both global and shop-specific)
  useEffect(() => {
    if (!shopId || !token) return;

    async function refreshProducts() {
      try {
        setLoading(true);

        // no master/global products fetch — we only load shopkeeper-created products for this view

        // fetch shopkeeper-owned products (created by this shop)
        try {
          const myData = await fetchJson(`${BACKEND_URL}/api/shopkeeper/products`, { headers: { Authorization: `Bearer ${token}` } });
          setMyProducts(myData.products || []);
          const mp = {};
          (myData.products || []).forEach((p) => { mp[p.id] = p; });
          setMyProductsMap(mp);
        } catch (err) {
          console.warn('Could not fetch my products:', err.message || err);
        }
      } catch (err) {
        Alert.alert("Error", "Failed to load products: " + (err.message || err));
        console.error("Fetch products error:", err);
      } finally {
        setLoading(false);
      }
    }

    refreshProducts();
  }, [shopId, token, fetchJson]);

  // helper to refresh later
  async function refreshProducts() {
  if (!shopId || !token) return;
    try {
      setLoading(true);
      try {
        const myData = await fetchJson(`${BACKEND_URL}/api/shopkeeper/products`, { headers: { Authorization: `Bearer ${token}` } });
        setMyProducts(myData.products || []);
        const mp = {};
        (myData.products || []).forEach((p) => { mp[p.id] = p; });
        setMyProductsMap(mp);
      } catch (err) {
        console.warn('Could not fetch my products:', err.message || err);
      }
    } catch (err) {
      console.error("Refresh products error:", err);
    } finally {
      setLoading(false);
    }
  }

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    // show only products created by this shopkeeper
    return (myProducts || []).filter((p) => p.name.toLowerCase().includes(q));
  }, [search, myProducts]);

  // Update a product's price/stock (owner edits own product)
  async function saveProduct(productId, price, stock) {
    if (!token) { Alert.alert('Not authenticated'); return; }
    setSavingIds((s) => ({ ...s, [productId]: true }));
    try {
      const updates = { price: price === "" ? null : Number(price), stock: stock === "" ? null : Number(stock) };
      const data = await fetchJson(`${BACKEND_URL}/api/shopkeeper/products/${productId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(updates) });
      if (data.success) {
        Alert.alert('Updated', 'Product saved');
        await refreshProducts();
      } else {
        Alert.alert('Failed', data.message || 'Could not save product');
      }
    } catch (err) {
      Alert.alert('Error', err.message || String(err));
      console.error('Save product error:', err);
    } finally {
      setSavingIds((s) => ({ ...s, [productId]: false }));
    }
  }

  async function deleteProduct(productId) {
    if (!token) { Alert.alert('Not authenticated'); return; }
    Alert.alert('Delete product', 'Delete this product permanently?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        setSavingIds((s) => ({ ...s, [productId]: true }));
        try {
          const data = await fetchJson(`${BACKEND_URL}/api/shopkeeper/products/${productId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
          if (data.success) {
            Alert.alert('Deleted', 'Product removed');
            setMyProducts((prev) => prev.filter((p) => p.id !== productId));
            const mp = { ...myProductsMap };
            delete mp[productId];
            setMyProductsMap(mp);
          } else {
            Alert.alert('Failed', data.message || 'Could not delete product');
          }
        } catch (err) {
          Alert.alert('Error', err.message || String(err));
          console.error('Delete product error:', err);
        } finally {
          setSavingIds((s) => ({ ...s, [productId]: false }));
        }
      } }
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
        form.append('price', newProduct.price === '' ? '' : String(newProduct.price));
        form.append('stock', newProduct.stock === '' ? '' : String(newProduct.stock));
        try {
          const uri = newProduct.image;
          const uriParts = uri.split('.');
          const ext = uriParts.length > 1 ? uriParts[uriParts.length - 1].split('?')[0] : 'jpg';
          const mimeType = ext.toLowerCase() === 'png' ? 'image/png' : 'image/jpeg';
          form.append('image', { uri: uri, name: `photo.${ext}`, type: mimeType });
        } catch (err) {
          console.warn('Could not append image to form data', err);
        }

        const res = await fetch(`${BACKEND_URL}/api/shopkeeper/products`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: form,
        });
        const text = await res.text();
        // Try to parse JSON; if it fails, surface the raw server response for debugging
        try {
          data = text ? JSON.parse(text) : {};
        } catch (_err) {
          const snippet = text ? text.slice(0, 2000) : '<empty response>';
          console.error('Raw server response for multipart POST:', text);
          Alert.alert('Server response (non-JSON)', `Status ${res.status}\n\n${snippet}`);
          throw new Error(`Invalid JSON response when creating product: HTTP ${res.status}`);
        }
        if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      } else {
        const body = {
          name: newProduct.name,
          description: newProduct.description,
          category: newProduct.category,
          price: newProduct.price === '' ? null : Number(newProduct.price),
          stock: newProduct.stock === '' ? null : Number(newProduct.stock),
          image: newProduct.image || null,
        };
        data = await fetchJson(`${BACKEND_URL}/api/shopkeeper/products`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(body),
        });
      }
      if (data.success) {
        Alert.alert('Added', 'Product created successfully');
  // optimistic update: prepend to myProducts and masterProducts
  const created = { id: data.id, shop_id: shopId, name: newProduct.name, description: newProduct.description, category: newProduct.category, price: parsedPrice, stock: parsedStock, image: newProduct.image || (data && data.image) || null, created_at: new Date().toISOString() };
  setMyProducts((prev) => [created, ...prev]);
  setMyProductsMap((m) => ({ ...(m || {}), [created.id]: created }));
  setNewProduct({ name: '', description: '', category: '', price: '', stock: '', image: '' });
  setAddErrors({});
        Keyboard.dismiss();
  Keyboard.dismiss();
  // refresh in background
  refreshProducts().catch((e) => console.warn('refresh after add failed', e));
      }
    } catch (err) {
      Alert.alert('Error', err.message || String(err));
      console.error('Add product error:', err);
    } finally {
      setSavingIds((s) => ({ ...s, add: false }));
    }
  }

  async function pickImageForNew() {
    if (!hasImagePermission) {
      Alert.alert('Permission required', 'Please allow photo library access in settings');
      return;
    }
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7, allowsEditing: true });
      // support both older and newer Expo ImagePicker result shapes
      const canceled = res.hasOwnProperty('cancelled') ? res.cancelled : res.hasOwnProperty('canceled') ? res.canceled : false;
      if (!canceled) {
        const uri = res.uri || (res.assets && res.assets[0] && res.assets[0].uri);
        if (uri) {
          setNewProduct((p) => ({ ...p, image: uri }));
        }
      }
    } catch (err) {
      console.error('Pick image error', err);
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
      console.error('Pick image error', err);
    }
  }

  // bulk actions removed from header - functionality can be restored elsewhere if needed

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
        if (updates.description) form.append('description', updates.description || '');
        try {
          const uri = updates.image;
          const uriParts = uri.split('.');
          const ext = uriParts.length > 1 ? uriParts[uriParts.length - 1].split('?')[0] : 'jpg';
          const mimeType = ext.toLowerCase() === 'png' ? 'image/png' : 'image/jpeg';
          form.append('image', { uri: uri, name: `photo.${ext}`, type: mimeType });
        } catch (err) {
          console.warn('Could not append image to form data for update', err);
        }

        const res = await fetch(`${BACKEND_URL}/api/shopkeeper/products/${productId}`, {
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
        data = await fetchJson(`${BACKEND_URL}/api/shopkeeper/products/${productId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(updates),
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
      console.error('Update my product error:', err);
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

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: width < 500 ? 12 : 32, paddingTop: 16, paddingBottom: 8 }}>
        {/* Header */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <View>
            <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text }}>Products</Text>
            <Text style={{ color: colors.subtext, marginTop: 2 }}>{`${myProducts.length} in your catalog`}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {/* Floating Add button now available; keep header compact */}
            <TouchableOpacity onPress={() => setShowAddModal(true)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="Add Product" style={{ backgroundColor: colors.button, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12 }}>
              <Text style={{ color: colors.buttonText, fontWeight: '700' }}>Add</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Add product modal is rendered below as a Modal to keep UI clean */}
        <View style={{ marginBottom: 16, alignSelf: 'center' }}>
          <Text style={{ fontWeight: '700', color: colors.subtext }}>{`${myProducts.length} in your catalog`}</Text>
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
        extraData={{ prices, stocks, savingIds, myProductsMap, editing }}
        contentContainerStyle={{ paddingHorizontal: width < 500 ? 8 : 32, paddingBottom: 40, paddingTop: 6 }}
        renderItem={({ item }) => {
          const price = prices[item.id] ?? item.price ?? "";
          const stock = stocks[item.id] ?? item.stock ?? "";
          const isSavedByShopkeeper = true; // owner view: all items listed are owned by shopkeeper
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
                  <Text style={{ color: colors.subtext, marginTop: 4 }}>{item.category}</Text>
                  {isSavedByShopkeeper && (<Text style={{ color: colors.accent, marginTop: 6, fontWeight: '700' }}>Saved for your shop</Text>)}
                  {myProductsMap[item.id] && (
                    <View style={{ marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View style={{ backgroundColor: isDark ? '#1f2937' : '#eef2ff', paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8 }}>
                        <Text style={{ color: isDark ? '#9ca3af' : '#4338ca', fontSize: 12, fontWeight: '700' }}>Owner</Text>
                      </View>
                      {!editing[item.id] ? (
                        <TouchableOpacity onPress={() => setEditing((e) => ({ ...e, [item.id]: true }))}>
                          <Text style={{ color: colors.accent, fontWeight: '700' }}>Edit</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  )}
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: colors.subtext }}>ID: {item.id}</Text>
                </View>
              </View>

              {/* Inline edit panel for owner */}
              {editing[item.id] && myProductsMap[item.id] ? (
                <View style={{ marginTop: 12, padding: 10, borderRadius: 10, backgroundColor: isDark ? '#111827' : '#fbfbff' }}>
                  <TextInput placeholder="Name" placeholderTextColor={colors.placeholder} defaultValue={String(myProductsMap[item.id].name || item.name)} onChangeText={(t) => setMyProducts((prev) => prev.map((p) => p.id === item.id ? { ...p, name: t } : p))} style={{ padding: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 8, marginBottom: 8, color: colors.text }} />
                  <TextInput placeholder="Category" placeholderTextColor={colors.placeholder} defaultValue={String(myProductsMap[item.id].category || item.category)} onChangeText={(t) => setMyProducts((prev) => prev.map((p) => p.id === item.id ? { ...p, category: t } : p))} style={{ padding: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 8, marginBottom: 8, color: colors.text }} />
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

              <View style={{ marginTop: 12, flexDirection: 'row', gap: 10 }}>
                <TextInput placeholder="Price" placeholderTextColor={colors.placeholder} value={String(price)} onChangeText={(text) => setPrices((prev) => ({ ...prev, [item.id]: text }))} keyboardType="numeric" style={{ flex: 1, padding: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 10, color: colors.text }} />
                <TextInput placeholder="Stock" placeholderTextColor={colors.placeholder} value={String(stock)} onChangeText={(text) => setStocks((prev) => ({ ...prev, [item.id]: text }))} keyboardType="numeric" style={{ flex: 1, padding: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 10, color: colors.text }} />
              </View>

              <View style={{ marginTop: 12, flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity onPress={() => saveProduct(item.id, price, stock)} disabled={!!savingIds[item.id]} style={{ flex: 1, backgroundColor: colors.button, paddingVertical: 12, borderRadius: 10, alignItems: 'center' }}>
                  {savingIds[item.id] ? <ActivityIndicator color={colors.buttonText} /> : <Text style={{ color: colors.buttonText, fontWeight: '800' }}>{isSavedByShopkeeper ? 'Update' : 'Save'}</Text>}
                </TouchableOpacity>

                {isSavedByShopkeeper && (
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
              {search ? 'No matching products.' : 'No products in your catalog.'}
            </Text>
            {!search ? (
              <Text style={{ color: colors.subtext }}>{"Use \"Add Product\" to add items to your shop."}</Text>
            ) : null}
          </View>
        }
      />
      {/* Add Product Modal */}
      <Modal visible={showAddModal} animationType="slide" transparent={true} onRequestClose={() => setShowAddModal(false)}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.45)', padding: 20 }}>
          <View style={{ width: '100%', maxWidth: 700, backgroundColor: colors.card, borderRadius: 12, padding: 16 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 8 }}>Add Product</Text>
            <TextInput placeholder="Name" value={newProduct.name} onChangeText={(t) => setNewProduct((p)=>({ ...p, name: t }))} placeholderTextColor={colors.placeholder} style={{ padding: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 10, marginBottom: 6, color: colors.text }} />
            <TextInput placeholder="Category" value={newProduct.category} onChangeText={(t) => setNewProduct((p)=>({ ...p, category: t }))} placeholderTextColor={colors.placeholder} style={{ padding: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 10, marginBottom: 10, color: colors.text }} />
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              <TextInput placeholder="Price" keyboardType="numeric" value={newProduct.price} onChangeText={(t) => setNewProduct((p)=>({ ...p, price: t }))} placeholderTextColor={colors.placeholder} style={{ flex: 1, padding: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 10, color: colors.text }} />
              <TextInput placeholder="Stock" keyboardType="numeric" value={newProduct.stock} onChangeText={(t) => setNewProduct((p)=>({ ...p, stock: t }))} placeholderTextColor={colors.placeholder} style={{ flex: 1, padding: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 10, color: colors.text }} />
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
            <TextInput placeholder="Description" value={newProduct.description} onChangeText={(t) => setNewProduct((p)=>({ ...p, description: t }))} placeholderTextColor={colors.placeholder} style={{ padding: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 10, marginBottom: 10, color: colors.text }} />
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

      {/* Floating Add button */}
      <TouchableOpacity onPress={() => setShowAddModal(true)} style={{ position: 'absolute', right: 20, bottom: 30, backgroundColor: colors.button, padding: 16, borderRadius: 28, elevation: 6 }} accessibilityRole="button" accessibilityLabel="Add Product">
        <Text style={{ color: colors.buttonText, fontWeight: '800', fontSize: 16 }}>＋</Text>
      </TouchableOpacity>

      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
