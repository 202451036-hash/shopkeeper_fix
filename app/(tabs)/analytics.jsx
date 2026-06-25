import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useRef, useState } from "react";
import NotificationBell from "../components/NotificationBell";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";

const BACKEND_URL = Constants.expoConfig?.extra?.BACKEND_URL;

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatCurrency(n) {
  if (n >= 10000000) return `${(n / 10000000).toFixed(1)}Cr`;
  if (n >= 100000) return `${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(Math.round(n));
}

function getChartBars(chartData, timeframe) {
  if (!chartData || chartData.length === 0) {
    const labels = timeframe === "daily"
      ? Array.from({ length: 7 }, (_, i) => {
          const d = new Date();
          d.setDate(d.getDate() - 6 + i);
          return { label: DAY_LABELS[d.getDay()], height: 0, active: i === 6 };
        })
      : timeframe === "monthly"
        ? ["W1", "W2", "W3", "W4"].map((w, i, arr) => ({ label: w, height: 0, active: i === arr.length - 1 }))
        : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i, arr) => ({ label: d, height: 0, active: i === arr.length - 1 }));
    return labels;
  }

  const maxRevenue = Math.max(...chartData.map((d) => d.revenue), 1);

  if (timeframe === "daily") {
    const dayMap = {};
    chartData.forEach((d) => {
      const date = new Date(d.day);
      dayMap[date.getDay()] = d.revenue;
    });
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - 6 + i);
      const dayIdx = d.getDay();
      return {
        label: DAY_LABELS[dayIdx],
        height: Math.max(((dayMap[dayIdx] || 0) / maxRevenue) * 100, 4),
        active: i === 6,
        revenue: dayMap[dayIdx] || 0,
      };
    });
  }

  if (timeframe === "monthly") {
    const weekMap = {};
    chartData.forEach((d) => {
      const date = new Date(d.day);
      const weekNum = Math.floor((date.getDate() - 1) / 7);
      weekMap[weekNum] = (weekMap[weekNum] || 0) + d.revenue;
    });
    const weeks = ["W1", "W2", "W3", "W4"];
    return weeks.map((w, i) => ({
      label: w,
      height: Math.max(((weekMap[i] || 0) / maxRevenue) * 100, 4),
      active: i === weeks.length - 1,
      revenue: weekMap[i] || 0,
    }));
  }

  // weekly
  const weekDayMap = {};
  chartData.forEach((d) => {
    const date = new Date(d.day);
    const dayIdx = date.getDay();
    const mondayIdx = dayIdx === 0 ? 6 : dayIdx - 1;
    weekDayMap[mondayIdx] = d.revenue;
  });
  const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return weekDays.map((label, i) => ({
    label,
    height: Math.max(((weekDayMap[i] || 0) / maxRevenue) * 100, 4),
    active: i === 6,
    revenue: weekDayMap[i] || 0,
  }));
}

const CATEGORY_ICONS = {
  Grocery: "basket-outline",
  Beverages: "cafe-outline",
  Hygiene: "shield-checkmark-outline",
  Snacks: "fast-food-outline",
  Dairy: "nutrition-outline",
  default: "cube-outline",
};

export default function AnalyticsScreen() {
  const { width } = useWindowDimensions();
  const [timeframe, setTimeframe] = useState("Weekly");
  const [showTopCustomers, setShowTopCustomers] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [analytics, setAnalytics] = useState(null);

  const loadAnalytics = useCallback(async () => {
    try {
      const token = await SecureStore.getItemAsync("shopkeeperToken");
      if (!token) { setLoading(false); return; }
      const tf = timeframe.toLowerCase();
      const res = await fetch(`${BACKEND_URL}/api/shopkeeper/analytics?timeframe=${tf}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setAnalytics(data);
      } else {
        console.log("Analytics API returned:", data);
        setAnalytics({
          success: true, timeframe: tf, totalSales: 0, growth: 0,
          chartData: [], receivedPct: 0, pendingOrders: 0, lowStockCount: 0,
          topProducts: [], topCustomers: [],
        });
      }
    } catch (err) {
      console.log("Analytics error:", err);
      setAnalytics({
        success: true, timeframe: timeframe.toLowerCase(), totalSales: 0, growth: 0,
        chartData: [], receivedPct: 0, pendingOrders: 0, lowStockCount: 0,
        topProducts: [], topCustomers: [],
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [timeframe]);

  useEffect(() => { loadAnalytics(); }, [loadAnalytics]);
  useFocusEffect(useCallback(() => { loadAnalytics(); }, [loadAnalytics]));

  const socketRef = useRef(null);
  useEffect(() => {
    import("../../services/socket").then(({ default: socketService }) => {
      socketService.connect().then(() => {
        AsyncStorage.getItem("userId").then((id) => {
          if (id) socketService.emit("joinShop", Number(id));
        });
      });

      const handleStatusUpdate = () => { loadAnalytics(); };
      const handleNewOrder = () => { loadAnalytics(); };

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
  }, [loadAnalytics]);

  const onRefresh = useCallback(() => { setRefreshing(true); loadAnalytics(); }, [loadAnalytics]);

  const bars = getChartBars(analytics?.chartData, timeframe.toLowerCase());
  const maxBarHeight = 120;

  if (loading || !analytics) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFC" }} edges={["top"]}>
        <View style={{
          height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
          paddingHorizontal: 16, backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#F0F0F0"
        }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <TouchableOpacity><Ionicons name="menu-outline" size={24} color="#1A1A1A" /></TouchableOpacity>
            <TouchableOpacity><Ionicons name="storefront-outline" size={20} color="#1A1A1A" /></TouchableOpacity>
          </View>
          <Text style={{ fontSize: 18, fontWeight: "700", color: "#000000" }}>Analytics</Text>
          <NotificationBell />
        </View>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" color="#000" />
          <Text style={{ marginTop: 12, color: "#8E8E93" }}>Loading analytics...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const topCustomers = analytics?.topCustomers || [];
  const rank1 = topCustomers[0] || null;
  const restCustomers = topCustomers.slice(1, 5);

  if (showTopCustomers) {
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
          borderBottomColor: "#F0F0F0"
        }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <TouchableOpacity onPress={() => setShowTopCustomers(false)}>
              <Ionicons name="arrow-back" size={24} color="#1A1A1A" />
            </TouchableOpacity>
            <TouchableOpacity>
              <Ionicons name="menu-outline" size={24} color="#1A1A1A" />
            </TouchableOpacity>
          </View>
          <Text style={{ fontSize: 18, fontWeight: "700", color: "#000000" }}>Top Customers</Text>
          <NotificationBell />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <Text style={{ fontSize: 22, fontWeight: "800", color: "#000000", marginTop: 8 }}>
            Valued Patrons
          </Text>
          <Text style={{ fontSize: 14, color: "#48484A", marginTop: 8, lineHeight: 20 }}>
            These are your highest-value customers based on lifetime spend.
          </Text>

          {rank1 && (
            <View style={{
              backgroundColor: "#FFFFFF", borderRadius: 20, borderWidth: 1, borderColor: "#EAEAEA",
              padding: 20, marginTop: 24, position: "relative"
            }}>
              <View style={{
                position: "absolute", top: 20, right: 20,
                backgroundColor: "#000000", borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4,
              }}>
                <Text style={{ fontSize: 12, fontWeight: "800", color: "#FFFFFF" }}>#1</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
                <View style={{ position: "relative" }}>
                  <View style={{
                    width: 64, height: 64, borderRadius: 32,
                    backgroundColor: "#F2F3F6", justifyContent: "center", alignItems: "center",
                  }}>
                    <Text style={{ fontSize: 24, fontWeight: "800", color: "#8E8E93" }}>
                      {(rank1.name || "?")[0].toUpperCase()}
                    </Text>
                  </View>
                  <View style={{
                    position: "absolute", bottom: -4, right: -4,
                    width: 22, height: 22, borderRadius: 11,
                    backgroundColor: "#2EC4B6", justifyContent: "center", alignItems: "center",
                    borderWidth: 2, borderColor: "#FFFFFF"
                  }}>
                    <Ionicons name="star" size={10} color="#FFFFFF" />
                  </View>
                </View>
                <View>
                  <Text style={{ fontSize: 18, fontWeight: "800", color: "#000000" }}>{rank1.name}</Text>
                  <Text style={{ fontSize: 11, fontWeight: "700", color: "#2EC4B6", marginTop: 4, letterSpacing: 0.5 }}>
                    ELITE TIER
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: "row", gap: 32, marginTop: 20 }}>
                <View>
                  <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", letterSpacing: 0.5, textTransform: "uppercase" }}>
                    Overall Spent
                  </Text>
                  <Text style={{ fontSize: 20, fontWeight: "800", color: "#000000", marginTop: 6 }}>
                    Rs.{formatCurrency(rank1.totalSpent)}
                  </Text>
                </View>
                <View>
                  <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", letterSpacing: 0.5, textTransform: "uppercase" }}>
                    Orders
                  </Text>
                  <Text style={{ fontSize: 16, fontWeight: "700", color: "#7B809A", marginTop: 8 }}>
                    {rank1.orderCount} orders
                  </Text>
                </View>
              </View>
            </View>
          )}

          {restCustomers.length > 0 && (
            <View style={{ marginTop: 12, gap: 12 }}>
              {restCustomers.map((cust) => (
                <View
                  key={cust.rank}
                  style={{
                    backgroundColor: "#FFFFFF", borderRadius: 16, borderWidth: 1, borderColor: "#EAEAEA",
                    padding: 16, flexDirection: "row", alignItems: "center",
                  }}
                >
                  <Text style={{ fontSize: 20, fontWeight: "800", color: "#D1D1D6", width: 24, marginRight: 8 }}>
                    {cust.rank}
                  </Text>
                  <View style={{
                    width: 44, height: 44, borderRadius: 22,
                    backgroundColor: "#F2F3F6", justifyContent: "center", alignItems: "center", marginRight: 16,
                  }}>
                    <Text style={{ fontSize: 16, fontWeight: "700", color: "#8E8E93" }}>
                      {(cust.name || "?")[0].toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: "700", color: "#000000" }}>{cust.name}</Text>
                    <Text style={{ fontSize: 12, color: "#8E8E93", marginTop: 4 }}>{cust.orderCount} orders</Text>
                  </View>
                  <Text style={{ fontSize: 15, fontWeight: "700", color: "#000000" }}>
                    Rs.{formatCurrency(cust.totalSpent)}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {topCustomers.length === 0 && (
            <View style={{ alignItems: "center", paddingVertical: 40 }}>
              <Ionicons name="people-outline" size={48} color="#C7C7CC" />
              <Text style={{ fontSize: 14, color: "#8E8E93", marginTop: 12 }}>No customer data yet</Text>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFC" }} edges={["top"]}>
      <View style={{
        height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
        paddingHorizontal: 16, backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#F0F0F0"
      }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <TouchableOpacity>
            <Ionicons name="menu-outline" size={24} color="#1A1A1A" />
          </TouchableOpacity>
          <TouchableOpacity>
            <Ionicons name="storefront-outline" size={20} color="#1A1A1A" />
          </TouchableOpacity>
        </View>
        <Text style={{ fontSize: 18, fontWeight: "700", color: "#000000" }}>Analytics</Text>
        <NotificationBell />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
          <View style={{ flexDirection: "row", backgroundColor: "#EEEEEE", borderRadius: 12, padding: 4 }}>
            {["Daily", "Weekly", "Monthly"].map((item) => {
              const isSelected = timeframe === item;
              return (
                <TouchableOpacity
                  key={item}
                  onPress={() => setTimeframe(item)}
                  style={{
                    flex: 1,
                    backgroundColor: isSelected ? "#FFFFFF" : "transparent",
                    borderRadius: 10,
                    paddingVertical: 8,
                    alignItems: "center",
                    shadowColor: isSelected ? "#000" : "transparent",
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 0.1,
                    shadowRadius: 2,
                    elevation: isSelected ? 2 : 0,
                  }}
                >
                  <Text style={{
                    fontSize: 13,
                    fontWeight: isSelected ? "700" : "500",
                    color: isSelected ? "#000000" : "#666666",
                  }}>
                    {item}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={{ paddingHorizontal: 16, marginTop: 16 }}>
          <View style={{
            backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "#EAEAEA",
          }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5 }}>
                Total Sales Revenue
              </Text>
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#1C1C1E" }}>
                Rs.{formatCurrency(analytics?.totalSales || 0)}
              </Text>
            </View>

            <View style={{ flexDirection: "row", marginTop: 8 }}>
              <View style={{
                flexDirection: "row", alignItems: "center",
                backgroundColor: (analytics?.growth || 0) >= 0 ? "#E8F8F5" : "#FFEBEE",
                paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8,
              }}>
                <Text style={{
                  fontSize: 11, fontWeight: "700",
                  color: (analytics?.growth || 0) >= 0 ? "#2EC4B6" : "#D32F2F",
                }}>
                  {(analytics?.growth || 0) >= 0 ? "\u2197" : "\u2198"}{Math.abs(analytics?.growth || 0)}%
                </Text>
              </View>
            </View>

            <View style={{
              flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end",
              height: maxBarHeight + 20, marginTop: 20, paddingHorizontal: 8,
            }}>
              {bars.map((bar, index) => (
                <View key={index} style={{ alignItems: "center", flex: 1 }}>
                  <View style={{
                    width: width > 400 ? 28 : 24,
                    height: (bar.height / 100) * maxBarHeight,
                    backgroundColor: bar.active ? "#1C1C1E" : "#E5E5EA",
                    borderRadius: 4,
                    minHeight: bar.height > 0 ? 4 : 0,
                  }} />
                  <Text style={{
                    fontSize: 9,
                    color: bar.active ? "#000000" : "#8E8E93",
                    fontWeight: bar.active ? "700" : "500",
                    marginTop: 8,
                  }}>
                    {bar.label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <View style={{ paddingHorizontal: 16, marginTop: 12, gap: 12 }}>
          <View style={{
            backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "#EAEAEA",
            flexDirection: "row", alignItems: "center",
          }}>
            <View style={{
              width: 36, height: 36, borderRadius: 18, backgroundColor: "#E8F8F5",
              justifyContent: "center", alignItems: "center", marginRight: 12,
            }}>
              <Ionicons name="wallet-outline" size={18} color="#2EC4B6" />
            </View>
            <View>
              <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase" }}>Received</Text>
              <Text style={{ fontSize: 13, color: "#1C1C1E", marginTop: 4, fontWeight: "500" }}>{analytics?.receivedPct || 0}% of total volume</Text>
            </View>
          </View>

          <View style={{
            backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16,
            borderWidth: 1, borderColor: (analytics?.pendingOrders || 0) > 0 ? "#FFEBEE" : "#EAEAEA",
            flexDirection: "row", alignItems: "center",
          }}>
            <View style={{
              width: 36, height: 36, borderRadius: 18,
              backgroundColor: (analytics?.pendingOrders || 0) > 0 ? "#FFEBEE" : "#F2F3F6",
              justifyContent: "center", alignItems: "center", marginRight: 12,
            }}>
              <Ionicons name="calendar-outline" size={18} color={(analytics?.pendingOrders || 0) > 0 ? "#D32F2F" : "#8E8E93"} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase" }}>Pending Orders</Text>
              <Text style={{
                fontSize: 13,
                color: (analytics?.pendingOrders || 0) > 0 ? "#D32F2F" : "#1C1C1E",
                fontWeight: (analytics?.pendingOrders || 0) > 0 ? "700" : "500",
                marginTop: 4,
              }}>
                {analytics?.pendingOrders || 0} pending{(analytics?.lowStockCount || 0) > 0 ? ` · ${analytics.lowStockCount} low stock` : ""}
              </Text>
            </View>
          </View>
        </View>

        {(analytics?.topProducts || []).length > 0 && (
          <View style={{ paddingHorizontal: 16, marginTop: 24 }}>
            <View style={{
              backgroundColor: "#FFFFFF", borderRadius: 16, borderWidth: 1, borderColor: "#EAEAEA", padding: 16,
            }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <Text style={{ fontSize: 16, fontWeight: "700", color: "#1C1C1E" }}>Top Products</Text>
              </View>

              {analytics.topProducts.map((p, index) => (
                <View key={p.id} style={{
                  flexDirection: "row", alignItems: "center", paddingVertical: 12,
                  borderBottomWidth: index === analytics.topProducts.length - 1 ? 0 : 1,
                  borderBottomColor: "#F5F5F5",
                }}>
                  <View style={{
                    width: 36, height: 36, borderRadius: 8, backgroundColor: "#F2F3F6",
                    justifyContent: "center", alignItems: "center", marginRight: 12,
                  }}>
                    <Ionicons name={CATEGORY_ICONS[p.category] || CATEGORY_ICONS.default} size={18} color="#8E8E93" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: "600", color: "#1C1C1E" }} numberOfLines={1}>
                      {p.name}
                    </Text>
                    <Text style={{ fontSize: 11, color: "#8E8E93", marginTop: 2 }}>
                      {p.category || "General"} · {p.unitsSold} units
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={{ fontSize: 12, fontWeight: "700", color: "#1C1C1E" }}>
                      Rs.{formatCurrency(p.revenue || 0)}
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: "600", color: "#2EC4B6", marginTop: 2 }}>
                      {p.share}% Share
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={{ paddingHorizontal: 16, marginTop: 24 }}>
          <View style={{
            backgroundColor: "#FFFFFF", borderRadius: 16, borderWidth: 1, borderColor: "#EAEAEA", padding: 16,
          }}>
            <Text style={{ fontSize: 16, fontWeight: "700", color: "#1C1C1E", marginBottom: 16 }}>Insights</Text>

            {(analytics?.growth || 0) > 0 ? (
              <View style={{
                backgroundColor: "#F8F9FB", borderRadius: 12, padding: 16, marginBottom: 12, flexDirection: "row",
              }}>
                <Ionicons name="trending-up-outline" size={20} color="#2EC4B6" style={{ marginRight: 12, marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: "#1C1C1E" }}>Growing Revenue</Text>
                  <Text style={{ fontSize: 12, color: "#48484A", marginTop: 4, lineHeight: 18 }}>
                    Your sales are up {Math.abs(analytics.growth)}% compared to the previous {timeframe.toLowerCase()} period.
                  </Text>
                </View>
              </View>
            ) : (
              <View style={{
                backgroundColor: "#F8F9FB", borderRadius: 12, padding: 16, marginBottom: 12, flexDirection: "row",
              }}>
                <Ionicons name="trending-down-outline" size={20} color="#D32F2F" style={{ marginRight: 12, marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: "#1C1C1E" }}>Revenue Decline</Text>
                  <Text style={{ fontSize: 12, color: "#48484A", marginTop: 4, lineHeight: 18 }}>
                    Your sales are down {Math.abs(analytics.growth)}% compared to the previous {timeframe.toLowerCase()} period.
                  </Text>
                </View>
              </View>
            )}

            {(analytics?.lowStockCount || 0) > 0 && (
              <View style={{
                backgroundColor: "#F8F9FB", borderRadius: 12, padding: 16, marginBottom: 20, flexDirection: "row",
              }}>
                <Ionicons name="archive-outline" size={20} color="#D32F2F" style={{ marginRight: 12, marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: "#1C1C1E" }}>Low Stock Alert</Text>
                  <Text style={{ fontSize: 12, color: "#48484A", marginTop: 4, lineHeight: 18 }}>
                    {analytics.lowStockCount} product{analytics.lowStockCount > 1 ? "s have" : " has"} less than 3 units remaining.
                  </Text>
                </View>
              </View>
            )}

            {(analytics?.lowStockCount || 0) === 0 && (analytics?.growth || 0) <= 0 && (
              <View style={{
                backgroundColor: "#F8F9FB", borderRadius: 12, padding: 16, marginBottom: 20, flexDirection: "row",
              }}>
                <Ionicons name="bulb" size={20} color="#2EC4B6" style={{ marginRight: 12, marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: "#1C1C1E" }}>Getting Started</Text>
                  <Text style={{ fontSize: 12, color: "#48484A", marginTop: 4, lineHeight: 18 }}>
                    Start fulfilling orders to see analytics insights here.
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {topCustomers.length > 0 && (
          <View style={{ paddingHorizontal: 16, marginTop: 16 }}>
            <TouchableOpacity
              onPress={() => setShowTopCustomers(true)}
              style={{
                backgroundColor: "#FFFFFF", borderRadius: 16, borderWidth: 1, borderColor: "#EAEAEA",
                padding: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={{
                  width: 36, height: 36, borderRadius: 18, backgroundColor: "#FFE2D1",
                  justifyContent: "center", alignItems: "center",
                }}>
                  <Ionicons name="people-outline" size={18} color="#FF7A00" />
                </View>
                <View>
                  <Text style={{ fontSize: 14, fontWeight: "700", color: "#1C1C1E" }}>Top Customers</Text>
                  <Text style={{ fontSize: 11, color: "#8E8E93", marginTop: 2 }}>View your valued patrons & loyalty tiers</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#8E8E93" />
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
