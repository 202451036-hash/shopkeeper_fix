# Barcode Scanner Feature - Complete Guide

## Overview
The Shopkeeper app includes a barcode scanning feature that allows shopkeepers to quickly look up products and restock inventory by scanning product barcodes using their phone's camera.

## How It Works

### 1. User Flow

```
User clicks "Add Product" → Selects "Scan Barcode" 
    ↓
Camera opens with scanning interface
    ↓
User aligns barcode within frame
    ↓
Barcode is scanned and decoded
    ↓
App looks up product in backend database
    ↓
Two possible outcomes:
    ├─ Product Found → Show restock modal
    └─ Product Not Found → Offer to add manually
```

### 2. Technical Components

#### A. Frontend Components

**BarcodeScanner Component** (`components/BarcodeScanner.jsx`)
- Uses `expo-barcode-scanner` library
- Requests camera permissions
- Displays camera view with scanning overlay
- Provides visual feedback (scanning frame with corners)
- Handles barcode detection and decoding

**Key Features:**
- **Permission Handling**: Requests camera access on first use
- **Visual Overlay**: Shows scanning frame with cyan corners
- **Scan Feedback**: Displays "Barcode Scanned!" message
- **Rescan Option**: Allows scanning multiple barcodes
- **Close Button**: Exit scanner anytime

#### B. Products Screen Integration (`app/(tabs)/products.jsx`)

**State Management:**
```javascript
const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);
const [barcodeRestockModal, setBarcodeRestockModal] = useState({ 
  visible: false, 
  product: null, 
  quantity: "" 
});
```

**Main Functions:**

1. **handleBarcodeScan(barcode)**
   - Receives scanned barcode data
   - Closes scanner
   - Calls backend API to lookup product
   - Handles three scenarios:
     - Product exists in shop → Show restock modal
     - Product exists in catalog → Show add to shop modal
     - Product not found → Show manual add option

2. **handleBarcodeRestock()**
   - Takes quantity from restock modal
   - Validates input
   - Calls backend API to update stock
   - Refreshes product list
   - Shows success/error message

#### C. Backend API (`services/inventoryApi.js`)

**API Endpoints:**

1. **Lookup Barcode**
   ```javascript
   GET /api/inventory/barcode/{barcode}
   ```
   - Searches for product by barcode
   - Returns product details if found
   - Indicates source (shop_product or catalog)

2. **Restock Product**
   ```javascript
   POST /api/inventory/restock
   Body: { barcode, quantity, shop_id }
   ```
   - Updates product stock
   - Records inventory transaction
   - Returns updated product data

### 3. Barcode Types Supported

The scanner supports multiple barcode formats:
- **EAN-13** (most common for retail products)
- **EAN-8** (shorter version)
- **UPC-A** (North American products)
- **UPC-E** (compact UPC)
- **Code 128** (alphanumeric)
- **Code 39** (alphanumeric)
- **QR Code** (2D barcode)
- **Data Matrix** (2D barcode)

### 4. User Interface

#### Scanner Screen:
```
┌─────────────────────────┐
│  [X Close]              │  ← Header with close button
│                         │
│                         │
│     ┌─────────┐         │
│     │         │         │  ← Scanning frame with
│     │  SCAN   │         │    cyan corner markers
│     │  HERE   │         │
│     └─────────┘         │
│                         │
│  "Align barcode         │  ← Instructions
│   within frame"         │
│                         │
└─────────────────────────┘
```

#### Restock Modal (after successful scan):
```
┌─────────────────────────┐
│  Restock Product        │
│                         │
│  Product Name           │
│  Current Stock: 50      │
│                         │
│  ┌─────────────────┐    │
│  │ Quantity to add │    │  ← Input field
│  └─────────────────┘    │
│                         │
│  [Cancel]  [Add Stock]  │
└─────────────────────────┘
```

### 5. Code Flow Diagram

```
┌──────────────────────────────────────────────────────────┐
│                    Products Screen                        │
│                                                           │
│  User clicks "Add Product" → "Scan Barcode"              │
└────────────────────┬─────────────────────────────────────┘
                     │
                     ↓
┌──────────────────────────────────────────────────────────┐
│              BarcodeScanner Component                     │
│                                                           │
│  1. Request camera permission                             │
│  2. Show camera view with overlay                         │
│  3. Wait for barcode detection                            │
│  4. Decode barcode data                                   │
│  5. Call onScan(barcode) callback                         │
└────────────────────┬─────────────────────────────────────┘
                     │
                     ↓
┌──────────────────────────────────────────────────────────┐
│            handleBarcodeScan(barcode)                     │
│                                                           │
│  1. Close scanner                                         │
│  2. Show loading indicator                                │
│  3. Call inventoryApi.lookupBarcode(barcode)              │
└────────────────────┬─────────────────────────────────────┘
                     │
                     ↓
┌──────────────────────────────────────────────────────────┐
│              Backend API Request                          │
│                                                           │
│  GET /api/inventory/barcode/{barcode}                     │
│  Authorization: Bearer {token}                            │
└────────────────────┬─────────────────────────────────────┘
                     │
        ┌────────────┴────────────┐
        │                         │
        ↓                         ↓
┌──────────────┐          ┌──────────────┐
│ Product      │          │ Product      │
│ Found        │          │ Not Found    │
└──────┬───────┘          └──────┬───────┘
       │                         │
       ↓                         ↓
┌──────────────┐          ┌──────────────┐
│ Show Restock │          │ Show Manual  │
│ Modal        │          │ Add Option   │
└──────┬───────┘          └──────────────┘
       │
       ↓
┌──────────────────────────────────────────────────────────┐
│         User enters quantity and clicks "Add Stock"       │
└────────────────────┬─────────────────────────────────────┘
                     │
                     ↓
┌──────────────────────────────────────────────────────────┐
│            handleBarcodeRestock()                         │
│                                                           │
│  1. Validate quantity                                     │
│  2. Call inventoryApi.restockProduct()                    │
│  3. Show success message                                  │
│  4. Refresh product list                                  │
└──────────────────────────────────────────────────────────┘
```

