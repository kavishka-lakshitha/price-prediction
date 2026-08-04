// Test script to verify farmer registration endpoint
const http = require('http');

const farmerData = {
  firstName: "Test",
  lastName: "Farmer",
  nic: "991234567V",
  phone: "771234567",
  email: "farmer@test.com",
  district: "Colombo",
  farmName: "Test Farm",
  landSize: "1–5 acres",
  practice: "Organic",
  surplus: "100–500 kg",
  password: "Test123456"
};

const postData = JSON.stringify(farmerData);

const options = {
  hostname: 'localhost',
  port: 5000,
  path: '/register/farmer',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
};

const req = http.request(options, (res) => {
  let data = '';
  
  res.on('data', (chunk) => {
    data += chunk;
  });
  
  res.on('end', () => {
    console.log('Status:', res.statusCode);
    console.log('Response:', data);
    if (res.statusCode === 200) {
      console.log('✅ Farmer registration test PASSED');
    } else {
      console.log('❌ Farmer registration test FAILED');
    }
  });
});

req.on('error', (error) => {
  console.error('Error:', error.message);
});

req.write(postData);
req.end();
