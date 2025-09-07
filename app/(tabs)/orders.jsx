import { Picker } from "@react-native-picker/picker";
import React, { useState } from "react";
import {
  Dimensions,
  FlatList,
  Image,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";

const ORDERS = [
  {
    id: "1",
    customer: "John Doe",
    phone: "+1 555-123-4567",
    address: "123 Main St, Springfield, USA",
    date: "2025-09-07",
    status: "Pending",
    total: "$120.00",
    items: 3,
    productPhoto: require("../../assets/images/react-logo.png"),
  },
  {
    id: "2",
    customer: "Jane Smith",
    phone: "+1 555-987-6543",
    address: "456 Oak Ave, Metropolis, USA",
    date: "2025-09-06",
    status: "Completed",
    total: "$80.50",
    items: 2,
    productPhoto: require("../../assets/images/partial-react-logo.png"),
  },
  {
    id: "3",
    customer: "Alice Johnson",
    phone: "+1 555-222-3333",
    address: "789 Pine Rd, Gotham, USA",
    date: "2025-09-05",
    status: "Cancelled",
    total: "$45.00",
    items: 1,
    productPhoto: require("../../assets/images/icon.png"),
  },
];

const statusColors = (theme) => ({
  Pending: theme === 'dark' ? '#facc15' : '#fbbf24',
  Completed: theme === 'dark' ? '#4ade80' : '#22c55e',
  Cancelled: theme === 'dark' ? '#f87171' : '#ef4444',
});



const OrderCard = ({ order, onStatusChange, theme }) => {
  const [status, setStatus] = useState(order.status);

  const handleChange = (newStatus) => {
    setStatus(newStatus);
    onStatusChange(order.id, newStatus);
  };

  // Dynamic styles for dark/light
  const cardStyles = [styles.card, theme === 'dark' && styles.cardDark];
  const customerStyles = [styles.customer, theme === 'dark' && styles.customerDark];
  const labelStyles = [styles.label, theme === 'dark' && styles.labelDark];
  const valueStyles = [styles.value, theme === 'dark' && styles.valueDark];
  const totalStyles = [styles.total, theme === 'dark' && styles.totalDark];
  const pickerWrapperStyles = [styles.pickerWrapper, theme === 'dark' && styles.pickerWrapperDark];
  const pickerStyles = [styles.picker, theme === 'dark' && styles.pickerDark, {flex: 1, minWidth: 120}];

  return (
    <View style={cardStyles}>
      <View style={styles.rowBetween}>
        <View style={styles.productInfoRow}>
          <Image source={order.productPhoto} style={styles.productPhoto} />
          <View>
            <Text style={customerStyles}>{order.customer}</Text>
            <Text style={styles.phone}>{order.phone}</Text>
            <Text style={styles.address}>{order.address}</Text>
          </View>
        </View>
        <Text
          style={[
            styles.status,
            theme === 'dark' && styles.statusDark,
            { backgroundColor: statusColors(theme)[status] || (theme === 'dark' ? '#334155' : '#e5e7eb') },
          ]}
        >
          {status}
        </Text>
      </View>

      <View style={styles.rowBetweenNoAlign}>
        <Text style={labelStyles}>Order ID:</Text>
        <Text style={valueStyles}>{order.id}</Text>
      </View>

      <View style={styles.rowBetweenNoAlign}>
        <Text style={labelStyles}>Date:</Text>
        <Text style={valueStyles}>{order.date}</Text>
      </View>

      <View style={styles.rowBetweenNoAlign}>
        <Text style={labelStyles}>Items:</Text>
        <Text style={valueStyles}>{order.items}</Text>
      </View>

      <View style={styles.rowBetweenNoAlign}>
        <Text style={labelStyles}>Total:</Text>
        <Text style={totalStyles}>{order.total}</Text>
      </View>

      {/* Status Picker */}
      <View style={pickerWrapperStyles}>
        <Picker
          selectedValue={status}
          onValueChange={handleChange}
          style={pickerStyles}
          itemStyle={[styles.pickerItem, theme === 'dark' ? {color: '#f1f5f9'} : {color: '#1e293b'}]}
          dropdownIconColor={theme === 'dark' ? '#f1f5f9' : '#1e293b'}
        >
          <Picker.Item label="Pending" value="Pending" color={theme === 'dark' ? '#facc15' : '#fbbf24'} />
          <Picker.Item label="Completed" value="Completed" color={theme === 'dark' ? '#4ade80' : '#22c55e'} />
          <Picker.Item label="Cancelled" value="Cancelled" color={theme === 'dark' ? '#f87171' : '#ef4444'} />
        </Picker>
      </View>

  {/* Removed View Details button */}
    </View>
  );
};



const Orders = () => {
  const { width } = Dimensions.get("window");
  const horizontalPadding = width < 400 ? 10 : 16;
  const theme = useColorScheme();

  const handleStatusChange = (id, newStatus) => {
    console.log(`Order ${id} status changed to: ${newStatus}`);
    // 👉 Here you can call API to update order status in backend
  };

  return (
    <SafeAreaView style={[styles.container, theme === 'dark' && styles.containerDark, { paddingHorizontal: horizontalPadding }]}> 
      <Text style={[styles.title, theme === 'dark' && styles.titleDark]}>Orders</Text>
      <FlatList
        data={ORDERS}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <OrderCard order={item} onStatusChange={handleStatusChange} theme={theme} />
        )}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  productInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 2,
  },
  productPhoto: {
    width: 54,
    height: 54,
    borderRadius: 10,
    marginRight: 10,
    backgroundColor: '#e5e7eb',
  },
  phone: {
    color: '#64748b',
    fontSize: 13,
    marginTop: 2,
  },
  address: {
    color: '#64748b',
    fontSize: 13,
    marginTop: 1,
    maxWidth: 180,
  },
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
    paddingTop: 24,
  },
  containerDark: {
    backgroundColor: '#0f172a',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 16,
    color: '#111827',
    alignSelf: 'center',
  },
  titleDark: {
    color: '#f1f5f9',
  },
  listContent: {
    paddingBottom: 24,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
    width: '100%',
  },
  cardDark: {
    backgroundColor: '#1e293b',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  rowBetweenNoAlign: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  customer: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1e293b',
  },
  customerDark: {
    color: '#f1f5f9',
  },
  status: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 13,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 3,
    overflow: 'hidden',
    minWidth: 80,
    textAlign: 'center',
  },
  statusDark: {
    color: '#fff',
  },
  label: {
    color: '#64748b',
    fontSize: 15,
  },
  labelDark: {
    color: '#cbd5e1',
  },
  value: {
    color: '#334155',
    fontSize: 15,
    fontWeight: '500',
  },
  valueDark: {
    color: '#e2e8f0',
  },
  total: {
    color: '#0ea5e9',
    fontWeight: 'bold',
    fontSize: 16,
  },
  totalDark: {
    color: '#38bdf8',
  },
  pickerWrapper: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    marginBottom: 12,
    overflow: 'hidden',
  },
  pickerWrapperDark: {
    borderColor: '#334155',
  },
  picker: {
    height: 40,
    width: '100%',
    backgroundColor: '#f1f5f9',
    color: '#1e293b',
    flex: 1,
    minWidth: 120,
  },
  pickerDark: {
    backgroundColor: '#334155',
    color: '#f1f5f9',
  },
  pickerItem: {
    fontSize: 14,
  },
  button: {
    backgroundColor: '#0ea5e9',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  buttonDark: {
    backgroundColor: '#38bdf8',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
    letterSpacing: 0.5,
  },
  buttonTextDark: {
    color: '#0f172a',
  },
});

export default Orders;
