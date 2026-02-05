const path = require('path');
const assert = require('assert');

console.log('🛡️ Sentinel: Review Mass Assignment Check');

// 1. Mock prisma/client
const prismaClientPath = path.resolve(__dirname, '../prisma/client.js');
let capturedData = null;

const mockPrisma = {
  review: {
    create: async ({ data }) => {
      console.log('  [MockPrisma] review.create called with:', JSON.stringify(data));
      capturedData = data;
      return { id: 'review-1', ...data };
    }
  }
};

// Inject mock into require cache
require.cache[prismaClientPath] = {
  id: prismaClientPath,
  filename: prismaClientPath,
  loaded: true,
  exports: { prisma: mockPrisma }
};

// 2. Import modules
const reviewController = require('../controller/reviewController');

async function runTests() {
  console.log('\n--- Test: Attempting to spoof userId in Review creation ---');

  const ATTACKER_ID = 'attacker-user-id';
  const VICTIM_ID = 'victim-user-id';

  // Mock Request and Response
  const req = {
    body: {
      productId: 'prod-123',
      rating: 5,
      comment: 'I am the victim and I love this!',
      userId: VICTIM_ID // <--- The attack payload
    },
    user: {
      id: ATTACKER_ID // <--- The actual authenticated user
    }
  };

  const res = {
    status: (code) => {
      console.log(`  [Response] Status: ${code}`);
      return { json: (d) => console.log(`  [Response] JSON: ${JSON.stringify(d)}`) };
    }
  };

  try {
    await reviewController.createReviewController(req, res);

    if (capturedData.userId === VICTIM_ID) {
      console.error('❌ VULNERABILITY CONFIRMED: Created review with VICTIM_ID!');
      console.error('   Expected userId to be: ' + ATTACKER_ID);
      console.error('   Actual userId was: ' + capturedData.userId);
      process.exit(1); // Fail
    } else if (capturedData.userId === ATTACKER_ID) {
      console.log('✅ SECURE: Created review with ATTACKER_ID (Ignored spoofed userId)');
    } else {
      console.warn('⚠️ Unexpected result: userId was ' + capturedData.userId);
    }

  } catch (err) {
    console.error('❌ Error during test:', err);
    process.exit(1);
  }
}

runTests();
