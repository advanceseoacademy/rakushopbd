/**
 * RakuShopBD — cart / checkout / thank-you configuration (v1, 2026-12-14).
 * Everything the owner may want to change lives here (or in site_settings, which wins).
 */
window.RAKU_CHECKOUT_CONFIG = Object.assign(
  {
    // >>> OWNER TO FILL: bKash / Nagad / Rocket merchant (Send Money) number, e.g. '01XXXXXXXXX'.
    // Leave '' until decided; checkout then shows "নম্বর শিগগির যোগ হবে" for wallet payments.
    // Override without a code change: site_settings key `payment_merchant_number`.
    merchantNumber: '',
    // Per-wallet numbers (optional). Empty = use merchantNumber.
    merchantNumbers: { bkash: '', nagad: '', rocket: '' },
    // Payment method selected when checkout opens (owner decision 2026-12-14: COD first).
    defaultPaymentMethod: 'cod',
    // WhatsApp = header number +880 1339-411587 (international format, no '+').
    whatsappNumber: '8801339411587',
    messengerUrl: 'https://m.me/rakushopbd',
    // Low-stock line on the cart shows only when real stock <= this value.
    lowStockThreshold: 2,
    // Sign-up bonus shown in copy (actual credit = site_settings reward_points_registration).
    signupBonusPoints: 100,
    // District dropdown. "Inside Dhaka" fee is decided on the SERVER by site_settings
    // `delivery_inside_districts` (default "Dhaka"); keep both in sync if you change it.
    districts: [
      ['Dhaka', 'ঢাকা (ঢাকা সিটি ও ঢাকা জেলা)'],
      ['Gazipur', 'গাজীপুর'], ['Narayanganj', 'নারায়ণগঞ্জ'], ['Chattogram', 'চট্টগ্রাম'], ['Sylhet', 'সিলেট'],
      ['Rajshahi', 'রাজশাহী'], ['Khulna', 'খুলনা'], ['Barishal', 'বরিশাল'], ['Rangpur', 'রংপুর'], ['Mymensingh', 'ময়মনসিংহ'],
      ['Bagerhat', 'বাগেরহাট'], ['Bandarban', 'বান্দরবান'], ['Barguna', 'বরগুনা'], ['Bhola', 'ভোলা'], ['Bogura', 'বগুড়া'],
      ['Brahmanbaria', 'ব্রাহ্মণবাড়িয়া'], ['Chandpur', 'চাঁদপুর'], ['Chapainawabganj', 'চাঁপাইনবাবগঞ্জ'], ['Chuadanga', 'চুয়াডাঙ্গা'],
      ["Cox's Bazar", 'কক্সবাজার'], ['Cumilla', 'কুমিল্লা'], ['Dinajpur', 'দিনাজপুর'], ['Faridpur', 'ফরিদপুর'], ['Feni', 'ফেনী'],
      ['Gaibandha', 'গাইবান্ধা'], ['Gopalganj', 'গোপালগঞ্জ'], ['Habiganj', 'হবিগঞ্জ'], ['Jamalpur', 'জামালপুর'], ['Jashore', 'যশোর'],
      ['Jhalokathi', 'ঝালকাঠি'], ['Jhenaidah', 'ঝিনাইদহ'], ['Joypurhat', 'জয়পুরহাট'], ['Khagrachhari', 'খাগড়াছড়ি'],
      ['Kishoreganj', 'কিশোরগঞ্জ'], ['Kurigram', 'কুড়িগ্রাম'], ['Kushtia', 'কুষ্টিয়া'], ['Lakshmipur', 'লক্ষ্মীপুর'],
      ['Lalmonirhat', 'লালমনিরহাট'], ['Madaripur', 'মাদারীপুর'], ['Magura', 'মাগুরা'], ['Manikganj', 'মানিকগঞ্জ'],
      ['Meherpur', 'মেহেরপুর'], ['Moulvibazar', 'মৌলভীবাজার'], ['Munshiganj', 'মুন্সিগঞ্জ'], ['Naogaon', 'নওগাঁ'],
      ['Narail', 'নড়াইল'], ['Narsingdi', 'নরসিংদী'], ['Natore', 'নাটোর'], ['Netrokona', 'নেত্রকোণা'], ['Nilphamari', 'নীলফামারী'],
      ['Noakhali', 'নোয়াখালী'], ['Pabna', 'পাবনা'], ['Panchagarh', 'পঞ্চগড়'], ['Patuakhali', 'পটুয়াখালী'], ['Pirojpur', 'পিরোজপুর'],
      ['Rajbari', 'রাজবাড়ী'], ['Rangamati', 'রাঙ্গামাটি'], ['Satkhira', 'সাতক্ষীরা'], ['Shariatpur', 'শরীয়তপুর'],
      ['Sherpur', 'শেরপুর'], ['Sirajganj', 'সিরাজগঞ্জ'], ['Sunamganj', 'সুনামগঞ্জ'], ['Tangail', 'টাঙ্গাইল'], ['Thakurgaon', 'ঠাকুরগাঁও'],
    ],
  },
  window.RAKU_CHECKOUT_CONFIG || {}
);
