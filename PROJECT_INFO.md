# NexKirana Shopkeeper App - Complete Project Information

## 📱 Project Overview
**NexKirana Shopkeeper App** is a React Native mobile application built with Expo for shopkeepers to manage their business operations, orders, products, and earnings in the NexKirana ecosystem.

## 🏗️ Architecture & Technology Stack

### **Frontend Framework**
- **React Native** with Expo SDK
- **Expo Router** for navigation
- **React Native Reanimated** for animations
- **Socket.IO Client** for real-time communication

### **State Management**
- **Zustand** with persistence via AsyncStorage
- **React Hooks** for local component state

### **UI & Styling**
- **TailwindCSS** via NativeWind
- **React Native Safe Area Context**
- **Expo Status Bar**
- Custom responsive design system

### **Core Dependencies**
```json
{
  "expo": "~52.0.11",
  "react": "18.3.1",
  "react-native": "0.76.3",
  "expo-router": "~4.0.9",
  "zustand": "^5.0.1",
  "socket.io-client": "^4.8.1",
  "nativewind": "^4.1.23",
  "@react-native-async-storage/async-storage": "1.25.0",
  "expo-secure-store": "~14.0.0",
  "expo-image-picker": "~16.0.2",
  "expo-location": "~18.0.2"
}
```

## 📁 Project Structure

```
shopkeeper/
├── app/                          # Main application screens
│   ├── (tabs)/                   # Tab-based navigation screens
│   │   ├── dashboard.jsx         # Business metrics & payment dashboard
│   │   ├── orders.jsx           # Order management with real-time updates
│   │   ├── products.jsx         # Product catalog management
│   │   ├── profile.jsx          # User profile & settings
│   │   └── _layout.jsx          # Tab navigation layout
│   ├── components/              # Reusable UI components
│   │   ├── orderscard.jsx       # Order display component
│   │   └── PaymentBlocker.jsx   # Payment status blocker
│   ├── signin.jsx               # Authentication - Sign in
│   ├── signup.jsx               # Authentication - Sign up
│   ├── index.jsx                # App entry point
│   ├── _layout.jsx              # Root layout
│   └── globals.css              # Global styles
├── services/                     # Business logic & API services
│   ├── api.js                   # HTTP API service class
│   ├── socket.js                # WebSocket service for real-time updates
│   └── store.js                 # Zustand state management
├── utils/                        # Utility functions
│   ├── helpers.js               # Common helper functions
│   └── wellnessPoints.js        # Wellness points calculation logic
├── assets/                       # Static assets
│   ├── fonts/                   # Custom fonts
│   └── images/                  # App icons & images
└── Configuration Files
    ├── app.json                 # Expo configuration
    ├── babel.config.js          # Babel configuration
    ├── tailwind.config.js       # TailwindCSS configuration
    ├── metro.config.js          # Metro bundler configuration
    └── package.json             # Dependencies & scripts
```

## 🔌 API Integration

### **Backend Communication**
- **Base URL**: `https://nexbackend.onrender.com`
- **Authentication**: Bearer token via Expo SecureStore
- **Real-time**: Socket.IO for live order updates

### **API Endpoints**
```javascript
// Authentication
POST /api/shopkeeper/signin          // User login
POST /api/shopkeeper/signup          // User registration

// Profile Management  
GET  /api/shopkeeper/profile/{id}    // Fetch profile
PUT  /api/shopkeeper/profile/{id}    // Update profile

// Order Management
GET  /api/orders/live                // Fetch live orders
PATCH /api/orders/{id}/status        // Update order status
POST /api/orders/{id}/stop-timer     // Stop pickup timer

// Product Management
GET  /api/shopkeeper/products        // Fetch shop products
POST /api/shopkeeper/products        // Create product
PUT  /api/shopkeeper/products/{id}   // Update product
DELETE /api/shopkeeper/products/{id} // Delete product

// Global Products
GET  /api/shopkeeper/global-products // Fetch global catalog
POST /api/shopkeeper/products/from-global // Add from global

// Earnings & Payments
GET  /api/shopkeeper/earnings        // Get earnings data
POST /api/shopkeeper/earnings/payment // Submit payment request
GET  /api/shopkeeper/stats           // Business statistics
```

## 🎯 Core Features

### **1. Authentication System**
- Email/password login with validation
- User registration with profile image upload
- Secure token storage via Expo SecureStore
- Auto-location detection for shop address

### **2. Order Management**
- Real-time order notifications via Socket.IO
- Order status tracking (Pending → Delivered/Cancelled)
- Pickup timer system with countdown
- Order filtering and search functionality
- Customer information display

### **3. Product Catalog**
- Personal product inventory management
- Global product catalog integration
- Image upload for products
- Stock and price management
- Category-based organization

### **4. Business Dashboard**
- Sales metrics and performance insights
- Commission payment tracking
- Payment due notifications with UPI integration
- Business analytics and growth trends
- Commission tier system (₹3/₹5/₹10 based on order value)

### **5. Profile Management**
- Personal information editing
- Business address management
- UPI payment details setup
- Profile image and QR code upload

