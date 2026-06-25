import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import NotificationBell from "../components/NotificationBell";
import React, { useCallback, useEffect, useState, useRef } from "react";
import {
  Alert,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Platform,
  Switch,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";
import { Image } from "expo-image";

const BACKEND_URL = Constants.expoConfig?.extra?.BACKEND_URL;
const INR = "\u20B9";

export default function ProfileScreen() {
  const router = useRouter();

  const [shopName, setShopName] = useState("");
  const [merchantName, setMerchantName] = useState("");
  const [avatarUri, setAvatarUri] = useState("");
  const [avgRating, setAvgRating] = useState(0);
  const [ratingCount, setRatingCount] = useState(0);
  const [totalOrders, setTotalOrders] = useState(0);
  const [memberSince, setMemberSince] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeSubScreen, setActiveSubScreen] = useState(null);

  const [showBusinessInfo, setShowBusinessInfo] = useState(false);
  const [showOperatingHours, setShowOperatingHours] = useState(false);
  const [showLocationDelivery, setShowLocationDelivery] = useState(false);
  const [showSettlementAccount, setShowSettlementAccount] = useState(false);
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState(false);
  const [showTermsOfService, setShowTermsOfService] = useState(false);
  const [showHelpCenter, setShowHelpCenter] = useState(false);
  const [faq1Expanded, setFaq1Expanded] = useState(false);
  const [faq2Expanded, setFaq2Expanded] = useState(false);
  const [deliveryRadius, setDeliveryRadius] = useState(12.5);
  const [storeAddress, setStoreAddress] = useState("");
  const [sliderWidth, setSliderWidth] = useState(0);
  const [formStoreName, setFormStoreName] = useState("");
  const [formCategory, setFormCategory] = useState("Grocery & Essentials");
  const [formAddress, setFormAddress] = useState("");
  const [isOpenNow, setIsOpenNow] = useState(true);
  const [operatingDays, setOperatingDays] = useState({
    Monday: { active: true, open: "09:00 AM", close: "06:00 PM" },
    Tuesday: { active: true, open: "09:00 AM", close: "06:00 PM" },
    Wednesday: { active: true, open: "09:00 AM", close: "06:00 PM" },
    Thursday: { active: true, open: "09:00 AM", close: "06:00 PM" },
    Friday: { active: true, open: "09:00 AM", close: "06:00 PM" },
    Saturday: { active: true, open: "09:00 AM", close: "06:00 PM" },
    Sunday: { active: false, open: "09:00 AM", close: "06:00 PM" },
  });

  const socketRef = useRef(null);

  useEffect(() => {
    import("../../services/socket").then(({ default: socketService }) => {
      socketService.connect().then(() => {
        AsyncStorage.getItem("userId").then((id) => {
          if (id) socketService.emit("joinShop", Number(id));
        });
      });
      socketRef.current = socketService;
    });
  }, []);

  const loadProfile = useCallback(async () => {
    try {
      const userId = await AsyncStorage.getItem("userId");
      const token = await SecureStore.getItemAsync("shopkeeperToken");
      if (!userId || !token) return;

      const [profileRes, statsRes] = await Promise.all([
        fetch(`${BACKEND_URL}/api/shopkeeper/profile/${userId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${BACKEND_URL}/api/shopkeeper/stats`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (profileRes.ok) {
        const data = await profileRes.json();
        const user = data.user || data;
        if (user.name) setMerchantName(user.name);
        if (user.shop_name) setShopName(user.shop_name);
        if (user.img || user.avatar) setAvatarUri(user.img || user.avatar);
        if (user.avg_rating) setAvgRating(Number(user.avg_rating));
        if (user.rating_count) setRatingCount(Number(user.rating_count));
        if (user.address) {
          setStoreAddress(user.address);
          setFormAddress(user.address);
        }
        if (user.shop_name) setFormStoreName(user.shop_name);
        if (user.created_at) {
          const year = new Date(user.created_at).getFullYear();
          setMemberSince(String(year));
        }
      }

      if (statsRes.ok) {
        const data = await statsRes.json();
        if (data.totalOrders) setTotalOrders(Number(data.totalOrders));
        if (data.totalDelivered) setTotalOrders(prev => prev || Number(data.totalDelivered));
      }
    } catch (err) {
      console.log("Error loading profile data:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadProfile(); }, [loadProfile]);

  useFocusEffect(useCallback(() => { loadProfile(); }, [loadProfile]));

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadProfile();
  }, [loadProfile]);

  const handleLogout = async () => {
    Alert.alert(
      "Confirm Logout",
      "Are you sure you want to logout?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Logout",
          style: "destructive",
          onPress: async () => {
            try {
              await AsyncStorage.removeItem("token");
              await AsyncStorage.removeItem("userId");
              await AsyncStorage.removeItem("shopId");
              await AsyncStorage.removeItem("shopkeeperToken");
              await SecureStore.deleteItemAsync("shopkeeperToken");
              router.replace("/signin");
            } catch (error) {
              router.replace("/signin");
            }
          }
        }
      ]
    );
  };

  const openSubScreen = (name) => {
    setActiveSubScreen(name);
  };

  const goBack = () => {
    setActiveSubScreen(null);
  };

  const formatOrderCount = (n) => {
    if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
    return String(n);
  };

  const toggleDay = (day) => {
    setOperatingDays((prev) => ({
      ...prev,
      [day]: { ...prev[day], active: !prev[day].active },
    }));
  };

  const sectionsData = [
    {
      title: "Store Settings",
      items: [
        { name: "Business Info", icon: "business-outline" },
        { name: "Operating Hours", icon: "time-outline" },
        { name: "Location & Delivery Radius", icon: "location-outline" },
      ]
    },
    {
      title: "Payments & Payouts",
      items: [
        { name: "Bank Account", icon: "card-outline" },
      ]
    },
    {
      title: "Support & Legal",
      items: [
        { name: "Help Center", icon: "help-circle-outline" },
        { name: "Privacy Policy", icon: "shield-checkmark-outline" },
        { name: "Terms of Service", icon: "document-outline" },
      ]
    }
  ];

  const SubScreenHeader = ({ title }) => (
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
      <TouchableOpacity onPress={goBack} style={{ padding: 4 }}>
        <Ionicons name="arrow-back" size={22} color="#1A1A1A" />
      </TouchableOpacity>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Ionicons name="storefront-outline" size={18} color="#1A1A1A" />
        <Text style={{ fontSize: 16, fontWeight: "700", color: "#000000" }}>{title}</Text>
      </View>
      <NotificationBell />
    </View>
  );

  const renderBusinessInfo = () => (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFC" }} edges={["top"]}>
      <SubScreenHeader title="ShopKeeper" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={{ padding: 16 }}>
          <View style={{
            width: "100%",
            height: 180,
            borderRadius: 16,
            backgroundColor: "#F2F3F6",
            overflow: "hidden",
            justifyContent: "center",
            alignItems: "center",
            borderWidth: 1,
            borderColor: "#EAEAEA",
          }}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
            ) : (
              <Ionicons name="image-outline" size={40} color="#C7C7CC" />
            )}
          </View>

          <View style={{ marginTop: 20 }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              Identity Details
            </Text>
            <View style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              borderWidth: 1,
              borderColor: "#EAEAEA",
              padding: 16,
            }}>
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 12, fontWeight: "600", color: "#8E8E93", marginBottom: 6 }}>Store Name</Text>
                <TextInput
                  value={formStoreName}
                  onChangeText={setFormStoreName}
                  placeholder="Enter store name"
                  placeholderTextColor="#C7C7CC"
                  style={{
                    backgroundColor: "#F9FAFC",
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: "#EAEAEA",
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    fontSize: 14,
                    color: "#1C1C1E",
                  }}
                />
              </View>

              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 12, fontWeight: "600", color: "#8E8E93", marginBottom: 6 }}>Business Category</Text>
                <TextInput
                  value={formCategory}
                  onChangeText={setFormCategory}
                  placeholder="Business category"
                  placeholderTextColor="#C7C7CC"
                  style={{
                    backgroundColor: "#F9FAFC",
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: "#EAEAEA",
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    fontSize: 14,
                    color: "#1C1C1E",
                  }}
                />
              </View>

              <View>
                <Text style={{ fontSize: 12, fontWeight: "600", color: "#8E8E93", marginBottom: 6 }}>Store Address</Text>
                <TextInput
                  value={formAddress}
                  onChangeText={setFormAddress}
                  placeholder="Enter full address"
                  placeholderTextColor="#C7C7CC"
                  multiline
                  numberOfLines={3}
                  style={{
                    backgroundColor: "#F9FAFC",
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: "#EAEAEA",
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    fontSize: 14,
                    color: "#1C1C1E",
                    textAlignVertical: "top",
                    minHeight: 72,
                  }}
                />
              </View>
            </View>
          </View>

          <View style={{ marginTop: 16 }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              Location on Map
            </Text>
            <View style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              borderWidth: 1,
              borderColor: "#EAEAEA",
              padding: 16,
              flexDirection: "row",
              alignItems: "center",
            }}>
              <View style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                backgroundColor: "#F0FDF9",
                justifyContent: "center",
                alignItems: "center",
                marginRight: 12,
              }}>
                <Ionicons name="map-outline" size={22} color="#2EC4B6" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: "600", color: "#1C1C1E" }}>View on Map</Text>
                <Text style={{ fontSize: 12, color: "#8E8E93", marginTop: 2 }} numberOfLines={1}>{storeAddress || "No address set"}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#8E8E93" />
            </View>
          </View>

          <View style={{ marginTop: 16 }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              Financial Compliance
            </Text>
            <View style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              borderWidth: 1,
              borderColor: "#EAEAEA",
              padding: 16,
            }}>
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
                <Ionicons name="checkmark-circle" size={20} color="#2EC4B6" />
                <Text style={{ fontSize: 13, fontWeight: "600", color: "#1C1C1E", marginLeft: 8 }}>GST Registered</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
                <Ionicons name="checkmark-circle" size={20} color="#2EC4B6" />
                <Text style={{ fontSize: 13, fontWeight: "600", color: "#1C1C1E", marginLeft: 8 }}>PAN Verified</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Ionicons name="checkmark-circle" size={20} color="#2EC4B6" />
                <Text style={{ fontSize: 13, fontWeight: "600", color: "#1C1C1E", marginLeft: 8 }}>Aadhaar Linked</Text>
              </View>
            </View>
          </View>

          <View style={{ flexDirection: "row", gap: 12, marginTop: 24 }}>
            <TouchableOpacity
              onPress={goBack}
              style={{
                flex: 1,
                height: 48,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: "#EAEAEA",
                justifyContent: "center",
                alignItems: "center",
                backgroundColor: "#FFFFFF",
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: "700", color: "#8E8E93" }}>Discard</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={goBack}
              style={{
                flex: 1,
                height: 48,
                borderRadius: 12,
                backgroundColor: "#000000",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: "700", color: "#FFFFFF" }}>Save Changes</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );

  const renderOperatingHours = () => (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFC" }} edges={["top"]}>
      <SubScreenHeader title="ShopKeeper" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={{ padding: 16 }}>
          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            padding: 16,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                backgroundColor: isOpenNow ? "#F0FDF9" : "#FEF2F2",
                justifyContent: "center",
                alignItems: "center",
                marginRight: 12,
              }}>
                <Ionicons name={isOpenNow ? "checkmark-circle-outline" : "close-circle-outline"} size={20} color={isOpenNow ? "#2EC4B6" : "#D32F2F"} />
              </View>
              <View>
                <Text style={{ fontSize: 14, fontWeight: "700", color: "#1C1C1E" }}>Current Status</Text>
                <Text style={{ fontSize: 12, color: isOpenNow ? "#2EC4B6" : "#D32F2F", marginTop: 2 }}>
                  {isOpenNow ? "Open Now" : "Closed"}
                </Text>
              </View>
            </View>
            <Switch
              value={isOpenNow}
              onValueChange={setIsOpenNow}
              trackColor={{ false: "#E5E7EB", true: "#A7F3D0" }}
              thumbColor={isOpenNow ? "#2EC4B6" : "#f4f3f4"}
            />
          </View>

          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            padding: 16,
            marginTop: 12,
            flexDirection: "row",
            alignItems: "center",
          }}>
            <View style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              backgroundColor: "#F2F3F6",
              justifyContent: "center",
              alignItems: "center",
              marginRight: 12,
            }}>
              <Ionicons name="globe-outline" size={20} color="#48484A" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: "600", color: "#1C1C1E" }}>Timezone</Text>
              <Text style={{ fontSize: 12, color: "#8E8E93", marginTop: 2 }}>Asia/Kolkata (IST)</Text>
            </View>
          </View>

          <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5, marginTop: 24, marginBottom: 8 }}>
            Weekly Schedule
          </Text>

          {Object.entries(operatingDays).map(([day, config]) => (
            <View key={day} style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 12,
              borderWidth: 1,
              borderColor: "#EAEAEA",
              padding: 14,
              marginBottom: 8,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              opacity: config.active ? 1 : 0.5,
            }}>
              <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: "600", color: "#1C1C1E", width: 90 }}>{day}</Text>
                <Text style={{ fontSize: 12, color: "#8E8E93" }}>
                  {config.active ? `${config.open} - ${config.close}` : "Closed"}
                </Text>
              </View>
              <Switch
                value={config.active}
                onValueChange={() => toggleDay(day)}
                trackColor={{ false: "#E5E7EB", true: "#A7F3D0" }}
                thumbColor={config.active ? "#2EC4B6" : "#f4f3f4"}
              />
            </View>
          ))}

          <View style={{
            backgroundColor: "#1C1C1E",
            borderRadius: 16,
            padding: 16,
            marginTop: 16,
            flexDirection: "row",
            alignItems: "center",
          }}>
            <Ionicons name="information-circle-outline" size={20} color="#FFFFFF" />
            <Text style={{ fontSize: 12, color: "#D1D5DB", marginLeft: 10, flex: 1, lineHeight: 18 }}>
              Holidays and special hours will override the regular schedule. Customers will be notified of changes.
            </Text>
          </View>

          <View style={{ flexDirection: "row", gap: 12, marginTop: 24 }}>
            <TouchableOpacity
              onPress={goBack}
              style={{
                flex: 1,
                height: 48,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: "#EAEAEA",
                justifyContent: "center",
                alignItems: "center",
                backgroundColor: "#FFFFFF",
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: "700", color: "#8E8E93" }}>Discard</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={goBack}
              style={{
                flex: 1,
                height: 48,
                borderRadius: 12,
                backgroundColor: "#000000",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: "700", color: "#FFFFFF" }}>Save Changes</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );

  const renderLocationDelivery = () => (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFC" }} edges={["top"]}>
      <SubScreenHeader title="ShopKeeper" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={{ padding: 16 }}>
          <View style={{
            width: "100%",
            height: 180,
            borderRadius: 16,
            backgroundColor: "#E8F5E9",
            overflow: "hidden",
            justifyContent: "center",
            alignItems: "center",
            borderWidth: 1,
            borderColor: "#EAEAEA",
          }}>
            <Ionicons name="location" size={40} color="#2EC4B6" />
            <Text style={{ fontSize: 12, color: "#8E8E93", marginTop: 8 }}>Map View</Text>
          </View>

          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            padding: 16,
            marginTop: 16,
          }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              Store Address
            </Text>
            <TextInput
              value={storeAddress}
              onChangeText={setStoreAddress}
              placeholder="Enter store address"
              placeholderTextColor="#C7C7CC"
              multiline
              style={{
                backgroundColor: "#F9FAFC",
                borderRadius: 10,
                borderWidth: 1,
                borderColor: "#EAEAEA",
                paddingHorizontal: 14,
                paddingVertical: 12,
                fontSize: 14,
                color: "#1C1C1E",
                textAlignVertical: "top",
                minHeight: 60,
              }}
            />
          </View>

          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            padding: 16,
            marginTop: 12,
          }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5 }}>
                Delivery Radius
              </Text>
              <Text style={{ fontSize: 16, fontWeight: "700", color: "#2EC4B6" }}>{deliveryRadius} km</Text>
            </View>
            <View
              style={{ height: 8, backgroundColor: "#E5E7EB", borderRadius: 4, overflow: "hidden" }}
              onLayout={(e) => setSliderWidth(e.nativeEvent.layout.width)}
            >
              <View style={{
                width: `${(deliveryRadius / 25) * 100}%`,
                height: "100%",
                backgroundColor: "#2EC4B6",
                borderRadius: 4,
              }} />
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8 }}>
              <TouchableOpacity onPress={() => setDeliveryRadius(Math.max(1, deliveryRadius - 0.5))}>
                <Ionicons name="remove-circle-outline" size={28} color="#2EC4B6" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setDeliveryRadius(Math.min(25, deliveryRadius + 0.5))}>
                <Ionicons name="add-circle-outline" size={28} color="#2EC4B6" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            padding: 16,
            marginTop: 12,
          }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              Estimated Delivery Time
            </Text>
            <Text style={{ fontSize: 14, fontWeight: "600", color: "#1C1C1E" }}>20 - 45 minutes</Text>
          </View>

          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            padding: 16,
            marginTop: 12,
          }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              Customer Reach
            </Text>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <View>
                <Text style={{ fontSize: 20, fontWeight: "700", color: "#1C1C1E" }}>~2,500</Text>
                <Text style={{ fontSize: 11, color: "#8E8E93", marginTop: 2 }}>Potential customers</Text>
              </View>
              <View>
                <Text style={{ fontSize: 20, fontWeight: "700", color: "#1C1C1E" }}>~850</Text>
                <Text style={{ fontSize: 11, color: "#8E8E93", marginTop: 2 }}>Households</Text>
              </View>
            </View>
          </View>

          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            padding: 16,
            marginTop: 12,
          }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              Fleet Setup
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
              <Ionicons name="bicycle-outline" size={20} color="#48484A" />
              <Text style={{ fontSize: 13, fontWeight: "600", color: "#1C1C1E", marginLeft: 10 }}>Self Delivery</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Ionicons name="car-outline" size={20} color="#48484A" />
              <Text style={{ fontSize: 13, fontWeight: "600", color: "#1C1C1E", marginLeft: 10 }}>Partner Fleet</Text>
            </View>
          </View>

          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            padding: 16,
            marginTop: 12,
          }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              Delivery Hours
            </Text>
            <Text style={{ fontSize: 13, color: "#1C1C1E" }}>09:00 AM - 06:00 PM (Mon - Sat)</Text>
            <Text style={{ fontSize: 12, color: "#8E8E93", marginTop: 4 }}>Sunday: Closed</Text>
          </View>

          <TouchableOpacity
            onPress={goBack}
            style={{
              height: 48,
              borderRadius: 12,
              backgroundColor: "#000000",
              justifyContent: "center",
              alignItems: "center",
              marginTop: 24,
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: "700", color: "#FFFFFF" }}>Update Coverage</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );

  const renderSettlementAccount = () => (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFC" }} edges={["top"]}>
      <SubScreenHeader title="ShopKeeper" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={{ padding: 16 }}>
          <View style={{
            backgroundColor: "#1C1C1E",
            borderRadius: 16,
            padding: 20,
          }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color: "#9CA3AF", textTransform: "uppercase", letterSpacing: 0.5 }}>
              Next Payout
            </Text>
            <Text style={{ fontSize: 28, fontWeight: "700", color: "#FFFFFF", marginTop: 8 }}>
              {INR}12,450.00
            </Text>
            <Text style={{ fontSize: 12, color: "#9CA3AF", marginTop: 4 }}>Expected by Jun 22, 2026</Text>
            <View style={{
              height: 1,
              backgroundColor: "#374151",
              marginVertical: 16,
            }} />
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <View>
                <Text style={{ fontSize: 11, color: "#9CA3AF" }}>This Week</Text>
                <Text style={{ fontSize: 16, fontWeight: "700", color: "#2EC4B6", marginTop: 2 }}>{INR}8,200.00</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ fontSize: 11, color: "#9CA3AF" }}>Pending Orders</Text>
                <Text style={{ fontSize: 16, fontWeight: "700", color: "#F59E0B", marginTop: 2 }}>{INR}4,250.00</Text>
              </View>
            </View>
          </View>

          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            padding: 16,
            marginTop: 16,
          }}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
              <View style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                backgroundColor: "#F0FDF9",
                justifyContent: "center",
                alignItems: "center",
                marginRight: 12,
              }}>
                <Ionicons name="card-outline" size={20} color="#2EC4B6" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: "#1C1C1E" }}>Bank Account</Text>
                <Text style={{ fontSize: 12, color: "#8E8E93", marginTop: 2 }}>Primary settlement account</Text>
              </View>
            </View>

            <View style={{ backgroundColor: "#F9FAFC", borderRadius: 10, padding: 14 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 10 }}>
                <Text style={{ fontSize: 12, color: "#8E8E93" }}>Bank</Text>
                <Text style={{ fontSize: 12, fontWeight: "600", color: "#1C1C1E" }}>HDFC Bank</Text>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 10 }}>
                <Text style={{ fontSize: 12, color: "#8E8E93" }}>Account No.</Text>
                <Text style={{ fontSize: 12, fontWeight: "600", color: "#1C1C1E" }}>****4521</Text>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 10 }}>
                <Text style={{ fontSize: 12, color: "#8E8E93" }}>IFSC</Text>
                <Text style={{ fontSize: 12, fontWeight: "600", color: "#1C1C1E" }}>HDFC0001234</Text>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 12, color: "#8E8E93" }}>Type</Text>
                <Text style={{ fontSize: 12, fontWeight: "600", color: "#1C1C1E" }}>Current Account</Text>
              </View>
            </View>
          </View>

          <View style={{
            backgroundColor: "#F9FAFC",
            borderRadius: 12,
            padding: 14,
            marginTop: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
          }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Ionicons name="shield-checkmark-outline" size={18} color="#8E8E93" />
              <Text style={{ fontSize: 11, color: "#8E8E93", marginLeft: 8, flex: 1, lineHeight: 16 }}>
                All transactions are encrypted and PCI DSS compliant. Settlements are processed automatically.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );

  const renderPrivacyPolicy = () => (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFC" }} edges={["top"]}>
      <SubScreenHeader title="ShopKeeper" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 80 }}>
        <View style={{ padding: 16 }}>
          <View style={{ flexDirection: "row", gap: 12, marginBottom: 20 }}>
            <View style={{
              flex: 1,
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              borderWidth: 1,
              borderColor: "#EAEAEA",
              padding: 16,
              alignItems: "center",
            }}>
              <Ionicons name="lock-closed-outline" size={24} color="#2EC4B6" />
              <Text style={{ fontSize: 12, fontWeight: "600", color: "#1C1C1E", marginTop: 8, textAlign: "center" }}>256-bit Encryption</Text>
            </View>
            <View style={{
              flex: 1,
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              borderWidth: 1,
              borderColor: "#EAEAEA",
              padding: 16,
              alignItems: "center",
            }}>
              <Ionicons name="eye-off-outline" size={24} color="#2EC4B6" />
              <Text style={{ fontSize: 12, fontWeight: "600", color: "#1C1C1E", marginTop: 8, textAlign: "center" }}>Zero Sales Data Shared</Text>
            </View>
          </View>

          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            padding: 16,
          }}>
            <Text style={{ fontSize: 16, fontWeight: "700", color: "#1C1C1E", marginBottom: 12 }}>Privacy Policy</Text>
            <Text style={{ fontSize: 13, color: "#48484A", lineHeight: 20, marginBottom: 12 }}>
              We collect personal information such as your name, contact details, and business information to provide and improve our services.
            </Text>
            <Text style={{ fontSize: 13, color: "#48484A", lineHeight: 20, marginBottom: 12 }}>
              Your data is stored securely using industry-standard encryption. We do not sell or share your personal information with third parties for marketing purposes.
            </Text>
            <Text style={{ fontSize: 13, color: "#48484A", lineHeight: 20, marginBottom: 12 }}>
              Transaction data is used solely for order processing, payment settlement, and analytics. You can request deletion of your data at any time.
            </Text>
            <Text style={{ fontSize: 13, color: "#48484A", lineHeight: 20 }}>
              We use cookies and similar technologies to enhance your experience and gather analytical data about service usage patterns.
            </Text>
          </View>

          <View style={{
            backgroundColor: "#1C1C1E",
            borderRadius: 16,
            padding: 16,
            marginTop: 12,
          }}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
              <Ionicons name="checkmark-circle-outline" size={18} color="#2EC4B6" />
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#FFFFFF", marginLeft: 8 }}>Your Rights</Text>
            </View>
            <Text style={{ fontSize: 12, color: "#D1D5DB", lineHeight: 18 }}>
              You have the right to access, correct, or delete your personal data. Contact our support team for any data-related requests.
            </Text>
          </View>

          <TouchableOpacity
            style={{
              height: 48,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: "#EAEAEA",
              backgroundColor: "#FFFFFF",
              justifyContent: "center",
              alignItems: "center",
              flexDirection: "row",
              gap: 8,
              marginTop: 16,
            }}
          >
            <Ionicons name="download-outline" size={18} color="#1C1C1E" />
            <Text style={{ fontSize: 14, fontWeight: "700", color: "#1C1C1E" }}>Download PDF</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={{
            position: "absolute",
            bottom: 24,
            right: 16,
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: "#2EC4B6",
            justifyContent: "center",
            alignItems: "center",
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.2,
            shadowRadius: 8,
            elevation: 8,
          }}
        >
          <Ionicons name="chatbubble-outline" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );

  const renderTermsOfService = () => (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFC" }} edges={["top"]}>
      <SubScreenHeader title="ShopKeeper" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={{ padding: 16 }}>
          <View style={{
            backgroundColor: "#F0FDF9",
            borderRadius: 20,
            paddingHorizontal: 14,
            paddingVertical: 8,
            alignSelf: "flex-start",
            marginBottom: 16,
          }}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#2EC4B6" }}>Legal Documentation</Text>
          </View>

          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            padding: 16,
          }}>
            {[
              { num: "1", title: "Service Agreement", text: "By using NexKirana ShopKeeper, you agree to provide accurate business information and maintain the security of your account credentials." },
              { num: "2", title: "Payment Terms", text: "All transactions are processed through our secure payment gateway. Settlements are made to the registered bank account within the specified timeline." },
              { num: "3", title: "Order Fulfillment", text: "Shopkeepers are responsible for accurate order preparation and timely dispatch. Cancellations after acceptance may affect your rating." },
              { num: "4", title: "Commission & Fees", text: "A platform commission is applied per transaction. Fee structure is transparent and displayed before each order acceptance." },
              { num: "5", title: "Account Termination", text: "Either party may terminate this agreement with 30 days notice. Violations of platform policies may result in immediate suspension." },
            ].map((section, idx) => (
              <View key={idx} style={{ marginBottom: idx < 4 ? 16 : 0 }}>
                <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
                  <View style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    backgroundColor: "#2EC4B6",
                    justifyContent: "center",
                    alignItems: "center",
                    marginRight: 10,
                  }}>
                    <Text style={{ fontSize: 11, fontWeight: "800", color: "#FFFFFF" }}>{section.num}</Text>
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: "700", color: "#1C1C1E" }}>{section.title}</Text>
                </View>
                <Text style={{ fontSize: 12, color: "#48484A", lineHeight: 18, marginLeft: 34 }}>{section.text}</Text>
                {idx < 4 && <View style={{ height: 1, backgroundColor: "#F5F5F5", marginTop: 16 }} />}
              </View>
            ))}
          </View>

          <View style={{
            backgroundColor: "#1C1C1E",
            borderRadius: 16,
            padding: 16,
            marginTop: 16,
          }}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
              <Ionicons name="help-circle-outline" size={18} color="#2EC4B6" />
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#FFFFFF", marginLeft: 8 }}>Questions?</Text>
            </View>
            <Text style={{ fontSize: 12, color: "#D1D5DB", lineHeight: 18 }}>
              Contact our legal team at legal@nexkirana.com for any questions about these terms.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );

  const renderHelpCenter = () => (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFC" }} edges={["top"]}>
      <SubScreenHeader title="ShopKeeper" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={{ padding: 16 }}>
          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 14,
            height: 48,
          }}>
            <Ionicons name="search-outline" size={18} color="#8E8E93" />
            <TextInput
              placeholder="Search help topics..."
              placeholderTextColor="#C7C7CC"
              style={{ flex: 1, marginLeft: 10, fontSize: 14, color: "#1C1C1E" }}
            />
          </View>

          <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5, marginTop: 24, marginBottom: 8 }}>
            Orders
          </Text>

          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            overflow: "hidden",
          }}>
            <TouchableOpacity
              onPress={() => setFaq1Expanded(!faq1Expanded)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                padding: 14,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: "600", color: "#1C1C1E", flex: 1 }}>How do I accept a new order?</Text>
              <Ionicons name={faq1Expanded ? "chevron-up" : "chevron-down"} size={18} color="#8E8E93" />
            </TouchableOpacity>
            {faq1Expanded && (
              <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
                <Text style={{ fontSize: 13, color: "#48484A", lineHeight: 20 }}>
                  When a new order arrives, you will receive a push notification and an in-app alert. Tap "Accept Order" within 2 minutes to confirm. After acceptance, you can view order details and begin preparation.
                </Text>
              </View>
            )}
            <View style={{ height: 1, backgroundColor: "#F5F5F5", marginHorizontal: 14 }} />
            <TouchableOpacity
              onPress={() => setFaq2Expanded(!faq2Expanded)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                padding: 14,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: "600", color: "#1C1C1E", flex: 1 }}>Can I cancel an accepted order?</Text>
              <Ionicons name={faq2Expanded ? "chevron-up" : "chevron-down"} size={18} color="#8E8E93" />
            </TouchableOpacity>
            {faq2Expanded && (
              <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
                <Text style={{ fontSize: 13, color: "#48484A", lineHeight: 20 }}>
                  Yes, but excessive cancellations may affect your shop rating. Go to the order details and tap "Cancel Order" with a reason. The customer will be notified and refunded automatically.
                </Text>
              </View>
            )}
          </View>

          <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5, marginTop: 24, marginBottom: 8 }}>
            Payments
          </Text>

          <View style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            padding: 16,
          }}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 14 }}>
              <View style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                backgroundColor: "#F0FDF9",
                justifyContent: "center",
                alignItems: "center",
                marginRight: 10,
              }}>
                <Ionicons name="wallet-outline" size={18} color="#2EC4B6" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: "700", color: "#1C1C1E" }}>When do I get paid?</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#8E8E93" />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 14 }}>
              <View style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                backgroundColor: "#FEF3C7",
                justifyContent: "center",
                alignItems: "center",
                marginRight: 10,
              }}>
                <Ionicons name="receipt-outline" size={18} color="#F59E0B" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: "700", color: "#1C1C1E" }}>Commission breakdown</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#8E8E93" />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                backgroundColor: "#FEF2F2",
                justifyContent: "center",
                alignItems: "center",
                marginRight: 10,
              }}>
                <Ionicons name="alert-circle-outline" size={18} color="#D32F2F" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: "700", color: "#1C1C1E" }}>Refund process</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#8E8E93" />
            </View>
          </View>

          <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5, marginTop: 24, marginBottom: 8 }}>
            Technical Support
          </Text>

          <View style={{
            backgroundColor: "#1C1C1E",
            borderRadius: 16,
            padding: 16,
          }}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
              <Ionicons name="headset-outline" size={20} color="#2EC4B6" />
              <Text style={{ fontSize: 14, fontWeight: "700", color: "#FFFFFF", marginLeft: 8 }}>Need More Help?</Text>
            </View>
            <Text style={{ fontSize: 12, color: "#9CA3AF", lineHeight: 18, marginBottom: 12 }}>
              Our support team is available 24/7 to assist you with any issues.
            </Text>
            <TouchableOpacity
              style={{
                backgroundColor: "#2EC4B6",
                borderRadius: 10,
                height: 40,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>Contact Support</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFC", justifyContent: "center", alignItems: "center" }} edges={["top"]}>
        <Text style={{ color: "#8E8E93", fontSize: 16 }}>Loading profile...</Text>
      </SafeAreaView>
    );
  }

  if (activeSubScreen === "Business Info") return renderBusinessInfo();
  if (activeSubScreen === "Operating Hours") return renderOperatingHours();
  if (activeSubScreen === "Location & Delivery Radius") return renderLocationDelivery();
  if (activeSubScreen === "Bank Account") return renderSettlementAccount();
  if (activeSubScreen === "Privacy Policy") return renderPrivacyPolicy();
  if (activeSubScreen === "Terms of Service") return renderTermsOfService();
  if (activeSubScreen === "Help Center") return renderHelpCenter();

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
        <Text style={{ fontSize: 18, fontWeight: "700", color: "#000000" }}>Profile</Text>
        <NotificationBell />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={{ alignItems: "center", marginTop: 24 }}>
          <View style={{ position: "relative" }}>
            <View style={{
              width: 100,
              height: 100,
              borderRadius: 50,
              borderWidth: 2,
              borderColor: "#FFE2D1",
              padding: 2,
              backgroundColor: "#FFFFFF",
              overflow: "hidden",
            }}>
              {avatarUri ? (
                <Image
                  source={{ uri: avatarUri }}
                  style={{ width: "100%", height: "100%", borderRadius: 48 }}
                  contentFit="cover"
                />
              ) : (
                <View style={{ width: "100%", height: "100%", borderRadius: 48, backgroundColor: "#F2F3F6", justifyContent: "center", alignItems: "center" }}>
                  <Ionicons name="person-outline" size={40} color="#C7C7CC" />
                </View>
              )}
            </View>
            <View style={{
              position: "absolute",
              bottom: 2,
              right: 2,
              width: 20,
              height: 20,
              borderRadius: 10,
              backgroundColor: "#2EC4B6",
              borderWidth: 3,
              borderColor: "#FFFFFF",
            }} />
          </View>

          <Text style={{ fontSize: 20, fontWeight: "700", color: "#1C1C1E", marginTop: 16 }}>
            {shopName || "Your Shop"}
          </Text>
          <Text style={{ fontSize: 13, color: "#8E8E93", marginTop: 4 }}>
            {merchantName || "Merchant"}
          </Text>
        </View>

        <View style={{
          flexDirection: "row",
          paddingHorizontal: 16,
          marginTop: 24,
          gap: 12,
        }}>
          <View style={{
            flex: 1,
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            paddingVertical: 14,
            alignItems: "center",
          }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5 }}>Rating</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 8 }}>
              <Ionicons name="star" size={16} color="#2EC4B6" />
              <Text style={{ fontSize: 16, fontWeight: "700", color: "#1C1C1E" }}>
                {avgRating > 0 ? avgRating.toFixed(1) : "-"}
              </Text>
            </View>
            {ratingCount > 0 && (
              <Text style={{ fontSize: 10, color: "#8E8E93", marginTop: 2 }}>
                {ratingCount} {ratingCount === 1 ? "review" : "reviews"}
              </Text>
            )}
          </View>

          <View style={{
            flex: 1,
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            paddingVertical: 14,
            alignItems: "center",
          }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5 }}>Orders</Text>
            <Text style={{ fontSize: 16, fontWeight: "700", color: "#1C1C1E", marginTop: 8 }}>
              {totalOrders > 0 ? formatOrderCount(totalOrders) : "0"}
            </Text>
          </View>

          <View style={{
            flex: 1,
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EAEAEA",
            paddingVertical: 14,
            alignItems: "center",
          }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color: "#8E8E93", textTransform: "uppercase", letterSpacing: 0.5 }}>Since</Text>
            <Text style={{ fontSize: 16, fontWeight: "700", color: "#1C1C1E", marginTop: 8 }}>
              {memberSince || "-"}
            </Text>
          </View>
        </View>

        {sectionsData.map((sec, secIdx) => (
          <View key={secIdx} style={{ paddingHorizontal: 16, marginTop: 24 }}>
            <Text style={{
              fontSize: 10,
              fontWeight: "700",
              color: "#8E8E93",
              textTransform: "uppercase",
              letterSpacing: 0.5,
              marginBottom: 8,
            }}>
              {sec.title}
            </Text>

            <View style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              borderWidth: 1,
              borderColor: "#EAEAEA",
              overflow: "hidden",
            }}>
              {sec.items.map((item, itemIdx) => (
                <TouchableOpacity
                  key={itemIdx}
                  onPress={() => openSubScreen(item.name)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingVertical: 14,
                    paddingHorizontal: 16,
                    borderBottomWidth: itemIdx === sec.items.length - 1 ? 0 : 1,
                    borderBottomColor: "#F5F5F5",
                  }}
                >
                  <Ionicons name={item.icon} size={20} color="#48484A" style={{ marginRight: 12 }} />
                  <Text style={{ fontSize: 15, fontWeight: "600", color: "#1C1C1E", flex: 1 }}>
                    {item.name}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color="#8E8E93" />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}

        <View style={{ paddingHorizontal: 16, marginTop: 32 }}>
          <TouchableOpacity
            onPress={handleLogout}
            style={{
              flexDirection: "row",
              height: 48,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: "#D32F2F",
              justifyContent: "center",
              alignItems: "center",
              gap: 8,
              backgroundColor: "#FFFFFF",
            }}
          >
            <Ionicons name="log-out-outline" size={20} color="#D32F2F" />
            <Text style={{ fontSize: 15, fontWeight: "700", color: "#D32F2F" }}>Log Out</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
