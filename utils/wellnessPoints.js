// Centralized Wellness Points Logic for Shopkeeper App
// Updated: December 2024
// Points: 40, 30, 10, 5 | Coin Value: ₹0.05

// Calculate wellness points based on delivery time performance
export const calculateWellnessPoints = (timeRemaining, _totalDuration = 7 * 60 * 1000) => {
  const minutesRemaining = Math.floor(timeRemaining / (60 * 1000));
  
  if (minutesRemaining >= 5) {
    return { points: 40, tier: "Super Fast", description: "5+ min left" };
  } else if (minutesRemaining >= 2) {
    return { points: 30, tier: "Good Pace", description: "2+ min left" };
  } else if (minutesRemaining >= 0) {
    return { points: 10, tier: "On Time", description: "0-2 min left" };
  } else {
    return { points: 5, tier: "Late but Active", description: "Completed late" };
  }
};

// Get point value in rupees
export const getPointValue = () => 0.05; // ₹0.05 per point

// Calculate maximum points that can be used (10% of order value)
export const calculateMaxPointsAllowed = (availablePoints, totalAmount) => {
  return Math.min(
    availablePoints,
    Math.floor(totalAmount * 0.1 / getPointValue()) // 10% of order value divided by point value
  );
};

// Convert points to rupees
export const pointsToRupees = (points) => {
  return points * getPointValue();
};

// Convert rupees to points
export const rupeesToPoints = (rupees) => {
  return Math.floor(rupees / getPointValue());
};

// Format points display
export const formatPoints = (points) => {
  return `${points} points (₹${pointsToRupees(points).toFixed(2)})`;
};

// Validate points usage
export const validatePointsUsage = (selectedPoints, availablePoints, totalAmount) => {
  const maxAllowed = calculateMaxPointsAllowed(availablePoints, totalAmount);
  
  if (selectedPoints <= 0) {
    return { valid: false, message: "Please select points to use" };
  }
  
  if (selectedPoints > availablePoints) {
    return { valid: false, message: "Insufficient points available" };
  }
  
  if (selectedPoints > maxAllowed) {
    return { valid: false, message: `Maximum ${maxAllowed} points allowed (10% of order value)` };
  }
  
  return { valid: true, message: "Valid points selection" };
};

// Calculate discount from points
export const calculateDiscount = (points) => {
  return pointsToRupees(points);
};

// Points tier colors for UI
export const getPointsTierColor = (tier) => {
  switch (tier) {
    case "Super Fast":
      return "#10b981"; // Green
    case "Good Pace":
      return "#3b82f6"; // Blue
    case "On Time":
      return "#f59e0b"; // Yellow
    case "Late but Active":
      return "#ef4444"; // Red
    default:
      return "#6b7280"; // Gray
  }
};

// Export all functions as default object for easy import
export default {
  calculateWellnessPoints,
  getPointValue,
  calculateMaxPointsAllowed,
  pointsToRupees,
  rupeesToPoints,
  formatPoints,
  validatePointsUsage,
  calculateDiscount,
  getPointsTierColor,
};