// test-login.js - Simple test for login endpoints

const axios = require('axios');

async function testLogin() {
  const baseUrl = 'http://localhost:5000';

  console.log('Testing login endpoints...');

  // Test farmer login with invalid credentials
  try {
    const farmerResponse = await axios.post(`${baseUrl}/login/farmer`, {
      email: 'test@example.com',
      password: 'wrongpassword'
    });
    console.log('Farmer login test:', farmerResponse.data);
  } catch (error) {
    console.log('Farmer login test error:', error.response?.data || error.message);
  }

  // Test buyer login with invalid credentials
  try {
    const buyerResponse = await axios.post(`${baseUrl}/login/buyer`, {
      email: 'test@example.com',
      password: 'wrongpassword'
    });
    console.log('Buyer login test:', buyerResponse.data);
  } catch (error) {
    console.log('Buyer login test error:', error.response?.data || error.message);
  }
}

testLogin();