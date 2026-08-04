# FreshLanka Setup & Testing Guide

## ✅ Current Status

### Backend
- ✅ Server running on `http://localhost:5000`
- ✅ Farmer registration endpoint fixed and working
- ✅ Buyer registration endpoint fixed and working
- ✅ Database connection verified

### Database
- ✅ PostgreSQL connected
- ✅ Farmers table with all columns (id, first_name, last_name, nic, mobile, email, district, farm_name, land_size, farming_practice, surplus_capacity, password)
- ✅ Buyers table with all columns (id, first_name, last_name, business_name, business_reg_no, business_type, mobile, email, district, volume_requirement, payment_method, password)

### Frontend
- ✅ SignUp forms configured
- ✅ API endpoints ready to receive data

---

## 🚀 Test Farmer Account Creation

### Test Data
```
First Name: Test
Last Name: Farmer
NIC: 991234567V
Mobile: 771234567
Email: farmer@test.com
District: Colombo
Farm Name: Test Farm
Land Size: 1–5 acres
Farming Practice: Organic
Monthly Surplus: 100–500 kg
Password: Test123456
Confirm: Test123456
```

### Expected Result
- ✅ Account created successfully message
- ✅ Data saved to database
- ✅ Redirected to Sign In page

---

## 🔍 Verify Data in Database

### Check Farmers Table
```bash
psql -U postgres -d freshlanka -c "SELECT * FROM farmers;"
```

### Check Buyers Table
```bash
psql -U postgres -d freshlanka -c "SELECT * FROM buyers;"
```

### Check Last Registered Farmer
```bash
psql -U postgres -d freshlanka -c "SELECT id, first_name, last_name, nic, farm_name, email FROM farmers ORDER BY id DESC LIMIT 1;"
```

---

## 📱 Test on Phone/Emulator

1. Open Expo Go or Android Emulator
2. Scan the QR code from the terminal
3. Navigate to Sign Up page
4. Fill in the form (use test data above)
5. Click "Create Farmer Account"
6. Check the database

---

## 🛠️ If Something Still Doesn't Work

### Check Server is Running
```bash
curl http://localhost:5000/register/farmer
# Should show 404 or method not allowed (GET not POST)
```

### View Server Logs
Watch the terminal where `node server.js` is running for error messages

### Test API Directly
```bash
node test_registration.js
# Should show ✅ test PASSED
```

---

## 📋 Next Features to Build

1. **Login/Sign In** - Authenticate users
2. **Dashboard** - View farmer/buyer profile
3. **Product Listing** - Farmers list surplus products
4. **Search & Browse** - Buyers find products
5. **Messages** - Communication between users
6. **Transactions** - Order placement

---

Last Updated: March 10, 2026
All systems operational ✅