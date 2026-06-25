import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { useCallback, useEffect, useRef, useState } from "react";
import NotificationBell from "../components/NotificationBell";
import {
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  TextInput,
  useWindowDimensions,
  Alert,
  RefreshControl,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";

const BACKEND_URL = Constants.expoConfig?.extra?.BACKEND_URL;
const INR = "\u20B9";

export default function MyOrdersScreen() {
  const { width } = useWindowDimensions();
  const [selectedSegment, setSelectedSegment] = useState("Pending");
  const [selectedOrderForUpdate, setSelectedOrderForUpdate] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [orders, setOrders] = useState([]);

  const [verifyModalVisible, setVerifyModalVisible] = useState(false);
  const [verifyCode, setVerifyCode] = useState(["", "", "", "", "", ""]);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState("");

  const codeInputRefs = useRef([]);

  const loadOrders = async () => {
    try {
      const token = await SecureStore.getItemAsync("shopkeeperToken");
      const shopId = await AsyncStorage.getItem("userId");
      if (!token || !shopId) {
        console.log("loadOrders: missing token or shopId", { hasToken: !!token, hasShopId: !!shopId });
        return;
      }

      const res = await fetch(`${BACKEND_URL}/api/shopkeeper/orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        console.log("loadOrders: API error", { status: res.status, message: data.message, verificationStatus: data.verification_status });
        // Surface verification/auth errors to the user
        if (res.status === 403) {
          Alert.alert("Account Issue", data.message || "Unable to load orders. Please contact support.");
        }
        return;
      }

      if (Array.isArray(data.orders)) {
        const mapped = data.orders.map((o, idx) => {
          const parsedItems = o.items
            ? (typeof o.items === "string" ? JSON.parse(o.items) : o.items)
            : [];
          return {
            id: o.order_id || o.id || `ORD-${1042 - idx}`,
            customerName: o.customer_name || "Merchant Customer",
            phone: o.customer_phone || "+91 98765 43210",
            membership: "Active Member",
            itemsCount: parsedItems.reduce((sum, item) => sum + (item.quantity || 1), 0),
            distance: o.distance || `${(1.2 + idx * 0.7).toFixed(1)} mi away`,
            time: o.time || `${5 + idx * 8}m ago`,
            price: o.total_amount || o.total || 15.00,
            isNew: (o.status === "Pending") && idx < 2,
            hasUpdateBtn: o.status === "Pending",
            pickupCode: o.pickup_code || null,
            hasTimer: o.has_timer === 1 || o.has_timer === true,
            timerExpiresAt: o.timer_expires_at || null,
            items: parsedItems.map((item, i) => ({
              id: item.id || item._id || `item-${i}`,
              name: item.product_name || item.name || "Item",
              price: item.price || 0,
              unit: item.unit || "unit",
              quantity: item.quantity || 1,
              image: item.product_image || item.image || null,
            })),
            notes: o.cancellation_reason || "",
            status: o.status || "Pending",
          };
        });
        setOrders(mapped);
      }
    } catch (err) {
      console.log("Error fetching orders:", err);
    }
  };

  useEffect(() => { loadOrders(); }, []);
  useFocusEffect(useCallback(() => { loadOrders(); }, []));

  const socketRef = useRef(null);
  useEffect(() => {
    import("../../services/socket").then(({ default: socketService }) => {
      socketService.connect().then(() => {
        AsyncStorage.getItem("userId").then((id) => {
          if (id) socketService.emit("joinShop", Number(id));
        });
      });

      const reload = () => loadOrders();
      const handleNewOrderAlert = (order) => {
        loadOrders();
        Alert.alert("New Order!", `Order #${order.orderId || order.order_id || order.id} received`);
      };
      socketService.on("newOrderReceived", handleNewOrderAlert);
      socketService.on("newOrder", handleNewOrderAlert);
      socketService.on("orderCreated", handleNewOrderAlert);
      socketService.on("orderStatusUpdated", reload);
      socketService.on("orderStatusUpdate", reload);
      socketRef.current = socketService;

      return () => {
        socketService.off("newOrderReceived", handleNewOrderAlert);
        socketService.off("newOrder", handleNewOrderAlert);
        socketService.off("orderCreated", handleNewOrderAlert);
        socketService.off("orderStatusUpdated", reload);
        socketService.off("orderStatusUpdate", reload);
      };
    });
  }, []);

  // Polling fallback: refresh orders every 30s in case socket drops
  useEffect(() => {
    const interval = setInterval(() => {
      loadOrders();
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadOrders();
    setRefreshing(false);
  };

  const handleQuantityChange = (itemId, change) => {
    if (!selectedOrderForUpdate) return;
    const updatedItems = selectedOrderForUpdate.items.map(item => {
      if (item.id === itemId) {
        return { ...item, quantity: Math.max(0, item.quantity + change) };
      }
      return item;
    });
    const newPrice = updatedItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    setSelectedOrderForUpdate({
      ...selectedOrderForUpdate,
      items: updatedItems,
      price: newPrice,
      itemsCount: updatedItems.reduce((sum, item) => sum + item.quantity, 0),
    });
  };

  const openVerifyModal = () => {
    setVerifyCode(["", "", "", "", "", ""]);
    setVerifyError("");
    setVerifyModalVisible(true);
    setTimeout(() => codeInputRefs.current[0]?.focus(), 300);
  };

  const handleCodeChange = (text, index) => {
    if (text.length > 1) text = text.slice(-1);
    if (text && !/^\d$/.test(text)) return;

    const newCode = [...verifyCode];
    newCode[index] = text;
    setVerifyCode(newCode);
    setVerifyError("");

    if (text && index < 5) {
      codeInputRefs.current[index + 1]?.focus();
    }
  };

  const handleCodeKeyPress = (e, index) => {
    if (e.nativeEvent.key === "Backspace" && !verifyCode[index] && index > 0) {
      codeInputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyPickup = async () => {
    const code = verifyCode.join("");
    if (code.length !== 6) {
      setVerifyError("Please enter all 6 digits");
      return;
    }
    if (!selectedOrderForUpdate) return;

    setVerifying(true);
    setVerifyError("");
    try {
      const token = await SecureStore.getItemAsync("shopkeeperToken");
      const orderId = Number(selectedOrderForUpdate.id);
      const res = await fetch(`${BACKEND_URL}/api/shopkeeper/orders/${orderId}/verify-pickup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ pickup_code: code }),
      });
      const data = await res.json();
      if (data.success) {
        setVerifyModalVisible(false);
        const updatedOrders = orders.map(o =>
          o.id === selectedOrderForUpdate.id ? { ...o, status: "completed" } : o
        );
        setOrders(updatedOrders);
        setSelectedOrderForUpdate(null);
        setSelectedSegment("Delivered");
        Alert.alert("Order Completed", data.message || "Pickup verified successfully!");
      } else {
        setVerifyError(data.message || "Invalid pickup code");
      }
    } catch (err) {
      setVerifyError("Network error. Please try again.");
    } finally {
      setVerifying(false);
    }
  };

  const handleCancelOrder = () => {
    if (!selectedOrderForUpdate) return;
    Alert.alert("Cancel Order", `Are you sure you want to cancel order #${selectedOrderForUpdate.id}?`, [
      { text: "No", style: "cancel" },
      {
        text: "Yes, Cancel",
        style: "destructive",
        onPress: async () => {
          try {
            const token = await SecureStore.getItemAsync("shopkeeperToken");
            const numericId = Number(selectedOrderForUpdate.id);
            const res = await fetch(`${BACKEND_URL}/api/shopkeeper/orders/${numericId}/status`, {
              method: "PATCH",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({ status: "cancelled", cancellation_reason: "Cancelled by shopkeeper" }),
            });
            const data = await res.json();
            if (data.success) {
              const updatedOrders = orders.map(o =>
                o.id === selectedOrderForUpdate.id ? { ...o, status: "cancelled" } : o
              );
              setOrders(updatedOrders);
              setSelectedOrderForUpdate(null);
              setSelectedSegment("Pending");
            } else {
              Alert.alert("Error", data.message || "Failed to cancel order");
            }
          } catch (err) {
            Alert.alert("Error", "Network error. Please try again.");
          }
        },
      },
    ]);
  };

  const pendingOrders = orders.filter(o => o.status === "pending" || o.status === "Pending");
  const deliveredOrders = orders.filter(o => o.status === "completed" || o.status === "Completed" || o.status === "Delivered");

  if (selectedOrderForUpdate) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFC" }} edges={["top"]}>
        <View style={{
          height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
          paddingHorizontal: 16, backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#F0F0F0",
        }}>
          <TouchableOpacity onPress={() => setSelectedOrderForUpdate(null)}>
            <Ionicons name="arrow-back" size={24} color="#1A1A1A" />
          </TouchableOpacity>
          <Text style={{ fontSize: 18, fontWeight: "700", color: "#000000" }}>
            Order #{selectedOrderForUpdate.id}
          </Text>
          <TouchableOpacity onPress={handleCancelOrder}>
            <Ionicons name="ellipsis-vertical" size={20} color="#1A1A1A" />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          {/* Customer info card */}
          <View style={{
            backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "#EAEAEA",
            flexDirection: "row", alignItems: "center",
          }}>
            <View style={{
              width: 48, height: 48, borderRadius: 24, backgroundColor: "#D0E1FD",
              justifyContent: "center", alignItems: "center", marginRight: 16,
            }}>
              <Ionicons name="person-outline" size={24} color="#0052CC" />
            </View>
            <View>
              <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase" }}>Customer</Text>
              <Text style={{ fontSize: 16, fontWeight: "700", color: "#1C1C1E", marginTop: 4 }}>
                {selectedOrderForUpdate.customerName}
              </Text>
              <Text style={{ fontSize: 12, color: "#8E8E93", marginTop: 2 }}>
                {selectedOrderForUpdate.membership} {"\u2022"} {selectedOrderForUpdate.phone}
              </Text>
            </View>
          </View>
        </View>

          {/* Order Items Header */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 24, marginBottom: 12 }}>
            <Text style={{ fontSize: 11, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase" }}>
              Order Items ({selectedOrderForUpdate.items.length})
            </Text>
          </View>

          {/* Order Items list */}
          {selectedOrderForUpdate.items.map((item, idx) => (
            <View key={item.id || idx} style={{
              backgroundColor: "#FFFFFF", borderRadius: 16, padding: 14, borderWidth: 1, borderColor: "#EAEAEA",
              flexDirection: "row", alignItems: "center", marginBottom: 12,
            }}>
              {item.image ? (
                <View style={{ width: 48, height: 48, borderRadius: 8, overflow: "hidden", marginRight: 12, backgroundColor: "#F2F3F6" }}>
                  <Image source={{ uri: item.image }} contentFit="cover" style={{ width: "100%", height: "100%" }} />
                </View>
              ) : (
                <View style={{ width: 48, height: 48, borderRadius: 8, backgroundColor: "#F2F3F6", justifyContent: "center", alignItems: "center", marginRight: 12 }}>
                  <Ionicons name="cube-outline" size={24} color="#C7C7CC" />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: "#1C1C1E" }}>{item.name}</Text>
                <Text style={{ fontSize: 12, color: "#8E8E93", marginTop: 4 }}>
                  {INR}{item.price.toFixed(2)} / {item.unit || "unit"}
                </Text>
              </View>
              <View style={{
                flexDirection: "row", alignItems: "center", backgroundColor: "#F2F3F6", borderRadius: 10, padding: 4,
              }}>
                <TouchableOpacity onPress={() => handleQuantityChange(item.id, -1)} style={{ paddingHorizontal: 10, paddingVertical: 4 }}>
                  <Text style={{ fontSize: 16, fontWeight: "bold", color: "#8E8E93" }}>{"\u2212"}</Text>
                </TouchableOpacity>
                <Text style={{ fontSize: 14, fontWeight: "700", color: "#1C1C1E", paddingHorizontal: 6 }}>
                  {item.quantity}
                </Text>
                <TouchableOpacity onPress={() => handleQuantityChange(item.id, 1)} style={{ paddingHorizontal: 10, paddingVertical: 4 }}>
                  <Text style={{ fontSize: 16, fontWeight: "bold", color: "#8E8E93" }}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {/* Order Notes */}
          <Text style={{ fontSize: 11, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", marginTop: 24, marginBottom: 12 }}>
            Order Notes
          </Text>
          <View style={{
            backgroundColor: "#FFFFFF", borderRadius: 16, borderWidth: 1, borderColor: "#EAEAEA", padding: 16, height: 90,
          }}>
            <TextInput
              placeholder="Add comments or special instructions for this order..."
              placeholderTextColor="#C7C7CC"
              multiline
              style={{ fontSize: 14, color: "#1C1C1E", textAlignVertical: "top", height: "100%" }}
            />
          </View>

          {/* Price Breakdown Card */}
          <View style={{
            backgroundColor: "#FFFFFF", borderRadius: 16, borderWidth: 1, borderColor: "#EAEAEA",
            padding: 16, marginTop: 24, gap: 12,
          }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 14, color: "#8E8E93" }}>Subtotal</Text>
              <Text style={{ fontSize: 14, fontWeight: "600", color: "#1C1C1E" }}>
                {INR}{selectedOrderForUpdate.price.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </Text>
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 14, color: "#8E8E93" }}>Delivery Fee</Text>
              <Text style={{ fontSize: 14, fontWeight: "700", color: "#2EC4B6" }}>FREE</Text>
            </View>
            <View style={{ height: 1, backgroundColor: "#F2F3F6", marginVertical: 4 }} />
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ fontSize: 16, fontWeight: "700", color: "#1C1C1E" }}>Total</Text>
              <Text style={{ fontSize: 18, fontWeight: "800", color: "#000000" }}>
                {INR}{selectedOrderForUpdate.price.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </Text>
            </View>
          </View>

          {/* Complete with Code Button */}
          <TouchableOpacity
            onPress={openVerifyModal}
            style={{
              backgroundColor: "#000000", borderRadius: 14, height: 52,
              justifyContent: "center", alignItems: "center", marginTop: 24,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="qr-code-outline" size={18} color="#FFFFFF" />
              <Text style={{ fontSize: 15, fontWeight: "700", color: "#FFFFFF" }}>Verify Pickup & Complete</Text>
            </View>
          </TouchableOpacity>
        </ScrollView>

        {/* Pickup Code Verification Modal */}
        <Modal visible={verifyModalVisible} transparent animationType="fade" onRequestClose={() => setVerifyModalVisible(false)}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
            <TouchableOpacity activeOpacity={1} onPress={() => setVerifyModalVisible(false)}
              style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center" }}>
              <TouchableOpacity activeOpacity={1} onPress={() => {}} style={{
                backgroundColor: "#FFFFFF", borderRadius: 24, padding: 28, width: width - 48, alignItems: "center",
              }}>
                <View style={{
                  width: 56, height: 56, borderRadius: 28, backgroundColor: "#F0F9FF",
                  justifyContent: "center", alignItems: "center", marginBottom: 16,
                }}>
                  <Ionicons name="shield-checkmark-outline" size={28} color="#0052CC" />
                </View>

                <Text style={{ fontSize: 18, fontWeight: "700", color: "#1C1C1E" }}>Verify Pickup Code</Text>
                <Text style={{ fontSize: 13, color: "#8E8E93", marginTop: 6, textAlign: "center" }}>
                  Enter the 6-digit code shown to you by the customer
                </Text>

                {/* 6-digit input */}
                <View style={{ flexDirection: "row", gap: 8, marginTop: 20 }}>
                  {verifyCode.map((digit, index) => (
                    <View key={index} style={{
                      width: 44, height: 52, borderRadius: 12,
                      borderWidth: 2, borderColor: verifyError ? "#EF4444" : digit ? "#000000" : "#E5E7EB",
                      backgroundColor: digit ? "#F9FAFC" : "#FFFFFF",
                      justifyContent: "center", alignItems: "center",
                    }}>
                      <TextInput
                        ref={ref => codeInputRefs.current[index] = ref}
                        value={digit}
                        onChangeText={(text) => handleCodeChange(text, index)}
                        onKeyPress={(e) => handleCodeKeyPress(e, index)}
                        keyboardType="number-pad"
                        maxLength={1}
                        selectTextOnFocus
                        style={{
                          fontSize: 22, fontWeight: "700", color: "#1C1C1E",
                          textAlign: "center", width: "100%", height: "100%",
                        }}
                      />
                    </View>
                  ))}
                </View>

                {verifyError ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12 }}>
                    <Ionicons name="alert-circle" size={14} color="#EF4444" />
                    <Text style={{ fontSize: 12, color: "#EF4444" }}>{verifyError}</Text>
                  </View>
                ) : null}

                {/* Buttons */}
                <View style={{ flexDirection: "row", gap: 12, marginTop: 24, width: "100%" }}>
                  <TouchableOpacity
                    onPress={() => setVerifyModalVisible(false)}
                    style={{
                      flex: 1, backgroundColor: "#F2F3F6", borderRadius: 12, height: 48,
                      justifyContent: "center", alignItems: "center",
                    }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: "600", color: "#8E8E93" }}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleVerifyPickup}
                    disabled={verifying || verifyCode.join("").length !== 6}
                    style={{
                      flex: 1.5, backgroundColor: verifyCode.join("").length === 6 ? "#000000" : "#D1D5DB",
                      borderRadius: 12, height: 48, justifyContent: "center", alignItems: "center",
                    }}
                  >
                    {verifying ? (
                      <Text style={{ fontSize: 14, fontWeight: "600", color: "#FFFFFF" }}>Verifying...</Text>
                    ) : (
                      <Text style={{ fontSize: 14, fontWeight: "700", color: "#FFFFFF" }}>Verify & Complete</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            </TouchableOpacity>
          </KeyboardAvoidingView>
        </Modal>
      </SafeAreaView>
    );
  }

  // ORDER LIST VIEW
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFC" }} edges={["top"]}>
      <View style={{
        height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
        paddingHorizontal: 16, backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#F0F0F0",
      }}>
        <View style={{ width: 24 }} />
        <Text style={{ fontSize: 18, fontWeight: "700", color: "#000000" }}>Orders</Text>
        <NotificationBell />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Segmented Switcher */}
        <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
          <View style={{ flexDirection: "row", backgroundColor: "#EEEEEE", borderRadius: 14, padding: 4 }}>
            <TouchableOpacity
              onPress={() => setSelectedSegment("Pending")}
              style={{
                flex: 1, borderRadius: 12, paddingVertical: 10, alignItems: "center",
                backgroundColor: selectedSegment === "Pending" ? "#000000" : "transparent",
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: "700", color: selectedSegment === "Pending" ? "#FFFFFF" : "#666666" }}>
                Pending ({pendingOrders.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setSelectedSegment("Delivered")}
              style={{
                flex: 1, borderRadius: 12, paddingVertical: 10, alignItems: "center",
                backgroundColor: selectedSegment === "Delivered" ? "#000000" : "transparent",
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: "700", color: selectedSegment === "Delivered" ? "#FFFFFF" : "#666666" }}>
                Delivered ({deliveredOrders.length})
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Orders List */}
        <View style={{ paddingHorizontal: 16, marginTop: 20, gap: 16 }}>
          {selectedSegment === "Pending" ? (
            pendingOrders.length > 0 ? (
              pendingOrders.map((item) => (
                <View key={item.id} style={{
                  backgroundColor: "#FFFFFF", borderRadius: 16, borderWidth: 1, borderColor: "#EAEAEA",
                  flexDirection: "row", overflow: "hidden", shadowColor: "#000",
                  shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.03, shadowRadius: 3, elevation: 1,
                }}>
                  <View style={{ width: 5, backgroundColor: "#FFB020" }} />
                  <View style={{ flex: 1, padding: 16 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <Text style={{ fontSize: 13, fontWeight: "600", color: "#8E8E93" }}>#{item.id}</Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        {item.isNew && (
                          <View style={{ backgroundColor: "#E8F8F5", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 }}>
                            <Text style={{ fontSize: 10, fontWeight: "700", color: "#2EC4B6" }}>NEW</Text>
                          </View>
                        )}
                        <Text style={{ fontSize: 15, fontWeight: "700", color: "#1C1C1E" }}>
                          {INR}{item.price.toFixed(2)}
                        </Text>
                      </View>
                    </View>

                    <Text style={{ fontSize: 16, fontWeight: "700", color: "#1C1C1E", marginTop: 12 }}>
                      {item.customerName}
                    </Text>

                    <View style={{ marginTop: 12, gap: 8 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <Ionicons name="cube-outline" size={16} color="#8E8E93" />
                        <Text style={{ fontSize: 13, color: "#48484A" }}>
                          {item.itemsCount} {item.itemsCount === 1 ? "item" : "items"}
                        </Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <Ionicons name="location-outline" size={16} color="#8E8E93" />
                        <Text style={{ fontSize: 13, color: "#48484A" }}>{item.distance}</Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <Ionicons name="time-outline" size={16} color="#8E8E93" />
                        <Text style={{ fontSize: 13, color: "#48484A" }}>{item.time}</Text>
                      </View>
                    </View>

                    {item.hasUpdateBtn && (
                      <View style={{ flexDirection: "row", justifyContent: "flex-end", alignItems: "center", marginTop: 10 }}>
                        <TouchableOpacity
                          onPress={() => setSelectedOrderForUpdate(item)}
                          style={{ backgroundColor: "#2C2C2E", paddingHorizontal: 24, paddingVertical: 8, borderRadius: 10 }}
                        >
                          <Text style={{ fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>Update</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </View>
              ))
            ) : (
              <View style={{ alignItems: "center", paddingVertical: 40 }}>
                <Ionicons name="cube-outline" size={48} color="#CCC" />
                <Text style={{ fontSize: 14, color: "#999", marginTop: 12 }}>No pending orders</Text>
              </View>
            )
          ) : (
            deliveredOrders.length > 0 ? (
              deliveredOrders.map((item) => (
                <View key={item.id} style={{
                  backgroundColor: "#FFFFFF", borderRadius: 16, borderWidth: 1, borderColor: "#EAEAEA",
                  flexDirection: "row", overflow: "hidden", shadowColor: "#000",
                  shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.03, shadowRadius: 3, elevation: 1,
                }}>
                  <View style={{ width: 5, backgroundColor: "#2EC4B6" }} />
                  <View style={{ flex: 1, padding: 16 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <Text style={{ fontSize: 13, fontWeight: "600", color: "#8E8E93" }}>#{item.id}</Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <View style={{ backgroundColor: "#E8F8F5", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 }}>
                          <Text style={{ fontSize: 10, fontWeight: "700", color: "#2EC4B6" }}>DELIVERED</Text>
                        </View>
                        <Text style={{ fontSize: 15, fontWeight: "700", color: "#1C1C1E" }}>
                          {INR}{item.price.toFixed(2)}
                        </Text>
                      </View>
                    </View>
                    <Text style={{ fontSize: 16, fontWeight: "700", color: "#1C1C1E", marginTop: 12 }}>
                      {item.customerName}
                    </Text>
                    <View style={{ marginTop: 12, gap: 8 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <Ionicons name="cube-outline" size={16} color="#8E8E93" />
                        <Text style={{ fontSize: 13, color: "#48484A" }}>
                          {item.itemsCount} {item.itemsCount === 1 ? "item" : "items"}
                        </Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <Ionicons name="location-outline" size={16} color="#8E8E93" />
                        <Text style={{ fontSize: 13, color: "#48484A" }}>{item.distance}</Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <Ionicons name="time-outline" size={16} color="#8E8E93" />
                        <Text style={{ fontSize: 13, color: "#48484A" }}>{item.time}</Text>
                      </View>
                    </View>
                  </View>
                </View>
              ))
            ) : (
              <View style={{ alignItems: "center", paddingVertical: 40 }}>
                <Ionicons name="checkmark-circle-outline" size={48} color="#CCC" />
                <Text style={{ fontSize: 14, color: "#999", marginTop: 12 }}>No completed orders</Text>
              </View>
            )
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
