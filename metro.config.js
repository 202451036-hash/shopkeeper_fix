const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require('nativewind/metro');
 
const config = getDefaultConfig(__dirname);

// Enable tree-shaking and minification optimizations
config.transformer = {
  ...config.transformer,
  minifierPath: 'metro-minify-terser',
  minifierConfig: {
    compress: {
      // Drop console statements in production (when enabled)
      drop_console: false, // Set to true when ready for production
      // Remove debugger statements
      drop_debugger: true,
      // Reduce code size
      reduce_vars: true,
      collapse_vars: true,
      // Remove unused code
      unused: true,
      dead_code: true,
      // Inline functions when beneficial
      inline: 2,
    },
    mangle: {
      // Mangle variable names for smaller size
      toplevel: false,
      keep_classnames: false,
      keep_fnames: false,
    },
    output: {
      // Remove comments
      comments: false,
      // Optimize for size
      ascii_only: true,
    },
  },
};

// Configure asset resolution for optimized loading
config.resolver = {
  ...config.resolver,
  // Prioritize optimized asset formats
  assetExts: [
    ...config.resolver.assetExts.filter(ext => ext !== 'svg'),
    'webp', // Prioritize WebP over PNG
    'svg',
  ],
  // Enable source map generation for debugging (disable in production)
  sourceExts: Array.from(new Set([...config.resolver.sourceExts, 'cjs', 'mjs'])),
};

const baseGetPolyfills = config.serializer?.getPolyfills;
config.serializer = {
  ...(config.serializer || {}),
  getPolyfills: (...args) => {
    const base = typeof baseGetPolyfills === 'function' ? baseGetPolyfills(...args) : [];
    return base;
  },
};

// Optimize caching
config.cacheStores = [
  ...config.cacheStores || [],
];

module.exports = withNativeWind(config, { input: './app/globals.css' });
