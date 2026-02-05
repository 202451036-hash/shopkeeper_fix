import React from 'react';
import { Modal, Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/**
 * StockSelectionModal
 * 
 * A modal that allows selecting how to add a product.
 * Usage: <StockSelectionModal visible={true} colors={theme} onSelect={(mode) => {}} />
 */
export default function StockSelectionModal({ visible, onClose, onSelect, colors }) {
  if (!visible) return null;

  // Dynamic styles based on theme colors passed via props
  const styles = StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.85)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
    },
    container: {
      width: '100%',
      maxWidth: 400,
      backgroundColor: colors.card,
      borderRadius: 24,
      padding: 24,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    title: {
      fontSize: 22,
      fontWeight: '800',
      color: colors.text,
      marginBottom: 24,
    },
    grid: {
      width: '100%',
      gap: 16,
    },
    optionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.inputBg,
      padding: 20,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    optionTextContainer: {
      marginLeft: 16,
      flex: 1,
    },
    optionTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 4,
    },
    optionSub: {
      fontSize: 13,
      color: colors.subtext,
    },
    closeButton: {
      marginTop: 24,
      padding: 12,
    },
    closeText: {
      color: colors.subtext,
      fontWeight: '600',
      fontSize: 15,
    }
  });

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <Text style={styles.title}>Add to Inventory</Text>

          <View style={styles.grid}>
            {/* Option 1: Barcode */}
            <TouchableOpacity 
              style={styles.optionCard}
              onPress={() => onSelect('barcode')}
              activeOpacity={0.7}
            >
              <View style={{ backgroundColor: 'rgba(34, 211, 238, 0.15)', padding: 12, borderRadius: 12 }}>
                <Ionicons name="barcode-outline" size={28} color={colors.accent} />
              </View>
              <View style={styles.optionTextContainer}>
                <Text style={styles.optionTitle}>Via Barcode</Text>
                <Text style={styles.optionSub}>Scan product barcode to lookup</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.subtext} />
            </TouchableOpacity>

            {/* Option 2: Camera */}
            <TouchableOpacity 
              style={styles.optionCard}
              onPress={() => onSelect('camera')}
              activeOpacity={0.7}
            >
               <View style={{ backgroundColor: 'rgba(239, 68, 68, 0.15)', padding: 12, borderRadius: 12 }}>
                <Ionicons name="camera-outline" size={28} color="#EF4444" />
              </View>
              <View style={styles.optionTextContainer}>
                <Text style={styles.optionTitle}>Via Camera</Text>
                <Text style={styles.optionSub}>Take a photo to create item</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.subtext} />
            </TouchableOpacity>

            {/* Option 3: Manual */}
            <TouchableOpacity 
              style={styles.optionCard}
              onPress={() => onSelect('manual')}
              activeOpacity={0.7}
            >
               <View style={{ backgroundColor: 'rgba(234, 179, 8, 0.15)', padding: 12, borderRadius: 12 }}>
                <Ionicons name="create-outline" size={28} color={colors.warning} />
              </View>
              <View style={styles.optionTextContainer}>
                <Text style={styles.optionTitle}>Manual Entry</Text>
                <Text style={styles.optionSub}>Fill in details yourself</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.subtext} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}