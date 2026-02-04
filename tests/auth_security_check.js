const path = require('path');

console.log('🛡️ Sentinel: Auth Security Verification Script');

// Set env vars required
process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

// 1. Mock prisma/client
const prismaClientPath = path.resolve(__dirname, '../prisma/client.js');
const mockPrisma = {
  user: {
    findUnique: async ({ where }) => {
      if (where.email === 'existing@example.com') {
        return { id: 'user-1', email: 'existing@example.com' };
      }
      return null;
    },
    create: async ({ data }) => {
      return { id: 'new-user', ...data, role: 'USER' };
    }
  },
  address: {
    create: async () => {}
  },
  $transaction: async (callback) => {
    return callback(mockPrisma);
  }
};

// Inject mock into require cache
require.cache[prismaClientPath] = {
  id: prismaClientPath,
  filename: prismaClientPath,
  loaded: true,
  exports: { prisma: mockPrisma }
};

// 2. Import controller
// Note: This requires the controller to use '../prisma/client' to pick up the mock!
// If it uses '@prisma/client' directly, this mock won't work until refactor.
const authController = require('../controller/authController');

async function runTests() {
  let failed = false;

  console.log('\n--- Test 1: Weak Password Registration ---');
  try {
    let statusCode = 200;
    let responseData = {};
    const res = {
      status: (code) => { statusCode = code; return res; },
      json: (data) => { responseData = data; return res; },
      cookie: () => {}
    };
    const req = {
      body: {
        firstName: 'Test',
        lastName: 'User',
        email: 'valid@example.com',
        password: '123', // Weak password
        phone: '123',
        cpf: '123'
      }
    };

    await authController.register(req, res);

    if (statusCode === 400) {
      console.log('✅ Success: Weak password rejected');
    } else {
      console.error(`❌ FAILURE: Weak password accepted with status ${statusCode}`);
      failed = true;
    }
  } catch (err) {
    console.error('❌ Error during test:', err);
    failed = true;
  }

  console.log('\n--- Test 2: Invalid Email Registration ---');
  try {
    let statusCode = 200;
    let responseData = {};
    const res = {
      status: (code) => { statusCode = code; return res; },
      json: (data) => { responseData = data; return res; },
      cookie: () => {}
    };
    const req = {
      body: {
        firstName: 'Test',
        lastName: 'User',
        email: 'not-an-email', // Invalid email
        password: 'password123',
        phone: '123',
        cpf: '123'
      }
    };

    await authController.register(req, res);

    if (statusCode === 400) {
      console.log('✅ Success: Invalid email rejected');
    } else {
      console.error(`❌ FAILURE: Invalid email accepted with status ${statusCode}`);
      failed = true;
    }
  } catch (err) {
    console.error('❌ Error during test:', err);
    failed = true;
  }

  console.log('\n--- Test 3: Valid Registration ---');
  try {
    let statusCode = 200;
    let responseData = {};
    const res = {
      status: (code) => { statusCode = code; return res; },
      json: (data) => { responseData = data; return res; },
      cookie: () => {}
    };
    const req = {
      body: {
        firstName: 'Test',
        lastName: 'User',
        email: 'good@example.com',
        password: 'StrongPassword123!',
        phone: '123',
        cpf: '123'
      }
    };

    await authController.register(req, res);

    if (statusCode === 201) {
      console.log('✅ Success: Valid user registered');
    } else {
      console.error(`❌ FAILURE: Valid user failed with status ${statusCode}`);
      console.error('Response:', responseData);
      failed = true;
    }
  } catch (err) {
    console.error('❌ Error during test:', err);
    failed = true;
  }

  if (failed) {
    console.error('\n🚫 VERIFICATION FAILED');
    process.exit(1);
  } else {
    console.log('\n✨ ALL TESTS PASSED');
  }
}

runTests();
