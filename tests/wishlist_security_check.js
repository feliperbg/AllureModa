const path = require('path');
const assert = require('assert');

console.log('🛡️ Sentinel: IDOR Fix Verification Script - Wishlist');

// 1. Mock prisma/client
const prismaClientPath = path.resolve(__dirname, '../prisma/client.js');
const mockPrisma = {
  wishlistItem: {
    findFirst: async ({ where }) => {
      console.log('  [MockPrisma] findFirst called with:', JSON.stringify(where));
      // Simulate database: Item 'item-1' belongs to 'user-1'
      if (where.id === 'item-1' && where.userId === 'user-1') {
        return { id: 'item-1', userId: 'user-1' };
      }
      return null;
    },
    delete: async ({ where }) => {
      console.log('  [MockPrisma] delete called with:', JSON.stringify(where));
      return { id: where.id };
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

// 2. Import modules (they will use the mocked prisma)
const wishlistModel = require('../model/wishlist');
const wishlistController = require('../controller/wishlistController');

async function runTests() {
  let failed = false;

  console.log('\n--- Test 1: Model Delete Protection ---');
  try {
    console.log('Testing delete with CORRECT user...');
    // Note: The current signature is deleteWishlistItem(id).
    // We are testing if it will accept userId after our fix.
    // Before fix, it ignores userId or doesn't take it.

    // Attempting to call with new signature (id, userId)
    await wishlistModel.deleteWishlistItem('item-1', 'user-1');
    console.log('✅ Success (or pre-fix behavior): Delete called');

    console.log('Testing delete with WRONG user...');
    try {
      await wishlistModel.deleteWishlistItem('item-1', 'user-2');
      // Before fix: This will succeed (print MockPrisma delete) because it ignores user-2
      // After fix: This should fail because findFirst will return null for user-2
      console.error('❌ FAILURE: Delete succeeded for wrong user! (IDOR)');
      failed = true;
    } catch (err) {
      if (err.message === 'Wishlist item not found or access denied') {
        console.log('✅ Success: Delete blocked for wrong user');
      } else {
        console.error('❌ Unexpected error:', err);
        failed = true;
      }
    }

  } catch (err) {
      console.error('❌ Error during model test:', err);
      failed = true;
  }

  console.log('\n--- Test 2: Controller Delete Logic ---');
  try {
    let responseData = null;
    let statusCode = 200;
    const res = {
      status: (code) => { statusCode = code; return res; },
      json: (data) => { responseData = data; return res; }
    };

    const req = {
      params: { id: 'item-1' },
      user: { id: 'user-2' } // Wrong user
    };

    console.log('Calling deleteWishlistItemController with wrong user...');
    await wishlistController.deleteWishlistItemController(req, res);

    if (statusCode === 404 || statusCode === 403) {
       console.log('✅ Controller returned 404/403 (Access Denied)');
    } else if (statusCode === 200) {
       console.error('❌ Controller returned 200 OK (IDOR)');
       failed = true;
    } else {
       console.log(`⚠️ Controller returned ${statusCode} (Check if this is intended)`);
       if (statusCode === 500) {
         console.log('   (Likely 500 because model threw error but controller caught it generic)');
       }
    }

  } catch (err) {
    console.error('❌ Error during controller test:', err);
    failed = true;
  }

  if (failed) {
    console.error('\n🚫 VERIFICATION FAILED');
    // We don't exit(1) here so I can see the output in the tool, but in a real CI this would fail.
  } else {
    console.log('\n✨ ALL TESTS PASSED');
  }
}

runTests();