### 6. Key Features

#### Permission Management
- Automatically requests camera permission on first use
- Shows clear message if permission denied
- Gracefully handles permission errors

#### Error Handling
- Network errors: "Please check your internet connection"
- Timeout errors: "Request timeout"
- Product not found: Offers manual add option
- Invalid barcode: Shows appropriate error message

#### User Experience
- **Fast scanning**: Instant barcode detection
- **Visual feedback**: Clear scanning frame and instructions
- **Scan again**: Easy to scan multiple products
- **Loading states**: Shows progress during API calls
- **Success messages**: Confirms successful operations

### 7. Backend Database Structure

**Products Table:**
```sql
- id (primary key)
- name
- barcode (unique, indexed)
- description
- category
- price
- stock
- shop_id
- created_at
- updated_at
```

**Inventory Transactions Table:**
```sql
- id (primary key)
- product_id (foreign key)
- shop_id (foreign key)
- type (restock, sale, adjustment)
- quantity
- previous_stock
- new_stock
- timestamp
```

### 8. API Response Examples

**Successful Lookup (Product in Shop):**
```json
{
  "success": true,
  "source": "shop_product",
  "product": {
    "id": 123,
    "name": "Coca Cola 500ml",
    "barcode": "5449000000996",
    "price": 40,
    "stock": 50,
    "category": "Beverages"
  }
}
```

**Successful Lookup (Product in Catalog):**
```json
{
  "success": true,
  "source": "catalog",
  "product": {
    "id": 456,
    "name": "Pepsi 500ml",
    "barcode": "5449000054227",
    "price": 40,
    "category": "Beverages"
  }
}
```

**Product Not Found:**
```json
{
  "success": false,
  "message": "Product not found in catalog"
}
```

**Successful Restock:**
```json
{
  "success": true,
  "message": "Stock updated successfully",
  "product": {
    "id": 123,
    "name": "Coca Cola 500ml",
    "previous_stock": 50,
    "new_stock": 75,
    "quantity_added": 25
  }
}
```

### 9. Usage Example

**Scenario: Shopkeeper receives new stock**

1. Shopkeeper opens Products screen
2. Clicks "Add Product" button
3. Selects "Scan Barcode" option
4. Camera opens with scanning interface
5. Shopkeeper points camera at product barcode
6. Barcode is automatically detected and scanned
7. App shows "Coca Cola 500ml - Current Stock: 50"
8. Shopkeeper enters "25" in quantity field
9. Clicks "Add Stock" button
10. Success message: "Added 25 units to Coca Cola 500ml"
11. Product list refreshes showing new stock: 75 units

### 10. Advantages

- **Speed**: Much faster than manual entry
- **Accuracy**: Eliminates typing errors
- **Efficiency**: Scan multiple products quickly
- **Inventory Tracking**: Automatic transaction logging
- **User-Friendly**: Simple, intuitive interface
- **Offline-Ready**: Can queue scans for later sync (if implemented)

### 11. Dependencies

```json
{
  "expo-barcode-scanner": "^13.0.1",
  "@expo/vector-icons": "~14.0.4"
}
```

### 12. Permissions Required

**Android (android/app/src/main/AndroidManifest.xml):**
```xml
<uses-permission android:name="android.permission.CAMERA" />
```

**iOS (app.json):**
```json
{
  "expo": {
    "plugins": [
      [
        "expo-barcode-scanner",
        {
          "cameraPermission": "Allow $(PRODUCT_NAME) to access camera for scanning barcodes"
        }
      ]
    ]
  }
}
```

### 13. Future Enhancements

Potential improvements:
- **Batch scanning**: Scan multiple products in one session
- **Offline mode**: Queue scans when offline, sync later
- **Sound feedback**: Beep on successful scan
- **Vibration**: Haptic feedback on scan
- **History**: Show recently scanned products
- **Custom barcodes**: Generate barcodes for products without them
- **Price checking**: Quick price lookup without restocking
- **Expiry tracking**: Scan and track product expiry dates

## Summary

The barcode scanner feature provides a fast, accurate way for shopkeepers to manage inventory. It uses the phone's camera to scan product barcodes, looks up products in the backend database, and allows quick restocking with minimal manual input. The feature is well-integrated with the existing inventory system and provides excellent user experience with clear visual feedback and error handling.
