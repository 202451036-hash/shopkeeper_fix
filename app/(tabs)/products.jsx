import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from "expo-constants";
import * as ImagePicker from 'expo-image-picker';
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useCallback, useEffect, useMemo, useState, memo } from "react";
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
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useColorScheme,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const BACKEND_URL = Constants.expoConfig.extra.BACKEND_URL;
const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Category icons mapping
const CATEGORY_ICONS = {
  'dairy': '🥛', 'beverages': '🥤', 'snacks': '🍿', 'fruits': '🍎', 'vegetables': '🥬',
  'bakery': '🍞', 'meat': '🥩', 'seafood': '🐟', 'frozen': '🧊', 'grocery': '🛒',
  'personal care': '🧴', 'household': '🏠', 'baby': '👶', 'pet': '🐕', 'electronics': '📱',
  'uncategorized': '📦', 'default': '📁'
};

const getCategoryIcon = (category) => {
  const key = (category || '').toLowerCase();
  return CATEGORY_ICONS[key] || CATEGORY_ICONS['default'];
};

// Compact Product Row for category view
const ProductRow = memo(({ item, colors, isDark, stock, price, isSaving, onEdit }) => {
  const stockNum = parseInt(stock) || parseInt(item.stock) || 0;
  const isLowStock = stockNum > 0 && stockNum <= 5;
  const isOutOfStock = stockNum === 0;

  return (
    <TouchableOpacity 
      style={[styles.productRow, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => onEdit(item)}
      activeOpacity={0.7}
    >
      <Image source={{ uri: item.image }} style={[styles.rowImage, !item.image && { backgroundColor: isDark ? '#374151' : '#e5e7eb' }]} />
      <View style={styles.rowInfo}>
        <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
        <Text style={[styles.rowPrice, { color: colors.accent }]}>₹{price || item.price || '0'}</Text>
      </View>
      <View style={[styles.rowStock, { 
        backgroundColor: isOutOfStock ? '#fef2f2' : isLowStock ? '#fffbeb' : (isDark ? '#14532d' : '#dcfce7')
      }]}>
        <Text style={[styles.rowStockText, { 
          color: isOutOfStock ? '#dc2626' : isLowStock ? '#d97706' : (isDark ? '#4ade80' : '#16a34a')
        }]}>
          {isOutOfStock ? 'Out' : stockNum}
        </Text>
      </View>
      {isSaving && <ActivityIndicator size="small" color={colors.accent} />}
    </TouchableOpacity>
  );
});

ProductRow.displayName = 'ProductRow';

// Category Card Component
const CategoryCard = memo(({ 
  category, 
  products, 
  isExpanded, 
  onToggle, 
  colors, 
  isDark,
  stocks,
  prices,
  savingIds,
  onEditProduct,
}) => {
  const stats = useMemo(() => {
    let inStock = 0, lowStock = 0, outOfStock = 0;
    products.forEach(p => {
      const s = parseInt(stocks[p.id]) || parseInt(p.stock) || 0;
      if (s === 0) outOfStock++;
      else if (s <= 5) lowStock++;
      else inStock++;
    });
    return { total: products.length, inStock, lowStock, outOfStock };
  }, [products, stocks]);

  return (
    <View style={[styles.categoryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <TouchableOpacity style={styles.categoryHeader} onPress={onToggle} activeOpacity={0.7}>
        <View style={[styles.categoryIconBox, { backgroundColor: isDark ? '#334155' : '#f1f5f9' }]}>
          <Text style={styles.categoryIcon}>{getCategoryIcon(category)}</Text>
        </View>
        <View style={styles.categoryInfo}>
          <Text style={[styles.categoryName, { color: colors.text }]}>{category}</Text>
          <View style={styles.categoryStats}>
            <Text style={[styles.categoryStatText, { color: colors.subtext }]}>
              {stats.total} items
            </Text>
            {stats.outOfStock > 0 && (
              <View style={[styles.miniStat, { backgroundColor: '#fef2f2' }]}>
                <Text style={[styles.miniStatText, { color: '#dc2626' }]}>{stats.outOfStock} out</Text>
              </View>
            )}
            {stats.lowStock > 0 && (
              <View style={[styles.miniStat, { backgroundColor: '#fffbeb' }]}>
                <Text style={[styles.miniStatText, { color: '#d97706' }]}>{stats.lowStock} low</Text>
              </View>
            )}
          </View>
        </View>
        <View style={[styles.expandIcon, { backgroundColor: isDark ? '#334155' : '#f1f5f9' }]}>
          <Text style={{ color: colors.text, fontSize: 16 }}>{isExpanded ? '▼' : '▶'}</Text>
        </View>
      </TouchableOpacity>
      
      {isExpanded && (
        <View style={[styles.categoryProducts, { borderTopColor: colors.border }]}>
          {products.map((item) => (
            <ProductRow
              key={item.id}
              item={item}
              colors={colors}
              isDark={isDark}
              stock={stocks[item.id] ?? String(item.stock || '')}
              price={prices[item.id] ?? String(item.price || '')}
              isSaving={savingIds[item.id]}
              onEdit={onEditProduct}
            />
          ))}
        </View>
      )}
    </View>
  );
});

CategoryCard.displayName = 'CategoryCard';


function ProductCustomize() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  const colors = useMemo(() => ({
    background: isDark ? '#0f172a' : '#f8fafc',
    card: isDark ? '#1e293b' : '#ffffff',
    text: isDark ? '#f1f5f9' : '#1e293b',
    subtext: isDark ? '#94a3b8' : '#64748b',
    accent: isDark ? '#38bdf8' : '#0284c7',
    placeholder: isDark ? '#475569' : '#cbd5e1',
    border: isDark ? '#334155' : '#e2e8f0',
    button: isDark ? '#0ea5e9' : '#0284c7',
    buttonText: '#ffffff',
  }), [isDark]);

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [shopId, setShopId] = useState(null);
  const [token, setToken] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [prices, setPrices] = useState({});
  const [stocks, setStocks] = useState({});
  const [savingIds, setSavingIds] = useState({});
  const [myProducts, setMyProducts] = useState([]);
  const [myProductsMap, setMyProductsMap] = useState({});
  const [globalProducts, setGlobalProducts] = useState([]);
  const [verificationStatus, setVerificationStatus] = useState(null);
  const [viewMode, setViewMode] = useState("my"); // "my" | "global"
  const [expandedCategories, setExpandedCategories] = useState({});
  const [editModal, setEditModal] = useState({ visible: false, product: null, price: '', stock: '' });
  const [addGlobalModal, setAddGlobalModal] = useState({ visible: false, product: null, price: "", stock: "" });
  const [showAddModal, setShowAddModal] = useState(false);
  const [newProduct, setNewProduct] = useState({ name: '', description: '', category: '', price: '', stock: '', image: '' });
  const [hasImagePermission, setHasImagePermission] = useState(false);

  const API_BASE = useMemo(() => (BACKEND_URL || "").replace(/\/$/, "") + "/api/shopkeeper", []);

  // Load auth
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
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        setHasImagePermission(status === 'granted');
      } catch (_err) {}
    })();
  }, []);

  // Fetch helper
  const fetchJson = useCallback(async (url, opts = {}, timeoutMs = 15000) => {
    const headers = new Headers(opts.headers || {});
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, { ...opts, headers, signal: controller.signal });
      clearTimeout(id);
      const text = await res.text();
      let data = null;
      try { data = JSON.parse(text); } catch (err) { throw new Error(`Failed to parse JSON: ${err.message}`); }
      
      if (!res.ok) {
        if (res.status === 403 && data?.verification_status) {
          setVerificationStatus(data.verification_status);
          throw new Error('VERIFICATION_REQUIRED');
        }
        throw new Error(`HTTP ${res.status}: ${data?.message || JSON.stringify(data)}`);
      }
      if (verificationStatus !== 'approved') setVerificationStatus('approved');
      return data;
    } catch (err) {
      if (err.name === 'AbortError') throw new Error(`Request timeout (${timeoutMs}ms)`);
      throw err;
    }
  }, [token, verificationStatus]);

  // Refresh products
  const refreshProducts = useCallback(async () => {
    if (!shopId || !token) return;
    try {
      setLoading(true);
      const myData = await fetchJson(`${API_BASE}/products`);
      const products = myData.products || [];
      setMyProducts(products);
      const mp = {}, pStocks = {}, pPrices = {};
      products.forEach((p) => { 
        mp[p.id] = p; 
        pStocks[p.id] = p.stock != null ? String(p.stock) : ""; 
        pPrices[p.id] = p.price != null ? String(p.price) : ""; 
      });
      setMyProductsMap(mp);
      setStocks(pStocks);
      setPrices(pPrices);

      const gdata = await fetchJson(`${API_BASE}/global-products`);
      setGlobalProducts(gdata.products || []);
    } catch (err) {
      if (err.message !== 'VERIFICATION_REQUIRED') console.log("Refresh error:", err.message);
    } finally {
      setLoading(false);
    }
  }, [shopId, token, fetchJson, API_BASE]);

  useEffect(() => { if (shopId && token) refreshProducts(); }, [shopId, token, refreshProducts]);


  // Grouped products by category
  const { categories, stats, filteredCount } = useMemo(() => {
    const q = search.toLowerCase();
    const list = viewMode === "global" ? globalProducts : myProducts;
    const filteredList = list.filter((p) => (p.name || "").toLowerCase().includes(q));
    
    // Calculate overall stats
    let totalCount = 0, inStockCount = 0, lowStockCount = 0, outOfStockCount = 0;
    if (viewMode === "my") {
      filteredList.forEach(p => {
        totalCount++;
        const s = parseInt(stocks[p.id]) || parseInt(p.stock) || 0;
        if (s === 0) outOfStockCount++;
        else if (s <= 5) lowStockCount++;
        else inStockCount++;
      });
    }
    
    // Group by category
    const grouped = {};
    filteredList.forEach(p => {
      const cat = (p.category || 'Uncategorized').trim();
      const normalizedCat = cat.charAt(0).toUpperCase() + cat.slice(1).toLowerCase();
      if (!grouped[normalizedCat]) grouped[normalizedCat] = [];
      grouped[normalizedCat].push(p);
    });
    
    // Sort categories (Uncategorized last)
    const sortedCategories = Object.keys(grouped)
      .sort((a, b) => {
        if (a === 'Uncategorized') return 1;
        if (b === 'Uncategorized') return -1;
        return a.localeCompare(b);
      })
      .map(cat => ({ name: cat, products: grouped[cat] }));
    
    return { 
      categories: sortedCategories, 
      stats: { total: totalCount, inStock: inStockCount, lowStock: lowStockCount, outOfStock: outOfStockCount },
      filteredCount: filteredList.length
    };
  }, [search, myProducts, globalProducts, viewMode, stocks]);

  // Toggle category expansion
  const toggleCategory = useCallback((categoryName) => {
    setExpandedCategories(prev => ({ ...prev, [categoryName]: !prev[categoryName] }));
  }, []);

  // Expand/Collapse all
  const expandAll = useCallback(() => {
    const expanded = {};
    categories.forEach(c => { expanded[c.name] = true; });
    setExpandedCategories(expanded);
  }, [categories]);

  const collapseAll = useCallback(() => {
    setExpandedCategories({});
  }, []);

  // Edit product modal
  const openEditModal = useCallback((product) => {
    setEditModal({
      visible: true,
      product,
      price: prices[product.id] ?? String(product.price || ''),
      stock: stocks[product.id] ?? String(product.stock || ''),
    });
  }, [prices, stocks]);

  const handleAddGlobal = useCallback((item) => {
    setAddGlobalModal({ visible: true, product: item, price: item.price != null ? String(item.price) : "", stock: "1" });
  }, []);


  // Save product from edit modal
  const saveProductFromModal = useCallback(async () => {
    const { product, price, stock } = editModal;
    if (!product || !token) return;
    
    setSavingIds(s => ({ ...s, [product.id]: true }));
    try {
      const updates = {};
      if (price !== "" && price != null) {
        const pnum = Number(price);
        if (Number.isNaN(pnum) || pnum < 0) { Alert.alert('Invalid price'); return; }
        updates.price = pnum;
      }
      if (stock !== "" && stock != null) {
        const snum = Number(stock);
        if (Number.isNaN(snum) || snum < 0) { Alert.alert('Invalid stock'); return; }
        updates.stock = snum;
      }
      if (Object.keys(updates).length === 0) { Alert.alert('No changes'); return; }

      const data = await fetchJson(`${API_BASE}/products/${product.id}`, { 
        method: 'PUT', 
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify(updates) 
      });
      if (data.success) {
        Alert.alert('Success', 'Product updated');
        setMyProducts(prev => prev.map(p => p.id === product.id ? { ...p, ...updates } : p));
        setMyProductsMap(m => ({ ...m, [product.id]: { ...m[product.id], ...updates } }));
        setPrices(prev => ({ ...prev, [product.id]: String(updates.price ?? prev[product.id]) }));
        setStocks(prev => ({ ...prev, [product.id]: String(updates.stock ?? prev[product.id]) }));
        setEditModal({ visible: false, product: null, price: '', stock: '' });
      } else {
        Alert.alert('Failed', data.message || 'Could not save');
      }
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSavingIds(s => ({ ...s, [product.id]: false }));
    }
  }, [editModal, token, fetchJson, API_BASE]);

  const deleteProduct = useCallback((productId) => {
    Alert.alert('Delete Product', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        setSavingIds(s => ({ ...s, [productId]: true }));
        try {
          const data = await fetchJson(`${API_BASE}/products/${productId}`, { method: 'DELETE' });
          if (data.success) {
            Alert.alert('Deleted');
            setMyProducts(prev => prev.filter(p => p.id !== productId));
            setMyProductsMap(m => { const mp = { ...m }; delete mp[productId]; return mp; });
            setEditModal({ visible: false, product: null, price: '', stock: '' });
          } else {
            Alert.alert('Failed', data.message);
          }
        } catch (err) {
          Alert.alert('Error', err.message);
        } finally {
          setSavingIds(s => ({ ...s, [productId]: false }));
        }
      }}
    ]);
  }, [fetchJson, API_BASE]);

  const addProduct = useCallback(async () => {
    if (!token) { Alert.alert('Not authenticated'); return; }
    if (!newProduct.name?.trim()) { Alert.alert('Name required'); return; }
    const parsedPrice = Number(newProduct.price);
    const parsedStock = Number(newProduct.stock);
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) { Alert.alert('Invalid price'); return; }
    if (Number.isNaN(parsedStock) || parsedStock < 0) { Alert.alert('Invalid stock'); return; }

    setSavingIds(s => ({ ...s, add: true }));
    try {
      let data;
      const isLocalImage = newProduct.image && !String(newProduct.image).startsWith('http');
      
      if (isLocalImage) {
        const form = new FormData();
        form.append('name', newProduct.name);
        form.append('description', newProduct.description || '');
        form.append('category', newProduct.category || '');
        form.append('price', String(newProduct.price));
        form.append('stock', String(newProduct.stock));
        const uri = newProduct.image;
        const ext = uri.split('.').pop()?.split('?')[0] || 'jpg';
        form.append('image', { uri, name: `photo.${ext}`, type: ext === 'png' ? 'image/png' : 'image/jpeg' });
        
        const res = await fetch(`${API_BASE}/products`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
        data = await res.json();
        if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      } else {
        data = await fetchJson(`${API_BASE}/products`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...newProduct, price: parsedPrice, stock: parsedStock }),
        });
      }

      if (data.success) {
        Alert.alert('Success', 'Product created');
        setNewProduct({ name: '', description: '', category: '', price: '', stock: '', image: '' });
        Keyboard.dismiss();
        setShowAddModal(false);
        refreshProducts();
      }
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSavingIds(s => ({ ...s, add: false }));
    }
  }, [token, newProduct, fetchJson, API_BASE, refreshProducts]);


  const addFromGlobalConfirm = useCallback(async () => {
    const { product, price, stock } = addGlobalModal;
    if (!product || !stock) { Alert.alert('Stock required'); return; }
    const parsedStock = Number(stock);
    const parsedPrice = price ? Number(price) : null;
    if (Number.isNaN(parsedStock) || parsedStock < 0) { Alert.alert('Invalid stock'); return; }

    setSavingIds(s => ({ ...s, addGlobal: true }));
    try {
      const data = await fetchJson(`${API_BASE}/products/from-global`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ global_product_id: product.id, price: parsedPrice, stock: parsedStock }),
      });
      if (data.success) {
        Alert.alert('Success', 'Product added to your catalog');
        setAddGlobalModal({ visible: false, product: null, price: "", stock: "" });
        setViewMode("my");
        refreshProducts();
      } else {
        Alert.alert('Failed', data.message);
      }
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSavingIds(s => ({ ...s, addGlobal: false }));
    }
  }, [addGlobalModal, fetchJson, API_BASE, refreshProducts]);

  const pickImageForNew = useCallback(async () => {
    if (!hasImagePermission) { Alert.alert('Permission required'); return; }
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7, allowsEditing: true });
      if (!res.canceled && res.assets?.[0]?.uri) {
        setNewProduct(p => ({ ...p, image: res.assets[0].uri }));
      }
    } catch (err) {}
  }, [hasImagePermission]);

  // Loading states
  if (authLoading) {
    return (
      <SafeAreaView style={[styles.centerContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={[styles.loadingText, { color: colors.subtext }]}>Checking authentication...</Text>
      </SafeAreaView>
    );
  }

  if (!token || !shopId) {
    return (
      <SafeAreaView style={[styles.centerContainer, { backgroundColor: colors.background }]}>
        <Text style={styles.lockIcon}>🔒</Text>
        <Text style={[styles.authTitle, { color: colors.text }]}>Sign In Required</Text>
        <Text style={[styles.authText, { color: colors.subtext }]}>Please sign in to manage your products</Text>
        <TouchableOpacity onPress={() => router.replace("/signin")} style={[styles.signInBtn, { backgroundColor: colors.accent }]}>
          <Text style={styles.signInText}>Sign In</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={[styles.centerContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={[styles.loadingText, { color: colors.subtext }]}>Loading products...</Text>
      </SafeAreaView>
    );
  }

  if (verificationStatus && verificationStatus !== 'approved') {
    return (
      <SafeAreaView style={[styles.centerContainer, { backgroundColor: colors.background }]}>
        <Text style={styles.verifyIcon}>{verificationStatus === 'pending' ? '⏳' : '❌'}</Text>
        <Text style={[styles.verifyTitle, { color: colors.text }]}>
          {verificationStatus === 'pending' ? 'Verification Pending' : 'Account Not Verified'}
        </Text>
        <Text style={[styles.verifyText, { color: colors.subtext }]}>
          {verificationStatus === 'pending' 
            ? 'Your account is awaiting admin approval.'
            : 'Your account verification was denied. Contact support.'}
        </Text>
      </SafeAreaView>
    );
  }


  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex1}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <View>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Products</Text>
            <Text style={[styles.headerSubtitle, { color: colors.subtext }]}>
              {viewMode === "my" ? `${categories.length} categories • ${myProducts.length} items` : `${globalProducts.length} global items`}
            </Text>
          </View>
          <TouchableOpacity onPress={refreshProducts} style={[styles.refreshBtn, { backgroundColor: isDark ? '#334155' : '#e2e8f0' }]}>
            <Text style={styles.refreshIcon}>↻</Text>
          </TouchableOpacity>
        </View>

        {/* Stats Summary */}
        {viewMode === "my" && myProducts.length > 0 && (
          <View style={styles.statsRow}>
            <View style={[styles.statPill, { backgroundColor: isDark ? '#1e3a5f' : '#eff6ff' }]}>
              <Text style={[styles.statPillText, { color: isDark ? '#60a5fa' : '#2563eb' }]}>{stats.total} Total</Text>
            </View>
            <View style={[styles.statPill, { backgroundColor: isDark ? '#14532d' : '#f0fdf4' }]}>
              <Text style={[styles.statPillText, { color: isDark ? '#4ade80' : '#16a34a' }]}>{stats.inStock} In Stock</Text>
            </View>
            {stats.lowStock > 0 && (
              <View style={[styles.statPill, { backgroundColor: '#fffbeb' }]}>
                <Text style={[styles.statPillText, { color: '#d97706' }]}>{stats.lowStock} Low</Text>
              </View>
            )}
            {stats.outOfStock > 0 && (
              <View style={[styles.statPill, { backgroundColor: '#fef2f2' }]}>
                <Text style={[styles.statPillText, { color: '#dc2626' }]}>{stats.outOfStock} Out</Text>
              </View>
            )}
          </View>
        )}

        {/* Tab Toggle */}
        <View style={styles.tabContainer}>
          <View style={[styles.tabToggle, { backgroundColor: isDark ? '#1e293b' : '#f1f5f9' }]}>
            <TouchableOpacity 
              onPress={() => setViewMode("my")} 
              style={[styles.tabBtn, viewMode === "my" && { backgroundColor: colors.button }]}
            >
              <Text style={[styles.tabText, { color: viewMode === "my" ? '#fff' : colors.subtext }]}>🏪 My Products</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={() => setViewMode("global")} 
              style={[styles.tabBtn, viewMode === "global" && { backgroundColor: colors.button }]}
            >
              <Text style={[styles.tabText, { color: viewMode === "global" ? '#fff' : colors.subtext }]}>🌐 Global</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Search */}
        <View style={[styles.searchContainer, { backgroundColor: isDark ? '#1e293b' : '#fff', borderColor: colors.border }]}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            placeholder="Search products..."
            placeholderTextColor={colors.placeholder}
            value={search}
            onChangeText={setSearch}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} style={styles.clearSearch}>
              <Text style={{ color: colors.subtext }}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Expand/Collapse Controls */}
        {viewMode === "my" && categories.length > 0 && (
          <View style={styles.expandControls}>
            <TouchableOpacity onPress={expandAll} style={[styles.expandBtn, { borderColor: colors.border }]}>
              <Text style={[styles.expandBtnText, { color: colors.accent }]}>Expand All</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={collapseAll} style={[styles.expandBtn, { borderColor: colors.border }]}>
              <Text style={[styles.expandBtnText, { color: colors.accent }]}>Collapse All</Text>
            </TouchableOpacity>
          </View>
        )}


        {/* Category List (My Products) */}
        {viewMode === "my" && (
          <ScrollView style={styles.flex1} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
            {categories.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyIcon}>📦</Text>
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  {search ? 'No Results' : 'No Products Yet'}
                </Text>
                <Text style={[styles.emptySubtext, { color: colors.subtext }]}>
                  {search ? `No products match "${search}"` : "Tap + to add your first product"}
                </Text>
              </View>
            ) : (
              categories.map((cat) => (
                <CategoryCard
                  key={cat.name}
                  category={cat.name}
                  products={cat.products}
                  isExpanded={expandedCategories[cat.name]}
                  onToggle={() => toggleCategory(cat.name)}
                  colors={colors}
                  isDark={isDark}
                  stocks={stocks}
                  prices={prices}
                  savingIds={savingIds}
                  onEditProduct={openEditModal}
                />
              ))
            )}
          </ScrollView>
        )}

        {/* Global Products List */}
        {viewMode === "global" && (
          <ScrollView style={styles.flex1} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
            {categories.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyIcon}>🌐</Text>
                <Text style={[styles.emptyTitle, { color: colors.text }]}>No Global Products</Text>
                <Text style={[styles.emptySubtext, { color: colors.subtext }]}>
                  {search ? `No products match "${search}"` : "No global products available"}
                </Text>
              </View>
            ) : (
              categories.map((cat) => (
                <View key={cat.name} style={[styles.globalCategorySection, { borderColor: colors.border }]}>
                  <View style={styles.globalCategoryHeader}>
                    <Text style={styles.globalCategoryIcon}>{getCategoryIcon(cat.name)}</Text>
                    <Text style={[styles.globalCategoryName, { color: colors.text }]}>{cat.name}</Text>
                    <Text style={[styles.globalCategoryCount, { color: colors.subtext }]}>{cat.products.length}</Text>
                  </View>
                  {cat.products.map((item) => (
                    <TouchableOpacity 
                      key={item.id}
                      style={[styles.globalProductRow, { backgroundColor: colors.card, borderColor: colors.border }]}
                      onPress={() => handleAddGlobal(item)}
                      activeOpacity={0.7}
                    >
                      <Image source={{ uri: item.image }} style={styles.globalRowImage} />
                      <View style={styles.globalRowInfo}>
                        <Text style={[styles.globalRowName, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
                        <Text style={[styles.globalRowPrice, { color: colors.accent }]}>₹{item.price || '0'}</Text>
                      </View>
                      <View style={[styles.addGlobalBtn, { backgroundColor: '#10b981' }]}>
                        <Text style={styles.addGlobalBtnText}>+ Add</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              ))
            )}
          </ScrollView>
        )}


        {/* Edit Product Modal */}
        <Modal visible={editModal.visible} animationType="slide" transparent onRequestClose={() => setEditModal({ visible: false, product: null, price: '', stock: '' })}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>Edit Product</Text>
                <TouchableOpacity onPress={() => setEditModal({ visible: false, product: null, price: '', stock: '' })}>
                  <Text style={{ color: colors.subtext, fontSize: 24 }}>✕</Text>
                </TouchableOpacity>
              </View>
              
              {editModal.product && (
                <>
                  <View style={[styles.editProductPreview, { backgroundColor: isDark ? '#0f172a' : '#f8fafc', borderColor: colors.border }]}>
                    <Image source={{ uri: editModal.product.image }} style={styles.editPreviewImage} />
                    <View style={styles.editPreviewInfo}>
                      <Text style={[styles.editPreviewName, { color: colors.text }]}>{editModal.product.name}</Text>
                      <Text style={[styles.editPreviewCategory, { color: colors.subtext }]}>{editModal.product.category || 'Uncategorized'}</Text>
                    </View>
                  </View>
                  
                  <View style={styles.editInputRow}>
                    <View style={styles.editInputWrapper}>
                      <Text style={[styles.editInputLabel, { color: colors.subtext }]}>Price (₹)</Text>
                      <TextInput 
                        placeholder="0" 
                        keyboardType="numeric" 
                        value={editModal.price} 
                        onChangeText={t => setEditModal(s => ({ ...s, price: t }))} 
                        placeholderTextColor={colors.placeholder} 
                        style={[styles.editInput, { borderColor: colors.border, color: colors.text, backgroundColor: isDark ? '#0f172a' : '#fff' }]} 
                      />
                    </View>
                    <View style={styles.editInputWrapper}>
                      <Text style={[styles.editInputLabel, { color: colors.subtext }]}>Stock</Text>
                      <TextInput 
                        placeholder="0" 
                        keyboardType="numeric" 
                        value={editModal.stock} 
                        onChangeText={t => setEditModal(s => ({ ...s, stock: t }))} 
                        placeholderTextColor={colors.placeholder} 
                        style={[styles.editInput, { borderColor: colors.border, color: colors.text, backgroundColor: isDark ? '#0f172a' : '#fff' }]} 
                      />
                    </View>
                  </View>
                  
                  <View style={styles.modalActions}>
                    <TouchableOpacity 
                      onPress={() => deleteProduct(editModal.product.id)} 
                      style={[styles.deleteModalBtn, { borderColor: '#fca5a5' }]}
                    >
                      <Text style={styles.deleteModalBtnText}>Delete</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      onPress={saveProductFromModal} 
                      disabled={savingIds[editModal.product?.id]} 
                      style={[styles.saveModalBtn, { backgroundColor: colors.button }]}
                    >
                      {savingIds[editModal.product?.id] ? <ActivityIndicator color="#fff" size="small" /> : 
                        <Text style={styles.saveModalBtnText}>Save Changes</Text>}
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          </View>
        </Modal>


        {/* Add Product Modal */}
        <Modal visible={showAddModal} animationType="slide" transparent onRequestClose={() => setShowAddModal(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>Add Product</Text>
                <TouchableOpacity onPress={() => setShowAddModal(false)}>
                  <Text style={{ color: colors.subtext, fontSize: 24 }}>✕</Text>
                </TouchableOpacity>
              </View>
              
              <TextInput 
                placeholder="Product Name *" 
                value={newProduct.name} 
                onChangeText={t => setNewProduct(p => ({ ...p, name: t }))} 
                placeholderTextColor={colors.placeholder} 
                style={[styles.modalInput, { borderColor: colors.border, color: colors.text, backgroundColor: isDark ? '#0f172a' : '#f8fafc' }]} 
              />
              <TextInput 
                placeholder="Category" 
                value={newProduct.category} 
                onChangeText={t => setNewProduct(p => ({ ...p, category: t }))} 
                placeholderTextColor={colors.placeholder} 
                style={[styles.modalInput, { borderColor: colors.border, color: colors.text, backgroundColor: isDark ? '#0f172a' : '#f8fafc' }]} 
              />
              <View style={styles.modalRow}>
                <TextInput 
                  placeholder="Price *" 
                  keyboardType="numeric" 
                  value={newProduct.price} 
                  onChangeText={t => setNewProduct(p => ({ ...p, price: t }))} 
                  placeholderTextColor={colors.placeholder} 
                  style={[styles.modalInputHalf, { borderColor: colors.border, color: colors.text, backgroundColor: isDark ? '#0f172a' : '#f8fafc' }]} 
                />
                <TextInput 
                  placeholder="Stock *" 
                  keyboardType="numeric" 
                  value={newProduct.stock} 
                  onChangeText={t => setNewProduct(p => ({ ...p, stock: t }))} 
                  placeholderTextColor={colors.placeholder} 
                  style={[styles.modalInputHalf, { borderColor: colors.border, color: colors.text, backgroundColor: isDark ? '#0f172a' : '#f8fafc' }]} 
                />
              </View>
              
              <View style={styles.imagePickerRow}>
                <TouchableOpacity onPress={pickImageForNew} style={[styles.pickImageBtn, { borderColor: colors.border }]}>
                  <Text style={[styles.pickImageText, { color: colors.accent }]}>📷 Pick Image</Text>
                </TouchableOpacity>
                {newProduct.image && (
                  <View style={styles.imagePreviewContainer}>
                    <Image source={{ uri: newProduct.image }} style={styles.modalImagePreview} />
                    <TouchableOpacity onPress={() => setNewProduct(p => ({ ...p, image: '' }))} style={styles.clearImageBtn}>
                      <Text style={styles.clearImageText}>✕</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
              
              <TextInput 
                placeholder="Description (optional)" 
                value={newProduct.description} 
                onChangeText={t => setNewProduct(p => ({ ...p, description: t }))} 
                placeholderTextColor={colors.placeholder} 
                multiline
                style={[styles.modalInput, styles.modalTextArea, { borderColor: colors.border, color: colors.text, backgroundColor: isDark ? '#0f172a' : '#f8fafc' }]} 
              />
              
              <View style={styles.modalActions}>
                <TouchableOpacity onPress={() => setShowAddModal(false)} style={[styles.modalCancelBtn, { borderColor: colors.border }]}>
                  <Text style={[styles.modalCancelText, { color: colors.text }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={addProduct} disabled={savingIds.add} style={[styles.modalCreateBtn, { backgroundColor: colors.button }]}>
                  {savingIds.add ? <ActivityIndicator color="#fff" size="small" /> : 
                    <Text style={styles.modalCreateText}>Create</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>


        {/* Add from Global Modal */}
        <Modal visible={addGlobalModal.visible} animationType="slide" transparent onRequestClose={() => setAddGlobalModal({ visible: false, product: null, price: "", stock: "" })}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>Add to My Shop</Text>
                <TouchableOpacity onPress={() => setAddGlobalModal({ visible: false, product: null, price: "", stock: "" })}>
                  <Text style={{ color: colors.subtext, fontSize: 24 }}>✕</Text>
                </TouchableOpacity>
              </View>
              
              {addGlobalModal.product && (
                <View style={[styles.editProductPreview, { backgroundColor: isDark ? '#0f172a' : '#f8fafc', borderColor: colors.border }]}>
                  <Image source={{ uri: addGlobalModal.product.image }} style={styles.editPreviewImage} />
                  <View style={styles.editPreviewInfo}>
                    <Text style={[styles.editPreviewName, { color: colors.text }]}>{addGlobalModal.product.name}</Text>
                    <Text style={[styles.globalRowPrice, { color: colors.accent }]}>Suggested: ₹{addGlobalModal.product.price || '0'}</Text>
                  </View>
                </View>
              )}
              
              <TextInput 
                placeholder="Your Price (optional)" 
                keyboardType="numeric" 
                value={addGlobalModal.price} 
                onChangeText={t => setAddGlobalModal(s => ({ ...s, price: t }))} 
                placeholderTextColor={colors.placeholder} 
                style={[styles.modalInput, { borderColor: colors.border, color: colors.text, backgroundColor: isDark ? '#0f172a' : '#f8fafc' }]} 
              />
              <TextInput 
                placeholder="Initial Stock *" 
                keyboardType="numeric" 
                value={addGlobalModal.stock} 
                onChangeText={t => setAddGlobalModal(s => ({ ...s, stock: t }))} 
                placeholderTextColor={colors.placeholder} 
                style={[styles.modalInput, { borderColor: colors.border, color: colors.text, backgroundColor: isDark ? '#0f172a' : '#f8fafc' }]} 
              />
              
              <View style={styles.modalActions}>
                <TouchableOpacity onPress={() => setAddGlobalModal({ visible: false, product: null, price: "", stock: "" })} style={[styles.modalCancelBtn, { borderColor: colors.border }]}>
                  <Text style={[styles.modalCancelText, { color: colors.text }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={addFromGlobalConfirm} disabled={savingIds.addGlobal} style={[styles.modalCreateBtn, { backgroundColor: '#10b981' }]}>
                  {savingIds.addGlobal ? <ActivityIndicator color="#fff" size="small" /> : 
                    <Text style={styles.modalCreateText}>Add to Shop</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* FAB */}
        {viewMode === "my" && (
          <TouchableOpacity onPress={() => setShowAddModal(true)} style={[styles.fab, { backgroundColor: colors.button }]} activeOpacity={0.8}>
            <Text style={styles.fabText}>+</Text>
          </TouchableOpacity>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}


const styles = StyleSheet.create({
  flex1: { flex: 1 },
  container: { flex: 1 },
  
  // Center states
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  loadingText: { marginTop: 16, fontSize: 15 },
  lockIcon: { fontSize: 64, marginBottom: 16 },
  authTitle: { fontSize: 22, fontWeight: '700', marginBottom: 8 },
  authText: { fontSize: 15, textAlign: 'center', marginBottom: 24 },
  signInBtn: { paddingVertical: 14, paddingHorizontal: 48, borderRadius: 12 },
  signInText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  verifyIcon: { fontSize: 64, marginBottom: 16 },
  verifyTitle: { fontSize: 22, fontWeight: '700', marginBottom: 12 },
  verifyText: { fontSize: 15, textAlign: 'center', lineHeight: 24 },
  
  // Header
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, borderBottomWidth: 1 },
  headerTitle: { fontSize: 28, fontWeight: '800' },
  headerSubtitle: { marginTop: 4, fontSize: 13 },
  refreshBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  refreshIcon: { fontSize: 20 },
  
  // Stats
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 20, paddingVertical: 10, gap: 8 },
  statPill: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20 },
  statPillText: { fontSize: 12, fontWeight: '700' },
  
  // Tabs
  tabContainer: { paddingHorizontal: 20, paddingVertical: 8 },
  tabToggle: { flexDirection: 'row', borderRadius: 12, padding: 4 },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  tabText: { fontWeight: '700', fontSize: 13 },
  
  // Search
  searchContainer: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, borderRadius: 12, paddingHorizontal: 12, borderWidth: 1, marginBottom: 8 },
  searchIcon: { fontSize: 16, marginRight: 8 },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 15 },
  clearSearch: { padding: 4 },
  
  // Expand controls
  expandControls: { flexDirection: 'row', paddingHorizontal: 20, gap: 10, marginBottom: 8 },
  expandBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1 },
  expandBtnText: { fontSize: 12, fontWeight: '600' },
  
  // List
  listContent: { paddingHorizontal: 20, paddingBottom: 100 },

  
  // Category Card
  categoryCard: { borderRadius: 16, borderWidth: 1, marginBottom: 12, overflow: 'hidden' },
  categoryHeader: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  categoryIconBox: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  categoryIcon: { fontSize: 22 },
  categoryInfo: { flex: 1 },
  categoryName: { fontSize: 16, fontWeight: '700', marginBottom: 2 },
  categoryStats: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  categoryStatText: { fontSize: 13 },
  miniStat: { paddingVertical: 2, paddingHorizontal: 6, borderRadius: 6 },
  miniStatText: { fontSize: 10, fontWeight: '700' },
  expandIcon: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  categoryProducts: { borderTopWidth: 1, paddingVertical: 8 },
  
  // Product Row
  productRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14, gap: 10, marginHorizontal: 8, marginVertical: 4, borderRadius: 10, borderWidth: 1 },
  rowImage: { width: 40, height: 40, borderRadius: 8 },
  rowInfo: { flex: 1 },
  rowName: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  rowPrice: { fontSize: 13, fontWeight: '700' },
  rowStock: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 6, minWidth: 36, alignItems: 'center' },
  rowStockText: { fontSize: 11, fontWeight: '700' },
  
  // Global Category Section
  globalCategorySection: { marginBottom: 16, borderBottomWidth: 1, paddingBottom: 8 },
  globalCategoryHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  globalCategoryIcon: { fontSize: 18 },
  globalCategoryName: { fontSize: 15, fontWeight: '700', flex: 1 },
  globalCategoryCount: { fontSize: 13 },
  globalProductRow: { flexDirection: 'row', alignItems: 'center', padding: 10, gap: 10, marginBottom: 8, borderRadius: 12, borderWidth: 1 },
  globalRowImage: { width: 44, height: 44, borderRadius: 10 },
  globalRowInfo: { flex: 1 },
  globalRowName: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  globalRowPrice: { fontSize: 13, fontWeight: '700' },
  addGlobalBtn: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
  addGlobalBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  
  // Empty
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, marginTop: 60 },
  emptyIcon: { fontSize: 56, marginBottom: 16 },
  emptyTitle: { fontWeight: '700', fontSize: 18, marginBottom: 8 },
  emptySubtext: { fontSize: 14, textAlign: 'center' },

  
  // Modals
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)', padding: 20 },
  modalContent: { width: '100%', maxWidth: 400, borderRadius: 20, padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: '800' },
  modalInput: { padding: 14, borderWidth: 1.5, borderRadius: 12, marginBottom: 12, fontSize: 15 },
  modalTextArea: { minHeight: 70, textAlignVertical: 'top' },
  modalRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  modalInputHalf: { flex: 1, padding: 14, borderWidth: 1.5, borderRadius: 12, fontSize: 15 },
  imagePickerRow: { flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 12 },
  pickImageBtn: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed' },
  pickImageText: { fontWeight: '600', fontSize: 13 },
  imagePreviewContainer: { position: 'relative' },
  modalImagePreview: { width: 56, height: 56, borderRadius: 10 },
  clearImageBtn: { position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: 10, backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center' },
  clearImageText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 8 },
  modalCancelBtn: { paddingVertical: 12, paddingHorizontal: 18, borderRadius: 10, borderWidth: 1.5 },
  modalCancelText: { fontWeight: '600', fontSize: 14 },
  modalCreateBtn: { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 10 },
  modalCreateText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  
  // Edit Modal
  editProductPreview: { flexDirection: 'row', padding: 12, borderRadius: 12, borderWidth: 1, marginBottom: 16, gap: 12 },
  editPreviewImage: { width: 56, height: 56, borderRadius: 10 },
  editPreviewInfo: { flex: 1, justifyContent: 'center' },
  editPreviewName: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  editPreviewCategory: { fontSize: 13 },
  editInputRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  editInputWrapper: { flex: 1 },
  editInputLabel: { fontSize: 11, fontWeight: '600', marginBottom: 6, textTransform: 'uppercase' },
  editInput: { padding: 14, borderWidth: 1.5, borderRadius: 12, fontSize: 16, fontWeight: '600' },
  deleteModalBtn: { paddingVertical: 12, paddingHorizontal: 18, borderRadius: 10, borderWidth: 1.5, backgroundColor: '#fef2f2' },
  deleteModalBtnText: { color: '#dc2626', fontWeight: '700', fontSize: 14 },
  saveModalBtn: { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 10 },
  saveModalBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  
  // FAB
  fab: { position: 'absolute', right: 20, bottom: 24, width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
  fabText: { color: '#fff', fontWeight: '300', fontSize: 32, marginTop: -2 },
});

export default ProductCustomize;
