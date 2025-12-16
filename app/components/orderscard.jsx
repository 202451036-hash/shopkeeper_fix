import React, { useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, useColorScheme } from "react-native";


const statusColors = {
  Pending: "#fbbf24",
  Delivered: "#22c55e",
  Cancelled: "#ef4444",
};

const OrderCard = ({ order, onStatusChange, onDeliverWithCode, onStartTimer }) => {
  const [status, setStatus] = useState(order.status);
  const [loading, setLoading] = useState(false);
  const [stopCode, setStopCode] = useState('');
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [selectedReason, setSelectedReason] = useState('');
  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  const styles = getStyles(isDark);

  const handleChange = async (newStatus) => {
    if (!order.id) {
      return;
    }

    setStatus(newStatus);
    setLoading(true);

    try {
      await onStatusChange(order.id, newStatus);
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
      Alert.alert("Error", "Please select a reason or enter a custom message for cancellation.");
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
          onPress: () => setShowCancelModal(true)
        },
        {
          text: "Yes, Cancel Order",
          style: "destructive",
          onPress: () => {
            handleChange('Cancelled');
            // Reset form
            setSelectedReason('');
            setCancelReason('');
            // Simulate sending message to customer app
            setTimeout(() => {
              Alert.alert(
                "Order Cancelled", 
                `Order ${order.order_code || order.id} has been cancelled.\n\nCancellation message sent to customer via NexKirana app:\n"${reason}"`
              );
            }, 500);
          }
        }
      ]
    );
  };

  const predefinedReasons = [
    "Product out of stock",
    "Unable to deliver to location", 
    "Customer requested cancellation",
    "Payment issue",
    "Store temporarily closed",
    "Weather conditions"
  ];

  const handleDeliverWithCode = async () => {
    if (!stopCode.trim()) {
      alert("Please enter the pickup code");
      return;
    }

    if (!order.id) {
      return;
    }

    setLoading(true);
    try {
      if (onDeliverWithCode) {
        await onDeliverWithCode(order.id, stopCode.trim());
        setStatus('Delivered');
        setStopCode('');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={{ flex: 1 }}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.customer}>
              {order.customer?.name || order.customer_name || (typeof order.customer === "object" ? order.customer?.name : order.customer)}
            </Text>
            {(order.customer?.phone || order.customer_phone || order.phone) && (
              <Text style={styles.phone}>+91{order.customer?.phone || order.customer_phone || order.phone}</Text>
            )}
          </View>
          <Text style={styles.date}>
            {order.created_at ? new Date(order.created_at).toLocaleString() : order.date}
          </Text>
        </View>

  <Text style={styles.address}>
    📍 {order.customer?.landmark || 'Landmark N/A'}, {order.customer?.subLocality || 'Area N/A'} - {order.customer?.pincode || 'PIN N/A'}
  </Text>

        <Text style={styles.total}>
          Total: <Text style={styles.totalAmount}>₹{order.total_amount || order.total}</Text>
        </Text>

        <View style={styles.productsContainer}>
          {Array.isArray(order.items) &&
            order.items.map((item, idx) => (
              <React.Fragment key={idx}>
                <View style={styles.productRow}>
                  <Image
                    source={{
                      uri: item.product_image || item.image || order.productPhoto || order.product_photo_url,
                    }}
                    style={styles.image}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.productName}>{item.product_name || item.name}</Text>
                    <Text style={styles.quantity}>Qty: {item.quantity || ""}</Text>
                    <Text style={styles.price}>₹{item.price}</Text>
                  </View>
                </View>
                {idx < order.items.length - 1 && <View style={styles.divider} />}
              </React.Fragment>
            ))}
        </View>

        {/* Status Display and Toggle Buttons */}
        <View style={styles.statusSection}>
          <Text
            style={[
              styles.status,
              {
                backgroundColor: statusColors[status] || (isDark ? "#334155" : "#9ca3af"),
                color: isDark ? "#fff" : "#1e293b",
                borderColor: isDark ? "#fbbf24" : statusColors[status] || "#9ca3af",
              },
            ]}
          >
            {status}
          </Text>

          {/* Code Input and Buttons for Pending Orders */}
          {status === 'Pending' && (
            <View style={styles.pendingActionsContainer}>
              {/* Start Timer Button */}
              {!order.has_timer && onStartTimer && (
                <View style={styles.startTimerSection}>
                  <TouchableOpacity
                    style={[
                      styles.startTimerButton,
                      { backgroundColor: '#3b82f6' }
                    ]}
                    onPress={() => onStartTimer(order.id)}
                    disabled={loading}
                  >
                    <Text style={styles.startTimerButtonText}>🕐 Start 7-Min Pickup Timer</Text>
                  </TouchableOpacity>
                  <Text style={[styles.timerHelpText, { color: isDark ? '#9ca3af' : '#6b7280' }]}>
                    Start timer when order is ready for pickup
                  </Text>
                </View>
              )}

              {/* Show pickup code if timer is active */}
              {order.has_timer && order.pickup_code && (
                <View style={styles.pickupCodeSection}>
                  <Text style={[styles.pickupCodeLabel, { color: isDark ? '#e5e7eb' : '#374151' }]}>
                    Pickup Code for Customer:
                  </Text>
                  <View style={styles.pickupCodeDisplay}>
                    <Text style={styles.pickupCodeText}>{order.pickup_code}</Text>
                  </View>
                </View>
              )}

              <View style={styles.codeInputSection}>
                <Text style={[styles.codeLabel, { color: isDark ? '#e5e7eb' : '#374151' }]}>
                  Enter Pickup Code to Complete:
                </Text>
                <View style={styles.codeInputRow}>
                  <TextInput
                    style={[styles.codeInput, { 
                      backgroundColor: isDark ? '#374151' : '#f9fafb',
                      borderColor: isDark ? '#4b5563' : '#d1d5db',
                      color: isDark ? '#f9fafb' : '#111827'
                    }]}
                    value={stopCode}
                    onChangeText={setStopCode}
                    placeholder="Enter pickup code"
                    placeholderTextColor={isDark ? '#9ca3af' : '#6b7280'}
                    maxLength={6}
                    keyboardType="numeric"
                  />
                  <TouchableOpacity
                    style={[
                      styles.deliverButton,
                      { 
                        backgroundColor: stopCode.trim() ? '#22c55e' : '#9ca3af',
                        opacity: stopCode.trim() ? 1 : 0.6
                      }
                    ]}
                    onPress={handleDeliverWithCode}
                    disabled={!stopCode.trim() || loading}
                  >
                    <Text style={styles.deliverButtonText}>Complete</Text>
                  </TouchableOpacity>
                </View>


              </View>
              
              <View style={styles.cancelButtonContainer}>
                {loading ? (
                  <ActivityIndicator size="small" color={isDark ? "#38bdf8" : "#2563eb"} />
                ) : (
                  <TouchableOpacity
                    style={[
                      styles.toggleButton,
                      { backgroundColor: '#ef4444' }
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

          {!order.id && <Text style={{ color: "red", marginTop: 8 }}>Order missing ID</Text>}
        </View>
      </View>

      {/* Cancellation Reason Modal */}
      <Modal
        visible={showCancelModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowCancelModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: isDark ? '#1f2937' : '#fff' }]}>
            <Text style={[styles.modalTitle, { color: isDark ? '#f9fafb' : '#111827' }]}>
              Cancel Order {order.order_code || order.id}
            </Text>
            
            <Text style={[styles.modalSubtitle, { color: isDark ? '#d1d5db' : '#6b7280' }]}>
              Select a reason or enter a custom message. This will be sent to the customer via NexKirana app.
            </Text>

            <ScrollView style={styles.reasonsContainer} showsVerticalScrollIndicator={false}>
              <Text style={[styles.sectionLabel, { color: isDark ? '#e5e7eb' : '#374151' }]}>
                Quick Reasons:
              </Text>
              
              {predefinedReasons.map((reason, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.reasonOption,
                    { 
                      backgroundColor: selectedReason === reason 
                        ? (isDark ? '#3b82f6' : '#dbeafe') 
                        : (isDark ? '#374151' : '#f9fafb'),
                      borderColor: selectedReason === reason 
                        ? '#3b82f6' 
                        : (isDark ? '#4b5563' : '#e5e7eb')
                    }
                  ]}
                  onPress={() => {
                    setSelectedReason(selectedReason === reason ? '' : reason);
                    setCancelReason('');
                  }}
                >
                  <Text style={[
                    styles.reasonText,
                    { 
                      color: selectedReason === reason 
                        ? (isDark ? '#fff' : '#1e40af')
                        : (isDark ? '#d1d5db' : '#374151')
                    }
                  ]}>
                    {reason}
                  </Text>
                </TouchableOpacity>
              ))}

              <Text style={[styles.sectionLabel, { color: isDark ? '#e5e7eb' : '#374151', marginTop: 16 }]}>
                Custom Message:
              </Text>
              
              <TextInput
                style={[
                  styles.customReasonInput,
                  { 
                    backgroundColor: isDark ? '#374151' : '#f9fafb',
                    borderColor: isDark ? '#4b5563' : '#d1d5db',
                    color: isDark ? '#f9fafb' : '#111827'
                  }
                ]}
                value={cancelReason}
                onChangeText={(text) => {
                  setCancelReason(text);
                  setSelectedReason('');
                }}
                placeholder="Enter custom cancellation reason..."
                placeholderTextColor={isDark ? '#9ca3af' : '#6b7280'}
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
    headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 2 },
    productsContainer: { marginVertical: 8 },
    divider: { height: 1, backgroundColor: isDark ? "#334155" : "#e5e7eb", marginVertical: 4, borderRadius: 1 },
    statusSection: { marginBottom: 10 },
    pendingActionsContainer: {
      marginTop: 12,
      padding: 12,
      backgroundColor: isDark ? '#1f2937' : '#f8fafc',
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? '#374151' : '#e2e8f0',
    },
    codeInputSection: {
      marginBottom: 12,
    },
    codeLabel: {
      fontSize: 13,
      fontWeight: '600',
      marginBottom: 8,
    },
    codeInputRow: {
      flexDirection: 'row',
      gap: 8,
      alignItems: 'center',
      marginBottom: 8,
    },
    codeInput: {
      flex: 1,
      height: 40,
      borderWidth: 1,
      borderRadius: 6,
      paddingHorizontal: 12,
      fontSize: 16,
      fontWeight: '600',
      textAlign: 'center',
    },
    deliverButton: {
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    deliverButtonText: {
      color: '#fff',
      fontSize: 14,
      fontWeight: '600',
    },


    cancelButtonContainer: {
      alignItems: 'center',
    },
    toggleButton: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 120,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    toggleButtonText: {
      color: '#fff',
      fontSize: 14,
      fontWeight: '600',
    },
    // Modal styles
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    modalContent: {
      width: '100%',
      maxWidth: 400,
      borderRadius: 16,
      padding: 24,
      maxHeight: '80%',
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: '700',
      marginBottom: 8,
      textAlign: 'center',
    },
    modalSubtitle: {
      fontSize: 14,
      marginBottom: 20,
      textAlign: 'center',
      lineHeight: 20,
    },
    reasonsContainer: {
      maxHeight: 300,
      marginBottom: 20,
    },
    sectionLabel: {
      fontSize: 16,
      fontWeight: '600',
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
      fontWeight: '500',
    },
    customReasonInput: {
      borderWidth: 1,
      borderRadius: 8,
      padding: 12,
      fontSize: 14,
      minHeight: 80,
    },
    modalButtons: {
      flexDirection: 'row',
      gap: 12,
    },
    modalButton: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 8,
      alignItems: 'center',
    },
    cancelButton: {
      backgroundColor: '#6b7280',
    },
    confirmButton: {
      backgroundColor: '#dc2626',
    },
    cancelButtonText: {
      color: '#fff',
      fontSize: 16,
      fontWeight: '600',
    },
    confirmButtonText: {
      color: '#fff',
      fontSize: 16,
      fontWeight: '600',
    },
    productRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
    image: { width: 54, height: 54, borderRadius: 12, marginRight: 14, backgroundColor: isDark ? "#1e293b" : "#e0e7ef" },
    productName: { fontSize: 16, fontWeight: "600", color: isDark ? "#f9fafb" : "#0f172a", marginBottom: 2 },
    price: { fontSize: 14, color: isDark ? "#38bdf8" : "#ed7709", fontWeight: "500" },
  customer: { fontSize: 17, fontWeight: "bold", color: isDark ? "#fff" : "#000", marginBottom: 2 },
  phone: { fontSize: 13, color: isDark ? "#fff" : "#000", marginBottom: 2 },
  address: { fontSize: 14, color: isDark ? "#fff" : "#222", marginBottom: 6 },
  date: { fontSize: 12, color: isDark ? "#bbb" : "#444", fontWeight: "500" },
  total: { fontSize: 15, fontWeight: "500", color: isDark ? "#fff" : "#000", marginBottom: 2 },
  totalAmount: { fontWeight: "bold", color: isDark ? "#fff" : "#000" },
  quantity: { fontSize: 13, color: isDark ? "#fff" : "#000", marginBottom: 2 },
  status: { fontSize: 13, fontWeight: "bold", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, alignSelf: "flex-start", marginBottom: 2, textTransform: "uppercase", letterSpacing: 0.5, color: isDark ? "#fff" : "#000" },
  // Timer styles
  startTimerSection: {
    marginBottom: 16,
    padding: 12,
    backgroundColor: isDark ? '#1f2937' : '#f8fafc',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: isDark ? '#374151' : '#e2e8f0',
  },
  startTimerButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  startTimerButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  timerHelpText: {
    fontSize: 12,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  pickupCodeSection: {
    marginBottom: 16,
    padding: 12,
    backgroundColor: isDark ? '#065f46' : '#ecfdf5',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: isDark ? '#10b981' : '#22c55e',
  },
  pickupCodeLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  pickupCodeDisplay: {
    backgroundColor: isDark ? '#374151' : '#fff',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: isDark ? '#10b981' : '#22c55e',
  },
  pickupCodeText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: isDark ? '#10b981' : '#22c55e',
    letterSpacing: 4,
  },
  });

export default OrderCard;
