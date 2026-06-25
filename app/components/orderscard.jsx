import { BarCodeScanner } from "expo-barcode-scanner";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useColorScheme,
} from "react-native";

const statusColors = {
  Pending: "#fbbf24",
  Completed: "#22c55e",
  Cancelled: "#ef4444",
};

const OrderCard = ({ order, onStatusChange, onDeliverWithCode }) => {
  const [status, setStatus] = useState(order.status);
  const [loading, setLoading] = useState(false);
  const [stopCode, setStopCode] = useState("");
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [selectedReason, setSelectedReason] = useState("");
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [hasPermission, setHasPermission] = useState(null);
  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  const styles = getStyles(isDark);

  // Sync local status with prop changes (important for parent updates)
  useEffect(() => {
    setStatus(order.status);
  }, [order.status]);

  // Request camera permission for QR scanner
  useEffect(() => {
    (async () => {
      const { status } = await BarCodeScanner.requestPermissionsAsync();
      setHasPermission(status === "granted");
    })();
  }, []);

  const handleChange = async (newStatus, cancellationReason = null) => {
    if (!order.id) {
      return;
    }

    setStatus(newStatus);
    setLoading(true);

    try {
      await onStatusChange(order.id, newStatus, cancellationReason);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelOrder = () => {
    setShowCancelModal(true);
  };

  const handleConfirmCancel = async () => {
    const reason = selectedReason || cancelReason.trim();

    if (!reason) {
      Alert.alert(
        "Error",
        "Please select a reason or enter a custom message for cancellation.",
      );
      return;
    }

    setShowCancelModal(false);

    // Show confirmation with reason
    Alert.alert(
      "Confirm Cancellation",
      `Cancel order ${order.order_code || order.id}?\n\nReason: ${reason}\n\nThis message will be sent to the customer via NexKirana app.`,
      [
        {
          text: "No, Go Back",
          style: "cancel",
          onPress: () => setShowCancelModal(true),
        },
        {
          text: "Yes, Cancel Order",
          style: "destructive",
          onPress: () => {
            handleChange("Cancelled", reason);
            // Reset form
            setSelectedReason("");
            setCancelReason("");
            // Simulate sending message to customer app
            setTimeout(() => {
              Alert.alert(
                "Order Cancelled",
                `Order ${order.order_code || order.id} has been cancelled.\n\nCancellation message sent to customer via NexKirana app:\n"${reason}"`,
              );
            }, 500);
          },
        },
      ],
    );
  };

  const predefinedReasons = [
    "Product out of stock",
    "Unable to deliver to location",
    "Customer requested cancellation",
    "Payment issue",
    "Store temporarily closed",
    "Weather conditions",
  ];

  const handleDeliverWithCode = async () => {
    const code = stopCode.trim();

    if (!code) {
      alert("Please enter the pickup code");
      return;
    }

    if (!order.id) {
      return;
    }

    console.log(
      "📤 Submitting order completion - Order ID:",
      order.id,
      "Code:",
      code,
    );

    setLoading(true);
    try {
      if (onDeliverWithCode) {
        // Call the parent handler - it will update status only if successful
        await onDeliverWithCode(order.id, code);
        // Don't update status here - let parent component handle it based on API response
        // Only clear the input field
        setStopCode("");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleQRScan = ({ type, data }) => {
    // Close scanner immediately
    setShowQRScanner(false);

    let pickupCode = data;
    let scannedOrderId = null;

    console.log("🔍 QR Scan - Raw data:", data);
    console.log(
      "🔍 QR Scan - Current order ID:",
      order.id,
      "Type:",
      typeof order.id,
    );

    // Try to parse JSON if the scanned data looks like JSON
    if (data && data.trim().startsWith("{")) {
      try {
        const parsed = JSON.parse(data);
        console.log("🔍 QR Scan - Parsed JSON:", parsed);

        // Handle both field name variations for backward compatibility
        pickupCode = parsed.pickup_code || parsed.code || data;
        scannedOrderId = parsed.order_id || parsed.orderId;

        console.log("🔍 QR Scan - Extracted pickup_code:", pickupCode);
        console.log(
          "🔍 QR Scan - Extracted order_id:",
          scannedOrderId,
          "Type:",
          typeof scannedOrderId,
        );

        // Validate that the scanned order matches the current order
        // Convert both to numbers for comparison
        const currentOrderNum = Number(order.id);
        const scannedOrderNum = Number(scannedOrderId);

        console.log(
          "🔍 QR Scan - Numeric comparison: scanned=",
          scannedOrderNum,
          "current=",
          currentOrderNum,
        );

        if (scannedOrderId && order.id && scannedOrderNum !== currentOrderNum) {
          Alert.alert(
            "Wrong Order QR Code",
            `This QR code is for order #${scannedOrderId}, but you're viewing order #${order.id}.\n\nPlease scan the correct customer's QR code.`,
            [{ text: "OK" }],
          );
          return;
        }
      } catch (e) {
        // If parsing fails, treat the whole data as pickup code
        console.log(
          "🔍 QR Scan - JSON parse failed, using raw data as pickup code:",
          data,
        );
        console.log("🔍 QR Scan - Parse error:", e.message);
      }
    }

    // Trim and clean the pickup code
    pickupCode = pickupCode.trim();

    console.log("🔍 QR Scan - Final pickup code to submit:", pickupCode);

    // Set the extracted pickup code
    setStopCode(pickupCode);

    // Auto-submit if we have a valid code
    if (pickupCode && pickupCode.length > 0) {
      Alert.alert(
        "QR Code Scanned",
        `Pickup code: ${pickupCode}\n\nComplete this order?`,
        [
          {
            text: "Cancel",
            style: "cancel",
            onPress: () => setStopCode(""),
          },
          {
            text: "Complete Order",
            onPress: async () => {
              setLoading(true);
              try {
                if (onDeliverWithCode) {
                  console.log(
                    "🔍 QR Scan - Submitting order completion with code:",
                    pickupCode,
                  );
                  await onDeliverWithCode(order.id, pickupCode);
                  setStopCode("");
                }
              } finally {
                setLoading(false);
              }
            },
          },
        ],
      );
    }
  };

  const openQRScanner = () => {
    if (hasPermission === null) {
      Alert.alert("Permission Required", "Requesting camera permission...");
      return;
    }
    if (hasPermission === false) {
      Alert.alert(
        "No Camera Access",
        "Please enable camera permission in your device settings to scan QR codes.",
      );
      return;
    }
    setShowQRScanner(true);
  };

  // Formatter: parse numeric value and format to 1 decimal (matches screenshots)
  const formatAmount = (val) => {
    const num = Number(val);
    if (isNaN(num)) return "0.0";
    // Round to nearest 0.1 to avoid floating-point artifacts (e.g. 299.7999999)
    return (Math.round(num * 10) / 10).toFixed(1);
  };

  const displayTotal = formatAmount(order.total_amount ?? order.total ?? 0);

  return (
    <View style={styles.card}>
      <View style={{ flex: 1 }}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.customer}>
              {order.customer?.name ||
                order.customer_name ||
                (typeof order.customer === "object"
                  ? order.customer?.name
                  : order.customer)}
            </Text>
            {(order.customer?.phone || order.customer_phone || order.phone) && (
              <Text style={styles.phone}>
                +91
                {order.customer?.phone || order.customer_phone || order.phone}
              </Text>
            )}
          </View>
          <Text style={styles.date}>
            {order.created_at
              ? new Date(order.created_at).toLocaleString()
              : order.date}
          </Text>
        </View>

        {/* DELIVERY ADDRESS - PROMINENT DISPLAY */}
        <View
          style={{
            backgroundColor: isDark ? "#1e293b" : "#f1f5f9",
            borderLeftWidth: 3,
            borderLeftColor:
              order.delivery_mode === "delivery" ? "#ef4444" : "#3b82f6",
            padding: 10,
            borderRadius: 6,
            marginTop: 8,
            marginBottom: 8,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
            <Text style={{ fontSize: 16, marginRight: 6 }}>📍</Text>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 11,
                  color: isDark ? "#94a3b8" : "#64748b",
                  fontWeight: "600",
                  marginBottom: 2,
                }}
              >
                {order.delivery_mode === "delivery"
                  ? "HOME DELIVERY ADDRESS"
                  : "CUSTOMER ADDRESS"}
              </Text>
              <Text
                style={{
                  fontSize: 14,
                  color: isDark ? "#fff" : "#1e293b",
                  fontWeight: "500",
                  lineHeight: 20,
                }}
              >
                {order.customer?.address ||
                  order.delivery_address ||
                  "Address not provided"}
              </Text>
            </View>
          </View>
        </View>

        {/* Show scheduled delivery time */}
        {order.scheduled_time && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginTop: 8,
              marginBottom: 8,
              backgroundColor: isDark ? "#1e3a8a" : "#dbeafe",
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 8,
              alignSelf: "flex-start",
              borderWidth: 1,
              borderColor: isDark ? "#3b82f6" : "#93c5fd",
            }}
          >
            <Text style={{ fontSize: 20, marginRight: 8 }}>🕒</Text>
            <View>
              <Text
                style={{
                  fontSize: 10,
                  color: isDark ? "#93c5fd" : "#1e40af",
                  fontWeight: "600",
                  textTransform: "uppercase",
                }}
              >
                {order.order_type === "delivery"
                  ? "Delivery Time"
                  : "Pickup Time"}
              </Text>
              <Text
                style={{
                  fontSize: 14,
                  color: isDark ? "#dbeafe" : "#1e3a8a",
                  fontWeight: "700",
                  marginTop: 2,
                }}
              >
                {new Date(order.scheduled_time).toLocaleString("en-IN", {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                })}
              </Text>
            </View>
          </View>
        )}

        {/* Show delivery time slot for home delivery orders (legacy) */}
        {order.time_slot && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginTop: 4,
              marginBottom: 4,
              backgroundColor: isDark ? "#1e3a8a" : "#dbeafe",
              paddingHorizontal: 8,
              paddingVertical: 4,
              borderRadius: 6,
              alignSelf: "flex-start",
            }}
          >
            <Text
              style={{
                fontSize: 12,
                color: isDark ? "#93c5fd" : "#1e40af",
                fontWeight: "600",
              }}
            >
              🕒 Delivery: {order.time_slot}
            </Text>
          </View>
        )}

        {/* Show customer location if available */}
        {order.latitude && order.longitude && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginTop: 4,
              marginBottom: 4,
              backgroundColor: isDark ? "#065f46" : "#d1fae5",
              paddingHorizontal: 8,
              paddingVertical: 4,
              borderRadius: 6,
              alignSelf: "flex-start",
            }}
          >
            <Text
              style={{
                fontSize: 12,
                color: isDark ? "#6ee7b7" : "#047857",
                fontWeight: "600",
              }}
            >
              📍 Location: {parseFloat(order.latitude).toFixed(4)},{" "}
              {parseFloat(order.longitude).toFixed(4)}
            </Text>
          </View>
        )}

        <View style={{ marginBottom: 8 }}>
          <Text style={styles.total}>
            Total: <Text style={styles.totalAmount}>{"\u20B9"}{displayTotal}</Text>
          </Text>
          {order.credits_used > 0 && (
            <Text
              style={{
                fontSize: 12,
                color: isDark ? "#10b981" : "#059669",
                fontWeight: "600",
                marginTop: 2,
              }}
            >
              💰 Customer used {order.credits_used} credits ({"\u20B9"}
              {(order.credits_used * 0.05).toFixed(2)} discount)
            </Text>
          )}
        </View>

        <View style={styles.productsContainer}>
          {Array.isArray(order.items) &&
            order.items.map((item, idx) => (
              <React.Fragment key={idx}>
                <View style={styles.productRow}>
                  <Image
                    source={{
                      uri:
                        item.product_image ||
                        item.image ||
                        order.productPhoto ||
                        order.product_photo_url,
                    }}
                    style={styles.image}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.productName}>
                      {item.product_name || item.name}
                    </Text>
                    <Text style={styles.quantity}>
                      Qty: {item.quantity || ""}
                    </Text>
                    <Text style={styles.price}>{"\u20B9"}{item.price}</Text>
                  </View>
                </View>
                {idx < order.items.length - 1 && (
                  <View style={styles.divider} />
                )}
              </React.Fragment>
            ))}
        </View>

        {/* Status Display and Toggle Buttons */}
        <View style={styles.statusSection}>
          <Text
            style={[
              styles.status,
              {
                backgroundColor:
                  statusColors[status] || (isDark ? "#334155" : "#9ca3af"),
                color: isDark ? "#fff" : "#1e293b",
                borderColor: isDark
                  ? "#fbbf24"
                  : statusColors[status] || "#9ca3af",
              },
            ]}
          >
            {status}
          </Text>

          {/* Code Input and Buttons for Pending Orders */}
          {status === "Pending" && (
            <View style={styles.pendingActionsContainer}>
              <View style={styles.codeInputSection}>
                <Text
                  style={[
                    styles.codeLabel,
                    { color: isDark ? "#e5e7eb" : "#374151" },
                  ]}
                >
                  Enter Pickup Code to Complete:
                </Text>
                <View style={styles.codeInputRow}>
                  <TextInput
                    style={[
                      styles.codeInput,
                      {
                        backgroundColor: isDark ? "#374151" : "#f9fafb",
                        borderColor: isDark ? "#4b5563" : "#d1d5db",
                        color: isDark ? "#f9fafb" : "#111827",
                      },
                    ]}
                    value={stopCode}
                    onChangeText={setStopCode}
                    placeholder="Enter pickup code"
                    placeholderTextColor={isDark ? "#9ca3af" : "#6b7280"}
                    maxLength={6}
                    keyboardType="numeric"
                  />
                  <TouchableOpacity
                    style={[
                      styles.deliverButton,
                      {
                        backgroundColor: stopCode.trim()
                          ? "#22c55e"
                          : "#9ca3af",
                        opacity: stopCode.trim() ? 1 : 0.6,
                      },
                    ]}
                    onPress={handleDeliverWithCode}
                    disabled={!stopCode.trim() || loading}
                  >
                    <Text style={styles.deliverButtonText}>Complete</Text>
                  </TouchableOpacity>
                </View>

                {/* QR Scanner Button */}
                <TouchableOpacity
                  style={[
                    styles.qrScanButton,
                    {
                      backgroundColor: isDark ? "#3b82f6" : "#2563eb",
                    },
                  ]}
                  onPress={openQRScanner}
                  disabled={loading}
                >
                  <Text style={styles.qrScanButtonText}>📷 Scan QR Code</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.cancelButtonContainer}>
                {loading ? (
                  <ActivityIndicator
                    size="small"
                    color={isDark ? "#38bdf8" : "#2563eb"}
                  />
                ) : (
                  <TouchableOpacity
                    style={[
                      styles.toggleButton,
                      { backgroundColor: "#ef4444" },
                    ]}
                    onPress={handleCancelOrder}
                    disabled={!order.id}
                  >
                    <Text style={styles.toggleButtonText}>Cancel Order</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}

          {!order.id && (
            <Text style={{ color: "red", marginTop: 8 }}>Order missing ID</Text>
          )}
        </View>
      </View>

      {/* QR Scanner Modal */}
      <Modal
        visible={showQRScanner}
        transparent={false}
        animationType="slide"
        onRequestClose={() => setShowQRScanner(false)}
      >
        <View style={styles.qrScannerContainer}>
          <View style={styles.qrScannerHeader}>
            <Text style={styles.qrScannerTitle}>Scan Customer's QR Code</Text>
            <TouchableOpacity
              style={styles.qrCloseButton}
              onPress={() => setShowQRScanner(false)}
            >
              <Text style={styles.qrCloseButtonText}>✕ Close</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.qrScannerWrapper}>
            <BarCodeScanner
              onBarCodeScanned={handleQRScan}
              style={StyleSheet.absoluteFillObject}
            />
            <View style={styles.qrOverlay}>
              <View style={styles.qrFrame} />
            </View>
          </View>

          <View style={styles.qrInstructions}>
            <Text style={styles.qrInstructionText}>
              📱 Ask customer to show their pickup QR code
            </Text>
            <Text style={styles.qrInstructionSubtext}>
              Position the QR code within the frame
            </Text>
          </View>
        </View>
      </Modal>

      {/* Cancellation Reason Modal */}
      <Modal
        visible={showCancelModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowCancelModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              { backgroundColor: isDark ? "#1f2937" : "#fff" },
            ]}
          >
            <Text
              style={[
                styles.modalTitle,
                { color: isDark ? "#f9fafb" : "#111827" },
              ]}
            >
              Cancel Order {order.order_code || order.id}
            </Text>

            <Text
              style={[
                styles.modalSubtitle,
                { color: isDark ? "#d1d5db" : "#6b7280" },
              ]}
            >
              Select a reason or enter a custom message. This will be sent to
              the customer via NexKirana app.
            </Text>

            <ScrollView
              style={styles.reasonsContainer}
              showsVerticalScrollIndicator={false}
            >
              <Text
                style={[
                  styles.sectionLabel,
                  { color: isDark ? "#e5e7eb" : "#374151" },
                ]}
              >
                Quick Reasons:
              </Text>

              {predefinedReasons.map((reason, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.reasonOption,
                    {
                      backgroundColor:
                        selectedReason === reason
                          ? isDark
                            ? "#3b82f6"
                            : "#dbeafe"
                          : isDark
                            ? "#374151"
                            : "#f9fafb",
                      borderColor:
                        selectedReason === reason
                          ? "#3b82f6"
                          : isDark
                            ? "#4b5563"
                            : "#e5e7eb",
                    },
                  ]}
                  onPress={() => {
                    setSelectedReason(selectedReason === reason ? "" : reason);
                    setCancelReason("");
                  }}
                >
                  <Text
                    style={[
                      styles.reasonText,
                      {
                        color:
                          selectedReason === reason
                            ? isDark
                              ? "#fff"
                              : "#1e40af"
                            : isDark
                              ? "#d1d5db"
                              : "#374151",
                      },
                    ]}
                  >
                    {reason}
                  </Text>
                </TouchableOpacity>
              ))}

              <Text
                style={[
                  styles.sectionLabel,
                  { color: isDark ? "#e5e7eb" : "#374151", marginTop: 16 },
                ]}
              >
                Custom Message:
              </Text>

              <TextInput
                style={[
                  styles.customReasonInput,
                  {
                    backgroundColor: isDark ? "#374151" : "#f9fafb",
                    borderColor: isDark ? "#4b5563" : "#d1d5db",
                    color: isDark ? "#f9fafb" : "#111827",
                  },
                ]}
                value={cancelReason}
                onChangeText={(text) => {
                  setCancelReason(text);
                  setSelectedReason("");
                }}
                placeholder="Enter custom cancellation reason..."
                placeholderTextColor={isDark ? "#9ca3af" : "#6b7280"}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
            </ScrollView>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowCancelModal(false)}
              >
                <Text style={styles.cancelButtonText}>Close</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.confirmButton]}
                onPress={handleConfirmCancel}
              >
                <Text style={styles.confirmButtonText}>Cancel Order</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const getStyles = (isDark) =>
  StyleSheet.create({
    card: {
      flexDirection: "column",
      backgroundColor: isDark ? "#000" : "#fff",
      borderRadius: 18,
      padding: 16,
      marginBottom: 18,
      shadowColor: isDark ? "#000" : "#aaa",
      shadowOpacity: 0.1,
      shadowRadius: 8,
      elevation: 4,
      borderWidth: 1,
      borderColor: isDark ? "#222" : "#eee",
    },
    headerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 2,
    },
    productsContainer: { marginVertical: 8 },
    divider: {
      height: 1,
      backgroundColor: isDark ? "#334155" : "#e5e7eb",
      marginVertical: 4,
      borderRadius: 1,
    },
    statusSection: { marginBottom: 10 },
    pendingActionsContainer: {
      marginTop: 12,
      padding: 12,
      backgroundColor: isDark ? "#1f2937" : "#f8fafc",
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? "#374151" : "#e2e8f0",
    },
    codeInputSection: {
      marginBottom: 12,
    },
    codeLabel: {
      fontSize: 13,
      fontWeight: "600",
      marginBottom: 8,
    },
    codeInputRow: {
      flexDirection: "row",
      gap: 8,
      alignItems: "center",
      marginBottom: 8,
    },
    codeInput: {
      flex: 1,
      height: 40,
      borderWidth: 1,
      borderRadius: 6,
      paddingHorizontal: 12,
      fontSize: 16,
      fontWeight: "600",
      textAlign: "center",
    },
    deliverButton: {
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
    },
    deliverButtonText: {
      color: "#fff",
      fontSize: 14,
      fontWeight: "600",
    },
    qrScanButton: {
      paddingVertical: 12,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 8,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    qrScanButtonText: {
      color: "#fff",
      fontSize: 15,
      fontWeight: "600",
    },
    qrScannerContainer: {
      flex: 1,
      backgroundColor: "#000",
    },
    qrScannerHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 20,
      paddingTop: 50,
      backgroundColor: "rgba(0, 0, 0, 0.9)",
    },
    qrScannerTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: "#fff",
    },
    qrCloseButton: {
      backgroundColor: "#ef4444",
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 8,
    },
    qrCloseButtonText: {
      color: "#fff",
      fontSize: 14,
      fontWeight: "600",
    },
    qrScannerWrapper: {
      flex: 1,
      position: "relative",
    },
    qrOverlay: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "rgba(0, 0, 0, 0.5)",
    },
    qrFrame: {
      width: 250,
      height: 250,
      borderWidth: 3,
      borderColor: "#22c55e",
      borderRadius: 12,
      backgroundColor: "transparent",
    },
    qrInstructions: {
      padding: 24,
      backgroundColor: "rgba(0, 0, 0, 0.9)",
      alignItems: "center",
    },
    qrInstructionText: {
      fontSize: 16,
      fontWeight: "600",
      color: "#fff",
      textAlign: "center",
      marginBottom: 8,
    },
    qrInstructionSubtext: {
      fontSize: 14,
      color: "#9ca3af",
      textAlign: "center",
    },

    cancelButtonContainer: {
      alignItems: "center",
    },
    toggleButton: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      minWidth: 120,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    toggleButtonText: {
      color: "#fff",
      fontSize: 14,
      fontWeight: "600",
    },
    // Modal styles
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.5)",
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
    },
    modalContent: {
      width: "100%",
      maxWidth: 400,
      borderRadius: 16,
      padding: 24,
      maxHeight: "80%",
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: "700",
      marginBottom: 8,
      textAlign: "center",
    },
    modalSubtitle: {
      fontSize: 14,
      marginBottom: 20,
      textAlign: "center",
      lineHeight: 20,
    },
    reasonsContainer: {
      maxHeight: 300,
      marginBottom: 20,
    },
    sectionLabel: {
      fontSize: 16,
      fontWeight: "600",
      marginBottom: 12,
    },
    reasonOption: {
      padding: 12,
      borderRadius: 8,
      marginBottom: 8,
      borderWidth: 1,
    },
    reasonText: {
      fontSize: 14,
      fontWeight: "500",
    },
    customReasonInput: {
      borderWidth: 1,
      borderRadius: 8,
      padding: 12,
      fontSize: 14,
      minHeight: 80,
    },
    modalButtons: {
      flexDirection: "row",
      gap: 12,
    },
    modalButton: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 8,
      alignItems: "center",
    },
    cancelButton: {
      backgroundColor: "#6b7280",
    },
    confirmButton: {
      backgroundColor: "#dc2626",
    },
    cancelButtonText: {
      color: "#fff",
      fontSize: 16,
      fontWeight: "600",
    },
    confirmButtonText: {
      color: "#fff",
      fontSize: 16,
      fontWeight: "600",
    },
    productRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
    image: {
      width: 54,
      height: 54,
      borderRadius: 12,
      marginRight: 14,
      backgroundColor: isDark ? "#1e293b" : "#e0e7ef",
    },
    productName: {
      fontSize: 16,
      fontWeight: "600",
      color: isDark ? "#f9fafb" : "#0f172a",
      marginBottom: 2,
    },
    price: {
      fontSize: 14,
      color: isDark ? "#38bdf8" : "#ed7709",
      fontWeight: "500",
    },
    customer: {
      fontSize: 17,
      fontWeight: "bold",
      color: isDark ? "#fff" : "#000",
      marginBottom: 2,
    },
    phone: { fontSize: 13, color: isDark ? "#fff" : "#000", marginBottom: 2 },
    address: { fontSize: 14, color: isDark ? "#fff" : "#222", marginBottom: 6 },
    date: { fontSize: 12, color: isDark ? "#bbb" : "#444", fontWeight: "500" },
    total: {
      fontSize: 15,
      fontWeight: "500",
      color: isDark ? "#fff" : "#000",
      marginBottom: 2,
    },
    totalAmount: { fontWeight: "bold", color: isDark ? "#fff" : "#000" },
    quantity: {
      fontSize: 13,
      color: isDark ? "#fff" : "#000",
      marginBottom: 2,
    },
    status: {
      fontSize: 13,
      fontWeight: "bold",
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 4,
      alignSelf: "flex-start",
      marginBottom: 2,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      color: isDark ? "#fff" : "#000",
    },
  });

export default OrderCard;
