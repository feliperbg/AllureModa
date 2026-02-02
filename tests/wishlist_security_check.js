const path = require('path');
const assert = require('assert');

console.log('🛡️ Sentinel: Wishlist IDOR Check');

// 1. Mock prisma/client
const prismaClientPath = path.resolve(__dirname, '../prisma/client.js');
const mockPrisma = {
  wishlistItem: {
    findFirst: async ({ where }) => {
      // Simulate database: Item 'item-1' belongs to 'user-1'
      if (where.id === 'item-1' && where.userId === 'user-1') {
        return { id: 'item-1', userId: 'user-1', productId: 'prod-1' };
      }
      return null;
    },
    delete: async ({ where }) => {
      console.log('  [MockPrisma] delete called with:', JSON.stringify(where));
      // In the fixed code, delete is called only after findFirst confirms existence.
      // But verify that findFirst was called (we can't easily spy without more complex mock, but logic flow proves it)
      if (where.id === 'item-1') {
          return { id: 'item-1', userId: 'user-1' };
      }
      throw new Error('Record to delete does not exist.');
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
const wishlistModel = require('../model/wishlist');
const wishlistController = require('../controller/wishlistController');

async function runTests() {
  let failed = false;

  console.log('\n--- Test 1: Model Delete Protection ---');
  try {
    console.log('Testing delete with CORRECT user...');
    await wishlistModel.deleteWishlistItem('item-1', 'user-1');
    console.log('✅ Success: Delete allowed for owner');

    console.log('Testing delete with WRONG user...');
    try {
      await wishlistModel.deleteWishlistItem('item-1', 'user-2');
      console.error('❌ FAILURE: Delete succeeded for wrong user! (IDOR)');
      failed = true;
    } catch (err) {
      if (err.message.includes('Wishlist item not found or access denied')) {
          console.log('✅ Success: Delete blocked for wrong user');
      } else {
          console.log('❌ Unexpected Error:', err.message);
          failed = true;
      }
    }
  } catch (err) {
    console.error('❌ Error during model test:', err);
    failed = true;
  }

  console.log('\n--- Test 2: Controller Response ---');
  try {
      // Mock req, res
      let statusCode;
      let jsonBody;
      const res = {
          status: (code) => { statusCode = code; return res; },
          json: (body) => { jsonBody = body; return res; }
      };

      // Case A: Success
      console.log('Testing controller with CORRECT user...');
      const reqSuccess = { params: { id: 'item-1' }, user: { id: 'user-1' } };
      await wishlistController.deleteWishlistItemController(reqSuccess, res);
      if (statusCode === 200) {
          console.log('✅ Controller returned 200 OK for owner');
      } else {
          console.error(`❌ Controller returned ${statusCode} for owner`);
          failed = true;
      }

      // Case B: Fail (IDOR attempt)
      console.log('Testing controller with WRONG user...');
      const reqFail = { params: { id: 'item-1' }, user: { id: 'user-2' } };
      await wishlistController.deleteWishlistItemController(reqFail, res);
      if (statusCode === 404) {
          console.log('✅ Controller returned 404 Not Found for attacker');
      } else {
          console.error(`❌ Controller returned ${statusCode} for attacker (expected 404)`);
          failed = true;
      }

  } catch (err) {
      console.error('❌ Error during controller test:', err);
      failed = true;
  }

  if (failed) {
      console.log('\n🚫 VULNERABILITY or REGRESSION DETECTED');
      process.exit(1);
  } else {
      console.log('\n✨ ALL TESTS PASSED: IDOR Fixed');
  }
}

runTests();
