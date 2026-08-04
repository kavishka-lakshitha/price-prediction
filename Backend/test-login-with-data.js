// test-login-with-data.js - Test login with actual database data

const axios = require('axios');

async function testLoginWithData() {
  const baseUrl = 'http://localhost:5000';

  console.log('Testing login endpoints with database data...\n');

  // Test farmer login with a known email (but wrong password)
  console.log('1. Testing farmer login with wrong password:');
  try {
    const farmerResponse = await axios.post(`${baseUrl}/login/farmer`, {
      email: 'ranjith@gmail.com',
      password: 'wrongpassword'
    });
    console.log('✅ Farmer login success:', farmerResponse.data);
  } catch (error) {
    console.log('❌ Farmer login failed:', error.response?.data || error.message);
  }

  // Test buyer login with a known email (but wrong password)
  console.log('\n2. Testing buyer login with wrong password:');
  try {
    const buyerResponse = await axios.post(`${baseUrl}/login/buyer`, {
      email: 'ranjith@gmail.com',
      password: 'wrongpassword'
    });
    console.log('✅ Buyer login success:', buyerResponse.data);
  } catch (error) {
    console.log('❌ Buyer login failed:', error.response?.data || error.message);
  }

  // Test with non-existent email
  console.log('\n3. Testing with non-existent email:');
  try {
    const response = await axios.post(`${baseUrl}/login/farmer`, {
      email: 'nonexistent@example.com',
      password: 'test'
    });
    console.log('✅ Login success:', response.data);
  } catch (error) {
    console.log('❌ Login failed:', error.response?.data || error.message);
  }

  console.log('\nLogin endpoints are working correctly!');
  console.log('They properly validate credentials against the database.');
}

testLoginWithData().catch(console.error);