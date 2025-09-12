import React from 'react';
import { FlatList,  StyleSheet, Text, View, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const notificationsData = [
  {
    id: 1,
    title: 'Order #1234 Delivered',
    message: 'Your order has been delivered successfully.',
    time: '2 min ago',
    type: 'success',
  },
  {
    id: 2,
    title: 'Order #1235 Cancelled',
    message: 'Your order was cancelled by the customer.',
    time: '10 min ago',
    type: 'error',
  },
  {
    id: 3,
    title: 'New Order Received',
    message: 'You have a new order from John Doe.',
    time: '30 min ago',
    type: 'info',
  },
];

function NotificationCard({ item, isDark }) {
  let borderColor = '#e5e7eb', bg = '#fff', titleColor = '#111827', msgColor = '#374151';
  if (isDark) {
    borderColor = '#222'; bg = '#18181b'; titleColor = '#fff'; msgColor = '#d1d5db';
  }
  let icon = '🔔';
  if (item.type === 'success') icon = '✅';
  if (item.type === 'error') icon = '❌';
  if (item.type === 'info') icon = '🛒';
  return (
    <View style={[styles.card, { backgroundColor: bg, borderColor }]}> 
      <Text style={{ fontSize: 22, marginRight: 10 }}>{icon}</Text>
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: titleColor }]}>{item.title}</Text>
        <Text style={[styles.message, { color: msgColor }]}>{item.message}</Text>
        <Text style={[styles.time, { color: isDark ? '#a1a1aa' : '#64748b' }]}>{item.time}</Text>
      </View>
    </View>
  );
}

export default function Notifications() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: isDark ? '#000' : '#f8fafc' }}>
      <View style={{ flex: 1, padding: 16 }}>
        <Text style={{ color: isDark ? '#fff' : '#000', fontSize: 24, fontWeight: 'bold', marginBottom: 18, alignSelf: 'center' }}>Notifications</Text>
        <FlatList
          data={notificationsData}
          keyExtractor={item => item.id.toString()}
          renderItem={({ item }) => <NotificationCard item={item} isDark={isDark} />}
          contentContainerStyle={{ paddingBottom: 24 }}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        />
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 2,
  },
  title: { fontSize: 16, fontWeight: 'bold', marginBottom: 2 },
  message: { fontSize: 14, marginBottom: 2 },
  time: { fontSize: 12, marginTop: 2 },
});

