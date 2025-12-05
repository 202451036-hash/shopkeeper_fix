import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  Dimensions,
  useColorScheme,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

export default function CustomAlert({ 
  visible, 
  title, 
  message, 
  type = 'info', // 'success', 'error', 'warning', 'info'
  buttons = [], 
  onClose 
}) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const colors = {
    background: isDark ? '#101014' : '#f8fafc',
    modal: isDark ? '#1f1f23' : '#ffffff',
    text: isDark ? '#f3f4f6' : '#1e293b',
    subtext: isDark ? '#a1a1aa' : '#64748b',
    border: isDark ? '#27272a' : '#e5e7eb',
    overlay: isDark ? 'rgba(0,0,0,0.8)' : 'rgba(0,0,0,0.5)',
  };

  const typeColors = {
    success: '#10b981',
    error: '#ef4444',
    warning: '#f59e0b',
    info: '#3b82f6',
  };

  const typeIcons = {
    success: 'checkmark-circle',
    error: 'close-circle',
    warning: 'warning',
    info: 'information-circle',
  };

  if (!visible) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={{
        flex: 1,
        backgroundColor: colors.overlay,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 20,
      }}>
        <View style={{
          backgroundColor: colors.modal,
          borderRadius: 20,
          padding: 24,
          width: '100%',
          maxWidth: 340,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.3,
          shadowRadius: 20,
          elevation: 10,
        }}>
          {/* Icon and Title */}
          <View style={{
            alignItems: 'center',
            marginBottom: 16,
          }}>
            <View style={{
              width: 60,
              height: 60,
              borderRadius: 30,
              backgroundColor: `${typeColors[type]}20`,
              justifyContent: 'center',
              alignItems: 'center',
              marginBottom: 12,
            }}>
              <Ionicons 
                name={typeIcons[type]} 
                size={32} 
                color={typeColors[type]} 
              />
            </View>
            
            <Text style={{
              fontSize: 20,
              fontWeight: '700',
              color: colors.text,
              textAlign: 'center',
              marginBottom: 8,
            }}>
              {title}
            </Text>
          </View>

          {/* Message */}
          <Text style={{
            fontSize: 16,
            color: colors.subtext,
            textAlign: 'center',
            lineHeight: 22,
            marginBottom: 24,
          }}>
            {message}
          </Text>

          {/* Buttons */}
          <View style={{
            flexDirection: buttons.length > 1 ? 'row' : 'column',
            gap: 12,
          }}>
            {buttons.map((button, index) => (
              <TouchableOpacity
                key={index}
                style={{
                  flex: buttons.length > 1 ? 1 : undefined,
                  paddingVertical: 14,
                  paddingHorizontal: 20,
                  borderRadius: 12,
                  backgroundColor: button.style === 'primary' 
                    ? typeColors[type] 
                    : 'transparent',
                  borderWidth: button.style === 'primary' ? 0 : 1,
                  borderColor: colors.border,
                  alignItems: 'center',
                }}
                onPress={() => {
                  button.onPress?.();
                  onClose();
                }}
                activeOpacity={0.7}
              >
                <Text style={{
                  fontSize: 16,
                  fontWeight: '600',
                  color: button.style === 'primary' 
                    ? '#ffffff' 
                    : colors.text,
                }}>
                  {button.text}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}