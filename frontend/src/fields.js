// The form layout. Names are exactly the fields the API expects (see CustomerInput in backend/main.py).
// nullable: the customer may have no value (first-time customers have no purchase history).
export const NUMBER_GROUPS = [
  {
    title: "Customer attitudes",
    note: "Survey scores from 1 (very low) to 5 (very high)",
    fields: [
      { name: "customer_trust", label: "Trust in the store", min: 1, max: 5, step: 0.1 },
      { name: "perceived_value", label: "Perceived value for money", min: 1, max: 5, step: 0.1 },
      { name: "perceived_product_quality", label: "Perceived product quality", min: 1, max: 5, step: 0.1 },
      { name: "payment_security", label: "Payment security", min: 1, max: 5, step: 0.1 },
      { name: "convenience", label: "Shopping convenience", min: 1, max: 5, step: 0.1 },
      { name: "website_usability", label: "Website usability", min: 1, max: 5, step: 0.1 },
      { name: "delivery_convenience", label: "Delivery convenience", min: 1, max: 5, step: 0.1 },
      { name: "return_policy_score", label: "Return policy", min: 1, max: 5, step: 0.1 },
      { name: "price_sensitivity", label: "Price sensitivity", min: 1, max: 5, step: 0.1 },
    ],
  },
  {
    title: "Product and offer",
    fields: [
      { name: "product_price", label: "Product price", min: 0, max: 400, step: 1, unit: "$" },
      { name: "discount_pct", label: "Discount", min: 0, max: 70, step: 1, unit: "%" },
      { name: "customer_rating", label: "Product rating", min: 1, max: 5, step: 0.1, nullable: true, emptyLabel: "No rating yet" },
      { name: "num_reviews", label: "Number of reviews", min: 0, max: 1000, step: 1 },
      { name: "est_delivery_days", label: "Estimated delivery", min: 1, max: 21, step: 1, unit: "days" },
      { name: "items_in_cart", label: "Items in cart", min: 1, max: 5, step: 1 },
    ],
  },
  {
    title: "This session",
    fields: [
      { name: "session_duration_min", label: "Session length", min: 0, max: 60, step: 0.1, unit: "min" },
      { name: "pages_viewed", label: "Pages viewed", min: 1, max: 70, step: 1 },
    ],
  },
  {
    title: "Customer history",
    fields: [
      { name: "age", label: "Age", min: 18, max: 70, step: 1 },
      { name: "prev_purchase_frequency", label: "Previous purchases", min: 0, max: 30, step: 1 },
      { name: "days_since_last_purchase", label: "Days since last purchase", min: 0, max: 430, step: 1, nullable: true, emptyLabel: "First-time customer" },
      { name: "past_cart_abandon_rate", label: "Past cart abandon rate", min: 0, max: 1, step: 0.01, nullable: true, emptyLabel: "First-time customer" },
    ],
  },
];

export const TOGGLES = [
  { name: "loyalty_member", label: "Loyalty programme member" },
  { name: "free_shipping_offered", label: "Free shipping offered" },
  { name: "email_engaged", label: "Opens the store's emails" },
];

export const SELECT_FIELDS = [
  { name: "device", label: "Device", source: "devices" },
  { name: "product_category", label: "Product category", source: "product_categories" },
  { name: "referral_source", label: "How they arrived", source: "referral_sources" },
  { name: "payment_method", label: "Payment method", source: "payment_methods" },
];

export const MODEL_INFO = {
  "decision-tree": {
    title: "Decision Tree",
    blurb: "Asks a chain of yes/no questions about the customer (for example “is trust above 3.8?”) until it reaches a decision.",
  },
  "naive-bayes": {
    title: "Naive Bayes",
    blurb: "Combines how typical each attitude and behaviour is for buyers and for non-buyers, assuming the signals are independent.",
  },
  knn: {
    title: "K-Nearest Neighbors",
    blurb: "Finds the most similar past customers and predicts from what those customers did.",
  },
  svm: {
    title: "Support Vector Machine",
    blurb: "Draws the best curved boundary (RBF kernel) between customers who intend to purchase and those who do not.",
  },
};

export const CLUSTER_COLORS = ["#4f46e5", "#0d9488", "#d97706", "#e11d48"];
