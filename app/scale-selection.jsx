import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useState } from "react";
import {
  Dimensions,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  useColorScheme,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import CustomAlert from "../components/CustomAlert";
import LoadingOverlay from "../components/LoadingOverlay";
import api from "../services/api";

const { width } = Dimensions.get("window");

const ScaleSelection = () => {
  const [selectedScale, setSelectedScale] = useState(null);
  const [loading, setLoading] = useState(false);
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({});
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  const colors = {
    background: isDark ? "#101014" : "#f8fafc",
    card: isDark ? "#1c1c1e" : "#fff",
    text: isDark ? "#f3f4f6" : "#1e293b",
    subtext: isDark ? "#a1a1aa" : "#64748b",
    border: isDark ? "#2c2c2e" : "#e2e8f0",
    primary: "#007AFF",
    primaryLight: isDark ? "#0a84ff" : "#007AFF",
  };

  const scales = [
    {
      id: "small",
      icon: "storefront-outline",
      title: "Small Scale",
      subtitle: "Neighborhood Store",
      description: "Perfect for local kirana shops",
      features: ["Essential products catalog", "Basic order tracking", "Simple inventory"],
    },
    {
      id: "medium",
      icon: "business-outline",
      title: "Medium Scale",
      subtitle: "Growing Business",
      description: "For expanding grocery stores",
      features: ["Extended product catalog", "Order analytics", "Stock management"],
    },
    {
      id: "large",
      icon: "globe-outline",
      title: "Large Scale",
      subtitle: "Supermarket",
      description: "Full-featured wholesale store",
      features: ["Complete product catalog", "Advanced analytics", "Bulk ordering"],
    },
  ];

  const showAlert = (title, message, type = "info", buttons = [{ text: "OK" }]) => {
    setAlertConfig({ title, message, type, buttons });
    setAlertVisible(true);
  };

  const handleScaleSelection = async () => {
    if (!selectedScale) {
      showAlert("Selection Required", "Please select your shop scale to continue.", "warning");
      return;
    }

    setLoading(true);
    try {
      const token = await SecureStore.getItemAsync("shopkeeperToken");
      const shopkeeperId = await AsyncStorage.getItem("shopkeeperId");

      if (!token || !shopkeeperId) {
        showAlert("Error", "Authentication error. Please login again.", "error");
        return;
      }

      const response = await api.updateShopScale(shopkeeperId, selectedScale);

      if (response.success) {
        await AsyncStorage.setItem("shopScale", selectedScale);
        router.replace("/(tabs)/dashboard");
      } else {
        throw new Error(response.message || "Failed to update shop scale");
      }
    } catch (error) {
      showAlert("Error", error.message || "Failed to set shop scale. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <LoadingOverlay visible={loading} message="Setting up your shop..." />

      <CustomAlert
        visible={alertVisible}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
        buttons={alertConfig.buttons}
        onClose={() => setAlertVisible(false)}
      />

      <ScrollView
        contentContainerStyle={{ flexGrow: 1, padding: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ alignItems: "center", marginBottom: 24, marginTop: 20 }}>
          <Text
            style={{
              fontSize: 28,
              fontWeight: "800",
              color: colors.text,
              marginBottom: 8,
            }}
          >
            Choose Your Scale
          </Text>
          <Text
            style={{
              fontSize: 15,
              color: colors.subtext,
              textAlign: "center",
              lineHeight: 22,
              paddingHorizontal: 10,
            }}
          >
            Select the scale that best fits your business
          </Text>
        </View>

        <View style={{ gap: 14, marginBottom: 24 }}>
          {scales.map((scale) => {
            const isSelected = selectedScale === scale.id;
            return (
              <TouchableOpacity
                key={scale.id}
                activeOpacity={0.7}
                onPress={() => setSelectedScale(scale.id)}
                style={{
                  backgroundColor: isSelected ? colors.primary : colors.card,
                  borderRadius: 16,
                  padding: 18,
                  borderWidth: 2,
                  borderColor: isSelected ? colors.primary : colors.border,
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                <View
                  style={{
                    width: 50,
                    height: 50,
                    borderRadius: 12,
                    backgroundColor: isSelected ? "rgba(255,255,255,0.2)" : colors.background,
                    justifyContent: "center",
                    alignItems: "center",
                    marginRight: 14,
                  }}
                >
                  <Ionicons
                    name={scale.icon}
                    size={26}
                    color={isSelected ? "#fff" : colors.primary}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 17,
                      fontWeight: "700",
                      color: isSelected ? "#fff" : colors.text,
                      marginBottom: 2,
                    }}
                  >
                    {scale.title}
                  </Text>
                  <Text
                    style={{
                      fontSize: 13,
                      color: isSelected ? "rgba(255,255,255,0.8)" : colors.subtext,
                    }}
                  >
                    {scale.description}
                  </Text>
                </View>

                {isSelected && (
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      backgroundColor: "#fff",
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                  >
                    <Ionicons name="checkmark" size={16} color={colors.primary} />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {selectedScale && (
          <View
            style={{
              backgroundColor: isDark ? "#1c1c1e" : "#f0f9ff",
              borderRadius: 12,
              padding: 16,
              marginBottom: 24,
              borderLeftWidth: 4,
              borderLeftColor: colors.primary,
            }}
          >
            <Text
              style={{
                fontSize: 15,
                fontWeight: "600",
                color: colors.text,
                marginBottom: 10,
              }}
            >
              {scales.find((s) => s.id === selectedScale)?.title} includes:
            </Text>
            {scales
              .find((s) => s.id === selectedScale)
              ?.features.map((feature, idx) => (
                <View
                  key={idx}
                  style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}
                >
                  <Ionicons
                    name="checkmark-circle"
                    size={18}
                    color={colors.primary}
                    style={{ marginRight: 8 }}
                  />
                  <Text style={{ fontSize: 14, color: colors.subtext }}>{feature}</Text>
                </View>
              ))}
          </View>
        )}

        <View style={{ flex: 1 }} />

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleScaleSelection}
          disabled={!selectedScale || loading}
          style={{
            backgroundColor: selectedScale ? colors.primary : colors.border,
            borderRadius: 14,
            paddingVertical: 16,
            alignItems: "center",
            marginBottom: 20,
          }}
        >
          <Text
            style={{
              color: selectedScale ? "#fff" : colors.subtext,
              fontSize: 17,
              fontWeight: "600",
            }}
          >
            {selectedScale ? "Continue" : "Select a scale to continue"}
          </Text>
        </TouchableOpacity>

        <Text
          style={{
            fontSize: 13,
            color: colors.subtext,
            textAlign: "center",
            marginBottom: 10,
          }}
        >
          You can change this later in settings
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

export default ScaleSelection;