## 💰 Business Logic

### **Commission Structure**
```javascript
// Commission rates based on order value
if (orderAmount <= 100) return 3;      // ₹3 per order
if (orderAmount <= 300) return 5;      // ₹5 per order  
return 10;                             // ₹10 per order (>₹300)

// GST: 18% applicable on all commission payments
// Payment cycle: Every 15 days after admin approval
```

### **Wellness Points System**
```javascript
// Points based on delivery time performance
if (minutesRemaining >= 5) return 20;  // Super Fast
if (minutesRemaining >= 2) return 15;  // Good Pace  
if (minutesRemaining >= 0) return 10;  // On Time
return 5;                              // Late but Active

// Point value: ₹0.05 per point
// Usage limit: 10% of order value
```

## 🔄 Real-time Features

### **Socket.IO Integration**
```javascript
// Real-time events
socket.on('newOrder', handleNewOrder);           // New order received
socket.on('orderStatusUpdate', handleUpdate);   // Order status changed
socket.emit('joinShop', shopkeeperId);          // Join shop room
socket.emit('updateOrderStatus', data);         // Update order status
```

### **Live Updates**
- Instant order notifications
- Real-time order status synchronization
- Live business metrics updates
- Payment status notifications

## 📱 User Experience

### **Navigation Structure**
```
Tab Navigation:
├── Orders (Default) - Order management hub
├── Products - Inventory & catalog management  
├── Dashboard - Business metrics & payments
└── Profile - Settings & account management

Authentication Flow:
Sign In → Sign Up → Main App (Orders Tab)
```

### **Key UI Components**
- **Responsive Design**: Adapts to different screen sizes
- **Dark/Light Mode**: System theme support
- **Loading States**: Activity indicators for async operations
- **Error Handling**: User-friendly error messages
- **Form Validation**: Real-time input validation

## 🛠️ Development Setup

### **Prerequisites**
```bash
Node.js >= 18.x
npm or yarn
Expo CLI
Android Studio / Xcode (for device testing)
```

### **Installation & Running**
```bash
# Install dependencies
npm install

# Start development server
npx expo start

# Run on specific platform
npx expo start --android
npx expo start --ios
```

### **Build Configuration**
```json
// app.json - Key configurations
{
  "expo": {
    "name": "NexKirana Shopkeeper",
    "slug": "nexkirana-shopkeeper", 
    "version": "1.0.0",
    "platforms": ["ios", "android"],
    "extra": {
      "BACKEND_URL": "https://nexbackend.onrender.com"
    }
  }
}
```

## 🔒 Security Features

### **Data Protection**
- Secure token storage via Expo SecureStore
- Input validation and sanitization
- API request timeout and retry mechanisms
- Error boundary implementation

### **Authentication Security**
- JWT token-based authentication
- Automatic token refresh handling
- Session expiry management
- Secure API communication over HTTPS

## 📊 Performance Optimizations

### **State Management**
- Zustand for lightweight state management
- Persistent storage for offline capability
- Optimistic UI updates for better UX
- Efficient re-rendering with React hooks

### **Network Optimization**
- Request debouncing for search functionality
- Image compression for uploads
- Retry mechanisms for failed requests
- Caching strategies for frequently accessed data

## 🚀 Production Deployment

### **Build Process**
```bash
# Create production build
eas build --platform all

# Submit to app stores
eas submit --platform ios
eas submit --platform android
```

### **Environment Configuration**
- Production API endpoints
- Optimized bundle size
- Performance monitoring
- Crash reporting integration

## 📈 Analytics & Monitoring

### **Business Metrics Tracked**
- Total sales and revenue
- Order completion rates
- Product performance
- Customer engagement
- Payment processing status

### **Technical Monitoring**
- App performance metrics
- Error tracking and reporting
- User session analytics
- API response times

## 🔧 Maintenance & Updates

### **Code Quality**
- ESLint configuration for code standards
- Prettier for code formatting
- TypeScript support (optional)
- Component-based architecture

### **Testing Strategy**
- Manual testing on multiple devices
- API integration testing
- User acceptance testing
- Performance testing

## 📞 Support & Documentation

### **Technical Support**
- In-app error reporting
- User feedback collection
- Performance monitoring
- Regular updates and bug fixes

### **User Documentation**
- Feature guides and tutorials
- FAQ section
- Video demonstrations
- Customer support integration

---

## 📝 Development Notes

### **Recent Updates**
- ✅ Removed all console.log statements for production
- ✅ Cleaned up test functions and debug code
- ✅ Optimized error handling without logging
- ✅ Removed unnecessary environment files
- ✅ Production-ready codebase

### **Known Limitations**
- Requires stable internet connection for real-time features
- Image uploads limited by device storage
- Payment processing depends on UPI app availability

### **Future Enhancements**
- Offline mode support
- Advanced analytics dashboard
- Multi-language support
- Enhanced notification system
- Inventory management automation

---

**Last Updated**: December 2024  
**Version**: 1.0.0  
**Platform**: React Native (Expo)  
**Target**: iOS & Android