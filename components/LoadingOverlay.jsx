import React from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  Modal,
  useColorScheme,
} from 'react-native';

export default function LoadingOverlay({ visible, message = 'Loading...' }) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const colors = {
    overlay: isDark ? 'rgba(0,0,0,0.8)' : 'rgba(0,0,0,0.5)',
    modal: isDark ? '#1f1f23' : '#ffffff',
    text: isDark ? '#f3f4f6' : '#1e293b',
  };

  if (!visible) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
    >
      <View style={{
        flex: 1,
        backgroundColor: colors.overlay,
        justifyContent: 'center',
        alignItems: 'center',
      }}>
        <View style={{
          backgroundColor: colors.modal,
          borderRadius: 16,
          padding: 32,
          alignItems: 'center',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.3,
          shadowRadius: 20,
          elevation: 10,
        }}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={{
            marginTop: 16,
            fontSize: 16,
            fontWeight: '600',
            color: colors.text,
          }}>
            {message}
          </Text>
        </View>
      </View>
    </Modal>
  );
}