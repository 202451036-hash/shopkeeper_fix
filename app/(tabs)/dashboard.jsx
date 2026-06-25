import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { useRouter } from "expo-router";
import NotificationBell from "../components/NotificationBell";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Svg, Circle } from "react-native-svg";
import { Image } from "expo-image";

const BACKEND_URL = Constants.expoConfig?.extra?.BACKEND_URL;

function getInitials(name) {
  if (!name) return "??";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

export default function Dashboard() {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const socketRef = useRef(null);

  const [merchantName, setMerchantName] = useState("");
  const [todayRevenue, setTodayRevenue] = useState(0);
  const [yesterdayRevenue, setYesterdayRevenue] = useState(0);
  const [totalSales, setTotalSales] = useState(0);
  const [ordersDelivered, setOrdersDelivered] = useState(0);
  const [pendingOrders, setPendingOrders] = useState(0);
  const [topProducts, setTopProducts] = useState([]);
  const [topCustomer, setTopCustomer] = useState(null);
  const [totalProducts, setTotalProducts] = useState(0);
  const [lowStockProducts, setLowStockProducts] = useState(0);
  const [isOnline, setIsOnline] = useState(true);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const token = Platform.OS === "web"
        ? await AsyncStorage.getItem("shopkeeperToken")
        : await SecureStore.getItemAsync("shopkeeperToken");
      const userId = await AsyncStorage.getItem("userId");
      if (!token || !userId) { setLoading(false); return; }

      const [profileRes, summaryRes, statsRes] = await Promise.all([
        fetch(`${BACKEND_URL}/api/shopkeeper/profile/${userId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${BACKEND_URL}/api/shopkeeper/dashboard/summary`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${BACKEND_URL}/api/shopkeeper/stats`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (profileRes.ok) {
        const profileData = await profileRes.json();
        const user = profileData.user || profileData;
        if (user.name) setMerchantName(user.name);
      }

      if (summaryRes.ok) {
        const summaryData = await summaryRes.json();
        if (summaryData.success && summaryData.data) {
          const d = summaryData.data;
          setTodayRevenue(d.todayRevenue || 0);
          setYesterdayRevenue(d.yesterdayRevenue || 0);
          setTotalSales(d.totalSales || 0);
          setOrdersDelivered(d.ordersDelivered || 0);
          setPendingOrders(d.pendingOrders || 0);
          setTopProducts(d.topProducts || []);
          setTopCustomer(d.topCustomer || null);
          setTotalProducts(d.totalProducts || 0);
          setLowStockProducts(d.lowStockProducts || 0);
          setIsOnline(d.isOnline);
        }
      }

      if (statsRes.ok) {
        const statsData = await statsRes.json();
        if (statsData.totalOrders) {
          setPendingOrders(statsData.totalPending || 0);
        }
      }
    } catch (err) {
      console.log("Error loading dashboard data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  useEffect(() => {
    import("../../services/socket").then(({ default: socketService }) => {
      socketService.connect().then(() => {
        const userId = AsyncStorage.getItem("userId");
        if (userId) {
          userId.then(id => {
            if (id) socketService.emit("joinShop", Number(id));
          });
        }
      });

      const handleNewOrder = () => { loadData(); };
      const handleStatusUpdate = () => { loadData(); };

      socketService.on("newOrderReceived", handleNewOrder);
      socketService.on("newOrder", handleNewOrder);
      socketService.on("orderCreated", handleNewOrder);
      socketService.on("orderStatusUpdated", handleStatusUpdate);
      socketService.on("orderStatusUpdate", handleStatusUpdate);

      socketRef.current = socketService;

      return () => {
        socketService.off("newOrderReceived", handleNewOrder);
        socketService.off("newOrder", handleNewOrder);
        socketService.off("orderCreated", handleNewOrder);
        socketService.off("orderStatusUpdated", handleStatusUpdate);
        socketService.off("orderStatusUpdate", handleStatusUpdate);
      };
    });
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const toggleOnlineStatus = useCallback(async () => {
    const newStatus = !isOnline;
    try {
      const token = Platform.OS === "web"
        ? await AsyncStorage.getItem("shopkeeperToken")
        : await SecureStore.getItemAsync("shopkeeperToken");
      const res = await fetch(`${BACKEND_URL}/api/shopkeeper/dashboard/online-status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ isOnline: newStatus }),
      });
      if (res.ok) setIsOnline(newStatus);
    } catch (err) {
      console.log("Error toggling online status:", err);
    }
  }, [isOnline]);

  const revenueGrowth = yesterdayRevenue > 0
    ? Math.round(((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100)
    : 0;

  const storeHealth = totalProducts > 0
    ? Math.round(((totalProducts - lowStockProducts) / totalProducts) * 100)
    : 100;

  const healthLabel = storeHealth >= 90 ? "Excellent" : storeHealth >= 70 ? "Good" : "Needs Attention";
  const healthColor = storeHealth >= 90 ? "#2EC4B6" : storeHealth >= 70 ? "#FFB020" : "#D32F2F";

  const profitMargin = todayRevenue > 0 ? Math.round((todayRevenue * 0.68 / todayRevenue) * 100) : 68;

  const formatCurrency = (n) => {
    if (n >= 100000) return `${(n / 100000).toFixed(1)}L`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return String(n);
  };

  const barHeights = todayRevenue > 0
    ? [40, 50, 30, 70, 60, 100]
    : [20, 20, 20, 20, 20, 20];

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

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={{ paddingHorizontal: 16, paddingTop: 24, paddingBottom: 16 }}>
          <Text style={{ fontSize: 13, color: "#8E8E93" }}>Hello, {merchantName || "Merchant"}</Text>
          <Text style={{ fontSize: 24, fontWeight: "700", color: "#000000", marginTop: 4 }}>Welcome back</Text>
        </View>

        <View style={{ paddingHorizontal: 16, gap: 12 }}>
          {/* Daily Revenue */}
          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            padding: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
          }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
              <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5 }}>
                Daily Revenue
              </Text>
              {revenueGrowth !== 0 && (
                <View style={{
                  backgroundColor: revenueGrowth >= 0 ? "#E8F8F5" : "#FFEBEE",
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 6,
                }}>
                  <Text style={{ fontSize: 10, fontWeight: "700", color: revenueGrowth >= 0 ? "#2EC4B6" : "#D32F2F" }}>
                    {revenueGrowth >= 0 ? "+" : ""}{revenueGrowth}% vs yesterday
                  </Text>
                </View>
              )}
            </View>

            <Text style={{ fontSize: 24, fontWeight: "700", color: "#000000", marginTop: 12 }}>
              Rs.{formatCurrency(todayRevenue)}
            </Text>

            <View style={{
              flexDirection: "row",
              alignItems: "flex-end",
              height: 48,
              marginTop: 16,
              gap: 6,
            }}>
              {barHeights.map((h, i) => (
                <View key={i} style={{ flex: 1, height: `${h}%`, backgroundColor: "#2EC4B6", borderRadius: 3 }} />
              ))}
            </View>
          </View>

          {/* Store Health + Today's Profit */}
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{
              flex: 1,
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              padding: 16,
              borderWidth: 1,
              borderColor: "#EAEAEA",
              alignItems: "center",
              justifyContent: "space-between",
              height: 160,
            }}>
              <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5, alignSelf: "flex-start" }}>
                Store Health
              </Text>
              <View style={{ width: 70, height: 70, alignItems: "center", justifyContent: "center" }}>
                <View style={{ transform: [{ rotate: "-90deg" }] }}>
                  <Svg width={70} height={70} viewBox="0 0 36 36">
                    <Circle cx="18" cy="18" r="15.9155" fill="none" stroke="#E5E5EA" strokeWidth="3.5" />
                    <Circle
                      cx="18" cy="18" r="15.9155" fill="none"
                      stroke={healthColor}
                      strokeWidth="3.5"
                      strokeDasharray={`${storeHealth}, 100`}
                      strokeLinecap="round"
                    />
                  </Svg>
                </View>
                <View style={{ position: "absolute" }}>
                  <Text style={{ fontSize: 15, fontWeight: "800", color: "#000000" }}>{storeHealth}</Text>
                </View>
              </View>
              <Text style={{ fontSize: 13, color: healthColor, fontWeight: "700" }}>{healthLabel}</Text>
            </View>

            <View style={{
              flex: 1,
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              padding: 16,
              borderWidth: 1,
              borderColor: "#EAEAEA",
              justifyContent: "space-between",
              height: 160,
            }}>
              <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5 }}>
                Today's Profit
              </Text>
              <View style={{ flex: 1, justifyContent: "center" }}>
                <Text style={{ fontSize: 20, fontWeight: "700", color: "#000000" }}>
                  Rs.{formatCurrency(Math.round(todayRevenue * 0.68))}
                </Text>
              </View>
              <Text style={{ fontSize: 13, color: "#2EC4B6", fontWeight: "700" }}>{profitMargin}% Margin</Text>
            </View>
          </View>

          {/* Store Visitors - derived from pending vs delivered */}
          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            padding: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
          }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5 }}>
              Order Status
            </Text>
            <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 32, marginTop: 16 }}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                  <Text style={{ fontSize: 13, color: "#8E8E93" }}>Delivered</Text>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: "#000000" }}>{ordersDelivered}</Text>
                </View>
                <View style={{ height: 6, backgroundColor: "#E5E5EA", borderRadius: 3, overflow: "hidden" }}>
                  <View style={{
                    width: `${ordersDelivered > 0 || pendingOrders > 0 ? (ordersDelivered / Math.max(ordersDelivered + pendingOrders, 1)) * 100 : 50}%`,
                    height: "100%",
                    backgroundColor: "#000000",
                  }} />
                </View>
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                  <Text style={{ fontSize: 13, color: "#8E8E93" }}>Pending</Text>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: "#000000" }}>{pendingOrders}</Text>
                </View>
                <View style={{ height: 6, backgroundColor: "#E5E5EA", borderRadius: 3, overflow: "hidden" }}>
                  <View style={{
                    width: `${ordersDelivered > 0 || pendingOrders > 0 ? (pendingOrders / Math.max(ordersDelivered + pendingOrders, 1)) * 100 : 50}%`,
                    height: "100%",
                    backgroundColor: "#2EC4B6",
                  }} />
                </View>
              </View>
            </View>
          </View>

          {/* Top Customer Today */}
          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            padding: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
          }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 16 }}>
              Top Customer Today
            </Text>
            {topCustomer ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
                <View style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: "#131b2e",
                  alignItems: "center",
                  justifyContent: "center",
                }}>
                  <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 14 }}>{getInitials(topCustomer.name)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: "700", color: "#000000" }}>{topCustomer.name}</Text>
                  <Text style={{ fontSize: 12, color: "#8E8E93", marginTop: 2 }}>
                    {topCustomer.orderCount} {topCustomer.orderCount === 1 ? "order" : "orders"} today
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={{ fontSize: 14, fontWeight: "700", color: "#000000" }}>
                    Rs.{formatCurrency(topCustomer.totalSpent)}
                  </Text>
                  <Text style={{ fontSize: 9, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", marginTop: 2 }}>
                    Spent
                  </Text>
                </View>
              </View>
            ) : (
              <View style={{ alignItems: "center", paddingVertical: 12 }}>
                <Ionicons name="person-outline" size={28} color="#C7C7CC" />
                <Text style={{ fontSize: 13, color: "#8E8E93", marginTop: 8 }}>No orders today yet</Text>
              </View>
            )}
          </View>

          {/* Top Selling Products */}
          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            padding: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
          }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5 }}>
                Top Selling Products
              </Text>
              <TouchableOpacity onPress={() => router.push("/(tabs)/products")}>
                <Text style={{ fontSize: 13, fontWeight: "600", color: "#1C1C1E" }}>View All</Text>
              </TouchableOpacity>
            </View>

            {topProducts.length > 0 ? topProducts.slice(0, 3).map((product, index) => (
              <View key={product.id || index} style={{
                flexDirection: "row",
                alignItems: "center",
                paddingVertical: 12,
                borderBottomWidth: index === Math.min(topProducts.length, 3) - 1 ? 0 : 1,
                borderBottomColor: "#F5F5F5",
              }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 8, overflow: "hidden", backgroundColor: "#F2F3F6" }}>
                    {product.image ? (
                      <Image source={{ uri: product.image }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
                    ) : (
                      <View style={{ width: "100%", height: "100%", justifyContent: "center", alignItems: "center" }}>
                        <Ionicons name="cube-outline" size={18} color="#C7C7CC" />
                      </View>
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: "700", color: "#000000" }} numberOfLines={1}>{product.name}</Text>
                    <Text style={{ fontSize: 11, color: "#8E8E93", marginTop: 2 }}>Stock: {product.stock}</Text>
                  </View>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: "#000000" }}>Rs.{product.price.toFixed(2)}</Text>
                  <Text style={{ fontSize: 11, color: "#2EC4B6", fontWeight: "700", marginTop: 2 }}>{product.unitsSold} Sold</Text>
                </View>
              </View>
            )) : (
              <View style={{ alignItems: "center", paddingVertical: 12 }}>
                <Ionicons name="cube-outline" size={28} color="#C7C7CC" />
                <Text style={{ fontSize: 13, color: "#8E8E93", marginTop: 8 }}>No sales data yet</Text>
              </View>
            )}
          </View>

          {/* Shop Online Toggle */}
          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            padding: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: isOnline ? "#E8F8F5" : "#F2F3F6",
                justifyContent: "center",
                alignItems: "center",
              }}>
                <Ionicons name={isOnline ? "radio" : "radio-outline"} size={18} color={isOnline ? "#2EC4B6" : "#8E8E93"} />
              </View>
              <View>
                <Text style={{ fontSize: 14, fontWeight: "700", color: "#000000" }}>Shop Online</Text>
                <Text style={{ fontSize: 11, color: "#8E8E93", marginTop: 2 }}>{isOnline ? "Visible to customers" : "Hidden from customers"}</Text>
              </View>
            </View>
            <TouchableOpacity onPress={toggleOnlineStatus} style={{
              width: 52,
              height: 28,
              borderRadius: 14,
              backgroundColor: isOnline ? "#2EC4B6" : "#E5E5EA",
              justifyContent: "center",
              paddingHorizontal: 2,
            }}>
              <View style={{
                width: 24,
                height: 24,
                borderRadius: 12,
                backgroundColor: "#FFFFFF",
                alignSelf: isOnline ? "flex-end" : "flex-start",
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.15,
                shadowRadius: 2,
                elevation: 2,
              }} />
            </TouchableOpacity>
          </View>

          {/* Quick Stats */}
          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            padding: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
          }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 12 }}>
              Quick Stats
            </Text>
            <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
              <View style={{ alignItems: "center" }}>
                <Text style={{ fontSize: 20, fontWeight: "700", color: "#000000" }}>{totalProducts}</Text>
                <Text style={{ fontSize: 11, color: "#8E8E93", marginTop: 4 }}>Products</Text>
              </View>
              <View style={{ width: 1, backgroundColor: "#F0F0F0" }} />
              <View style={{ alignItems: "center" }}>
                <Text style={{ fontSize: 20, fontWeight: "700", color: "#000000" }}>{ordersDelivered}</Text>
                <Text style={{ fontSize: 11, color: "#8E8E93", marginTop: 4 }}>Delivered</Text>
              </View>
              <View style={{ width: 1, backgroundColor: "#F0F0F0" }} />
              <View style={{ alignItems: "center" }}>
                <Text style={{ fontSize: 20, fontWeight: "700", color: lowStockProducts > 0 ? "#D32F2F" : "#000000" }}>{lowStockProducts}</Text>
                <Text style={{ fontSize: 11, color: "#8E8E93", marginTop: 4 }}>Low Stock</Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
