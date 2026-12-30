// Phase 24 — dashboard language preference (owner request, like the
// menu theme): Bangla by default, one click to English, saved per
// user on modules.dashboard.language (existing jsonb — no SQL).
//
// Research note (standing process): professional platforms localize
// the admin chrome — navigation, titles, buttons, labels, table
// headers, settings — while the seller's own content (product names,
// page copy, customer data) is never translated. That is the scope
// here: a Bangla→English phrase dictionary applied to dashboard UI
// text only (components/DashboardLanguage.js). Storefront/customer
// pages are untouched. Server error messages stay Bangla for now
// (proposed later), as do the marketing homepage and Super Admin.
export const DASHBOARD_LANGUAGES = ['bn', 'en'];

export function cleanDashboardLanguage(value) {
  return value === 'en' ? 'en' : 'bn';
}

export function getDashboardLanguage(user) {
  return cleanDashboardLanguage(user?.modules?.dashboard?.language);
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
export function toEnglishDigits(text) {
  return String(text).replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

// Bangla UI phrase -> English. Longest phrases win (see
// translateDashboardText), so full labels beat single words.
export const BN_EN = {
  // Navigation / shell
  'ওয়েবসাইট': 'Website', 'ড্যাশবোর্ড': 'Dashboard', 'টুলস': 'Tools',
  'অ্যাকাউন্ট': 'Account', 'ল্যান্ডিং পেজসমূহ': 'Landing Pages',
  'সব পেজ': 'All Pages', 'নতুন পেজ (টেমপ্লেট)': 'New Page (Template)',
  'সাইট দেখুন': 'View Site', 'অর্ডারসমূহ': 'Orders', 'সব অর্ডার': 'All Orders',
  'অসম্পূর্ণ অর্ডার': 'Incomplete Orders', 'প্রোডাক্ট': 'Products',
  'সব প্রোডাক্ট': 'All Products', 'নতুন প্রোডাক্ট': 'New Product',
  'মিডিয়া': 'Media', 'ফেক অর্ডার ব্লকার': 'Fake Order Blocker',
  'কুরিয়ার ইন্টিগ্রেশন': 'Courier Integration',
  'পিক্সেল ও মার্কেটিং': 'Pixel & Marketing', 'ওয়ালেট': 'Wallet',
  'সেটিংস': 'Settings', 'লগআউট': 'Log Out', 'ওয়ালেট ব্যালেন্স': 'Wallet Balance',
  'মাসিক খরচ': 'Monthly Cost', 'সাপোর্ট': 'Support',
  'মেনু খুলুন': 'Open menu', 'মেনু কলাপ্স করুন': 'Collapse menu',
  'সাবমেনু': 'submenu', 'বন্ধ করুন': 'Close', 'খুলুন': 'Open',
  'টি পেন্ডিং অর্ডার': ' pending orders', 'টি অপেক্ষমাণ লিড': ' pending leads',
  'স্টাইল': 'Style', 'ডোমেইন কানেক্ট': 'Domain Connect',
  // Common actions / states
  'সেভ করুন': 'Save', 'সেভ হচ্ছে…': 'Saving…', 'সেভ হয়েছে।': 'Saved.',
  'সেভ হয়নি, আবার চেষ্টা করুন।': 'Could not save. Please try again.',
  'আবার চেষ্টা করুন': 'Try Again', 'বাতিল': 'Cancel', 'মুছুন': 'Delete',
  'মোছা হচ্ছে…': 'Deleting…', 'এডিট করুন': 'Edit', 'এডিট': 'Edit',
  'যোগ করুন': 'Add', 'যোগ হচ্ছে…': 'Adding…', 'কপি করুন': 'Copy',
  'কপি হয়েছে': 'Copied', 'লাইভ দেখুন': 'View Live', 'প্রিভিউ দেখুন': 'Preview',
  'বিস্তারিত': 'Details', 'ইনভয়েস': 'Invoice', 'চালু': 'On', 'বন্ধ': 'Off',
  'চালু আছে': 'Enabled', 'বন্ধ আছে': 'Disabled', 'চালু করুন': 'Enable',
  'লোড হচ্ছে…': 'Loading…', 'লোড হচ্ছে': 'Loading', 'অপেক্ষা করুন…': 'Please wait…',
  'পাঠানো হচ্ছে…': 'Sending…', 'যাচাই করুন': 'Verify', 'যাচাই হচ্ছে…': 'Verifying…',
  'সিলেক্ট': 'Select', 'সিলেক্ট হয়েছে': 'Selected', 'সব দেখুন': 'View All',
  'আগের': 'Previous', 'পরের': 'Next', 'রিফ্রেশ': 'Refresh',
  'নতুন': 'New', 'সাধারণ': 'General', 'সাধারণ অপশন': 'General Options',
  'সাধারণ তথ্য': 'General Info', 'নোট': 'Note', 'অ্যাকশন': 'Action',
  'অবস্থা': 'Status', 'স্ট্যাটাস': 'Status', 'তারিখ': 'Date', 'মোট': 'Total',
  'সর্বমোট': 'Grand Total', 'নাম': 'Name', 'ফোন': 'Phone', 'ঠিকানা': 'Address',
  'টাইটেল': 'Title', 'বিবরণ': 'Description', 'দাম': 'Price', 'ছবি': 'Image',
  'টাইপ': 'Type', 'পরিমাণ': 'Quantity', 'আইটেম': 'Item', 'পেজ': 'Page',
  'কাস্টমার': 'Customer', 'যাচাই': 'Verify', 'কুরিয়ার': 'Courier',
  'ট্র্যাকিং': 'Tracking', 'ট্র্যাক করুন': 'Track', 'লুকানো': 'Hidden',
  'সক্রিয়': 'Active', 'অপেক্ষমাণ': 'Pending', 'অনুমোদিত': 'Approved',
  'বাদ দেওয়া': 'Discarded', 'কনভার্টেড': 'Converted', 'ডুপ্লিকেট': 'Duplicate',
  'ফ্রি': 'Free', 'অসীম': 'Unlimited', 'থেকে': 'From', 'পর্যন্ত': 'To',
  'যেমন:': 'e.g.', 'ঐচ্ছিক': 'optional', 'সেট করা আছে': 'Saved',
  'বদলাতে নতুন মান লিখুন': 'enter a new value to change',
  // Overview
  'ওভারভিউ': 'Overview', 'আজকের অর্ডার': "Today's Orders",
  'পেন্ডিং অর্ডার': 'Pending Orders', 'প্রসেসিং অর্ডার': 'Processing Orders',
  'আজ ক্যানসেলড': 'Cancelled Today', 'মোট অর্ডার': 'Total Orders',
  'আজকের বিক্রি': "Today's Sales", 'গত ৭ দিনের অর্ডার': 'Orders — Last 7 Days',
  'পেজ অনুযায়ী অর্ডার': 'Orders by Page', 'সাম্প্রতিক অর্ডার': 'Recent Orders',
  'সাবস্ক্রিপশন ও ওয়ালেট': 'Subscription & Wallet',
  'সাবস্ক্রিপশন': 'Subscription', 'ল্যান্ডিং পেজ:': 'Landing pages:',
  'টি': '', 'কোনো সাম্প্রতিক অর্ডার পাওয়া যায়নি': 'No recent orders yet',
  'এখনই রিচার্জ করুন': 'Recharge Now', 'ওয়ালেটে যান': 'Go to Wallet',
  'মেয়াদ': 'Expires', 'গ্রেস পিরিয়ডে আছে': 'In grace period',
  'লক হয়ে গেছে': 'Locked', 'মেয়াদ শেষের কাছাকাছি': 'Expiring soon',
  // Orders
  'সব': 'All', 'পেন্ডিং': 'Pending', 'অন হোল্ড': 'On Hold',
  'প্রসেসিং': 'Processing', 'কুরিয়ারে দেওয়া': 'Shipped', 'ডেলিভার্ড': 'Delivered',
  'সম্পন্ন': 'Completed', 'ক্যানসেলড': 'Cancelled',
  'ফোন নম্বর, নাম বা অর্ডার আইডি দিয়ে খুঁজুন…': 'Search by phone, name or order ID…',
  'অর্ডার আইডি': 'Order ID', 'অর্ডার বিস্তারিত': 'Order Details',
  'অর্ডার তালিকায় ফিরুন': 'Back to Orders', 'অর্ডার কুইক ভিউ': 'Order Quick View',
  'কুইক ভিউ': 'Quick View', 'বাল্ক স্ট্যাটাস': 'Bulk Status',
  'বাল্ক কুরিয়ার': 'Bulk Courier', 'স্ট্যাটাস প্রয়োগ': 'Apply Status',
  'কুরিয়ারে পাঠান': 'Send to Courier', 'কুরিয়ারে পাঠানো হয়েছে': 'Sent to courier',
  'কনসাইনমেন্ট আইডি': 'Consignment ID', 'ডেলিভারি চার্জ': 'Delivery Charge',
  'ডেলিভারি এলাকা': 'Delivery Area', 'ঢাকার ভিতরে': 'Inside Dhaka',
  'ঢাকার বাইরে': 'Outside Dhaka', 'সাবটোটাল': 'Subtotal',
  'মোট সাশ্রয়': 'Total Savings', 'এই ফিল্টারে কোনো অর্ডার নেই।': 'No orders match this filter.',
  'এখনো কোনো অর্ডার আসেনি।': 'No orders yet.',
  'অর্ডার পাওয়া যায়নি।': 'Order not found.',
  'প্রিন্ট করুন': 'Print', 'সম্পূর্ণ ঠিকানা': 'Full Address',
  'ক্যাশ অন ডেলিভারি': 'Cash on Delivery', 'সিলেকশন মুছুন': 'Clear selection',
  'ফিল্টার মুছুন': 'Clear filters', 'আরো': 'more',
  // Products
  'মোট প্রোডাক্ট': 'Total Products', 'স্টক শেষ': 'Out of Stock',
  'নতুন প্রোডাক্ট যোগ করুন': 'Add New Product', 'প্রোডাক্ট এডিট করুন': 'Edit Product',
  'প্রোডাক্টের টাইটেল': 'Product Title', 'প্রোডাক্টের নাম': 'Product Name',
  'সাবটাইটেল': 'Subtitle', 'অফার দাম': 'Offer Price', 'রেগুলার দাম': 'Regular Price',
  'রেগুলার মূল্য': 'Regular Price', 'স্টক': 'Stock', 'প্রোডাক্টের ছবি': 'Product Images',
  'ভ্যারিয়েশন (সাইজ / রঙ ইত্যাদি)': 'Variations (size / color etc.)',
  'কুইক এডিট': 'Quick Edit', 'নাম বা সাবটাইটেল দিয়ে খুঁজুন…': 'Search by name or subtitle…',
  'এখনো কোনো প্রোডাক্ট যোগ করা হয়নি।': 'No products added yet.',
  'প্রোডাক্ট পাওয়া যায়নি': 'Product not found', 'মূল ছবি': 'Main image',
  'ছবি আপলোড করুন': 'Upload Image', 'মিডিয়া থেকে বাছুন': 'Choose from Media',
  'আপলোড হচ্ছে…': 'Uploading…', 'গ্রুপের নাম (যেমন: সাইজ)': 'Group name (e.g. Size)',
  'অপশন (যেমন: L)': 'Option (e.g. L)', 'দামের পার্থক্য': 'Price difference',
  'গ্রুপ মুছুন': 'Delete group', 'সাজানোর ক্রম': 'Sort order',
  // Pages / editor
  'নতুন ল্যান্ডিং পেজ': 'New Landing Page', 'পেজসমূহ': 'Pages',
  'পেজের টাইটেল': 'Page Title', 'পেজ এডিটর': 'Page Editor',
  'পেজ প্রিভিউ': 'Page Preview', 'লাইভ প্রিভিউ': 'Live Preview',
  'টেমপ্লেট': 'Template', 'টেমপ্লেট বাছুন': 'Choose a Template',
  'টেমপ্লেট সিলেক্ট করুন': 'Select a Template', 'সেকশন': 'Sections',
  'সেকশন যোগ করুন': 'Add Section', 'ডেলিভারি': 'Delivery', 'ডোমেইন': 'Domain',
  'কাস্টম ডোমেইন': 'Custom Domain', 'ডোমেইন যোগ করুন': 'Add Domain',
  'ডোমেইন সরান': 'Remove Domain', 'ফ্রি সাবডোমেইন লিংক': 'Free Subdomain Link',
  'পেজে সংযুক্ত প্রোডাক্ট': 'Products Attached to Page',
  'প্রোডাক্ট সংযুক্ত করুন': 'Attach Product', 'প্রোডাক্ট বাছুন': 'Choose Product',
  'পেজের ফন্ট': 'Page Font', 'অর্ডার বাটনের স্টাইল': 'Order Button Style',
  'বাটনের অ্যানিমেশন': 'Button Animation', 'সেভ হয়নি এমন বদল আছে': 'Unsaved changes',
  'সব বদল সেভ আছে': 'All changes saved', 'উপরে নিন': 'Move up', 'নিচে নিন': 'Move down',
  'টেনে সরান': 'Drag to move', 'সরান': 'Remove', 'হিরো': 'Hero',
  'গ্যালারি': 'Gallery', 'রিভিউ': 'Reviews', 'রিভিউসমূহ': 'Reviews',
  'প্রশ্নোত্তরসমূহ': 'FAQs', 'অফার / কাউন্টডাউন': 'Offer / Countdown',
  'অর্ডার ফর্ম': 'Order Form', 'কাস্টম কোড বক্স (HTML/CSS/JS)': 'Custom Code Box (HTML/CSS/JS)',
  'ধাপ': 'Step', 'টাইটেল বাকি আছে': 'Title needed', 'প্রোডাক্ট ছাড়া': 'No product',
  'প্রোডাক্ট অ্যাটাচ করুন (ঐচ্ছিক)': 'Attach a Product (optional)',
  'লিংকের নাম — ইংরেজিতে লিখুন (যেমন: hijab)': 'Link name — in English (e.g. hijab)',
  // Phase 29 — page settings + editor Publish
  'পেজ সেটিংস': 'Page Settings', 'ডেলিভারি চার্জ': 'Delivery Charge',
  'চেকআউট ফর্ম': 'Checkout Form', 'চেকআউট ফর্মের ফিল্ড': 'Checkout Form Fields',
  'ফিল্ডের টাইটেল': 'Field Title', 'নতুন ফিল্ড যোগ করুন': 'Add New Field',
  'আবশ্যক': 'Required', 'চালু': 'On', 'ডিফল্ট': 'Default',
  'জেনারেল': 'General', 'Publish করুন': 'Publish',
  'Publish হচ্ছে…': 'Publishing…', 'সব বদল Publish আছে': 'All changes published',
  'লিংক (URL) — ঐচ্ছিক': 'Link (URL) — optional',
  'ফন্ট সাইজ — ডেস্কটপ': 'Font Size — Desktop',
  'ফন্ট সাইজ — মোবাইল': 'Font Size — Mobile',
  'মার্জিন': 'Margin', 'প্যাডিং': 'Padding',
  'URL ও টাইটেল': 'URL & Title', 'লিংকের নাম (slug)': 'Link name (slug)',
  'কাস্টমার কয়টি প্রোডাক্ট বাছতে পারবে?': 'How many products can the customer pick?',
  'একাধিক প্রোডাক্ট একসাথে বাছতে পারবে': 'Can pick multiple products together',
  'শুধু একটি প্রোডাক্ট বাছতে পারবে': 'Can pick only one product',
  'ভ্যারিয়েশন দেখান (সাইজ/রঙ ইত্যাদি)': 'Show variations (size/color etc.)',
  'পেজের টাইটেল / শপের নাম': 'Page Title / Shop Name',
  // Media
  'মিডিয়া লাইব্রেরি': 'Media Library', 'নতুন আপলোড': 'Upload',
  'এখনো কোনো ছবি আপলোড হয়নি।': 'No images uploaded yet.',
  'বাছাই করা ছবি মুছুন': 'Delete selected', 'বাছাই': 'Select',
  'ছবির লিংক (URL)': 'Image link (URL)', 'লিংক যোগ করুন': 'Add Link',
  // Incomplete / blocker
  'ইনকমপ্লিট অর্ডার': 'Incomplete Orders', 'সম্ভাব্য মূল্য': 'Potential Value',
  'পুনরুদ্ধার করুন': 'Restore', 'বাদ দিন': 'Discard',
  'এই তালিকায় কোনো লিড নেই।': 'No leads in this list.',
  'অর্ডার প্রোটেকশন': 'Order Protection', 'প্রোটেকশন চালু রাখুন': 'Enable protection',
  'কুলডাউন সময়': 'Cooldown Period', 'ঘণ্টা': 'hours', 'মিনিট': 'minutes',
  'সেকেন্ড': 'seconds', 'সঠিক নম্বর': 'Valid number',
  // Wallet
  'ওয়ালেটে টাকা জমা দিন': 'Deposit to Wallet', 'ব্যালেন্স': 'Balance',
  'ডিপোজিট': 'Deposit', 'ডিপোজিট রিকোয়েস্ট': 'Deposit Request',
  'টাকা জমা দিন (বিকাশ/নগদ)': 'Deposit (bKash/Nagad)', 'মাধ্যম': 'Method',
  'বিকাশ': 'bKash', 'নগদ': 'Nagad', 'পরিমাণ (টাকা)': 'Amount (BDT)',
  'লেনদেনের ইতিহাস': 'Transaction History', 'ডিপোজিট রিকোয়েস্ট পাঠান': 'Submit Deposit',
  'এখনো কোনো লেনদেন হয়নি।': 'No transactions yet.', 'সমন্বয়': 'Adjustment',
  // Settings
  'শপের নাম': 'Shop Name', 'সাইট সেটিংস (টাইটেল ও ফেভিকন)': 'Site Settings (Title & Favicon)',
  'সাইটের টাইটেল': 'Site Title', 'ফেভিকন (ট্যাবের ছোট্ট আইকন)': 'Favicon',
  'ফেভিকন বদলান': 'Change Favicon', 'ফেভিকন সরান': 'Remove Favicon',
  'মিডিয়া থেকে ফেভিকন বাছুন': 'Choose Favicon from Media',
  'মেনু থিম': 'Menu Theme', 'কালো': 'Black', 'সাদা': 'White', 'হালকা': 'Light', 'ডার্ক': 'Dark',
  'ভাষা': 'Language', 'বাংলা': 'Bangla', 'সেটিংস খুলুন': 'Open Settings',
  'ইনকমপ্লিট অর্ডার (অসম্পূর্ণ অর্ডার রিকভারি)': 'Incomplete Orders (Recovery)',
  // Marketing / courier tabs
  'ফেসবুক পিক্সেল আইডি': 'Facebook Pixel ID',
  'Facebook Pixel চালু করুন': 'Enable Facebook Pixel',
  'Google Tag Manager চালু করুন': 'Enable Google Tag Manager',
  'TikTok Pixel চালু করুন': 'Enable TikTok Pixel',
  'ডোমেইন ভেরিফিকেশন (Meta)': 'Domain Verification (Meta)',
  'Purchase ইভেন্ট কখন যাবে?': 'When should the Purchase event fire?',
  'অর্ডার হলেই': 'On Order', 'শুধু কনফার্ম হলে': 'Only When Confirmed',
  'ব্রাউজার + সার্ভার': 'Browser + Server',
  'সার্ভার থেকে, কনফার্মের পর': 'From server, after confirmation',
  'টেস্ট ইভেন্ট কোড': 'Test Event Code', 'টেস্ট ইভেন্ট পাঠান': 'Send Test Event',
  'Data Layer অপশন': 'Data Layer Options', 'মার্কেটিং ট্যাব': 'Marketing tabs',
  'কুরিয়ার ট্যাব': 'Courier tabs', 'এই কুরিয়ার চালু করুন': 'Enable this courier',
  'চালু আছে — অর্ডার পাঠানো যাবে': 'Enabled — ready to send orders',
  'চালু, সেটআপ বাকি': 'Enabled, setup incomplete',
  'ডিফল্ট কুরিয়ার': 'Default Courier',
  'অটো (প্রথম চালু কুরিয়ার)': 'Auto (first enabled courier)',
  'কনফার্ম হলেই অটো কুরিয়ারে পাঠান': 'Auto-send to courier on confirm',
  'কুরিয়ার নোট (সব কুরিয়ারের জন্যই)': 'Courier Note (all couriers)',
  'ডেলিভারি এরিয়া ID (ডিফল্ট)': 'Delivery Area ID (default)',
  'ডেলিভারি এরিয়ার নাম (ডিফল্ট)': 'Delivery Area Name (default)',
  'Pathao ডিফল্ট সিটি আইডি': 'Pathao Default City ID',
  'Pathao ডিফল্ট জোন আইডি': 'Pathao Default Zone ID',
  'Pathao ডিফল্ট এরিয়া আইডি': 'Pathao Default Area ID',
  'আগে কুরিয়ার চালু করুন': 'Enable a courier first',
  'কোড': 'code', 'দেখুন': 'View',
  'WordPress-এর মতো — কাস্টমার আপনার পেজ খুললে ব্রাউজারের ট্যাবে এই টাইটেল আর ছোট্ট আইকন (ফেভিকন) দেখাবে। সব পেজেই প্রযোজ্য হবে।': 'Like WordPress — visitors see this title and small icon (favicon) in the browser tab. Applies to all pages.',
  'খালি রাখলে প্রতিটি পেজের নিজের টাইটেলই ট্যাবে দেখাবে।': 'Leave empty to use each page\'s own title in the tab.',
  'বর্গাকার (square) ছবি ভালো দেখাবে — যেমন আপনার লোগো। নতুন ছবি আপলোডও করা যাবে মিডিয়া পিকার থেকেই।': 'A square image looks best — e.g. your logo. You can also upload from the media picker.',
  'কালো মেনুই ডিফল্ট। সাদা বাছলে শুধু বামপাশের মেনু প্যানেলটাই সাদা হবে — বাকি স্ক্রিন আগের মতোই থাকবে। পছন্দটি আপনার অ্যাকাউন্টে সেভ থাকবে।': 'Black menu is the default. White only lightens the left menu panel — the rest stays as it is. Saved to your account.',
  'কুরিয়ার, পিক্সেল আর ফেক অর্ডার ব্লকারের সেটিংস এখন নিজ নিজ পেজে সরিয়ে নেওয়া হয়েছে — নিচের কার্ড থেকে সরাসরি সেই পেজে যান।': 'Courier, pixel and fake-order-blocker settings now live on their own pages — open them from the cards below.',
};

const ENTRIES = Object.entries(BN_EN)
  .filter(([bn]) => bn.length > 1)
  .sort((a, b) => b[0].length - a[0].length);

// Translate one UI text node. Bangla mode returns the text untouched
// (default behaviour is byte-identical to before Phase 24).
export function translateDashboardText(text, lang) {
  if (lang !== 'en' || !text || !/[\u0980-\u09FF]/.test(text)) return text;
  let out = String(text).replace(/\s+/g, ' ');
  for (const [bn, en] of ENTRIES) {
    if (out.includes(bn)) out = out.split(bn).join(en);
  }
  out = toEnglishDigits(out);
  // Tidy spacing left by removed counters (e.g. "5টি" -> "5").
  return out.replace(/\s{2,}/g, ' ').replace(/\s+([.,:;!?%])/g, '$1');
}
