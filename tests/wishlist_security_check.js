const path = require('path');

console.log('🛡️ Sentinel: Wishlist IDOR Fix Verification Script');

// 1. Mock prisma/client
const prismaClientPath = path.resolve(__dirname, '../prisma/client.js');
const mockPrisma = {
  wishlistItem: {
    findFirst: async ({ where }) => {
      console.log('  [MockPrisma] findFirst called with:', JSON.stringify(where));
      // Simulate database: WishlistItem 'item-1' belongs to 'user-1'
      if (where.id === 'item-1' && where.userId === 'user-1') {
        return { id: 'item-1', userId: 'user-1', productId: 'prod-1' };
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

// 2. Import modules
const wishlistModel = require('../model/wishlist');
const wishlistController = require('../controller/wishlistController');

async function runTests() {
  let failed = false;

  console.log('\n--- Test 1: Model Delete Protection ---');
  try {
    console.log('Testing delete with WRONG user...');
    try {
      await wishlistModel.deleteWishlistItem('item-1', 'user-2');
      console.error('❌ FAILURE: Delete succeeded for wrong user! (IDOR)');
      failed = true;
    } catch (err) {
      if (err.message.includes('not found') || err.message.includes('access denied')) {
        console.log('✅ Success: Delete blocked for wrong user');
      } else {
        console.error('❌ Unexpected error:', err);
        failed = true;
      }
    }

    console.log('\nTesting delete with CORRECT user...');
    try {
        await wishlistModel.deleteWishlistItem('item-1', 'user-1');
        console.log('✅ Success: Delete allowed for owner');
    } catch (err) {
        console.error('❌ FAILURE: Owner could not delete item:', err.message);
        failed = true;
    }

  } catch (err) {
      console.error('❌ Error during test execution:', err);
      failed = true;
  }

  console.log('\n--- Test 2: Controller Error Handling ---');
  try {
    // Mock req and res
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

    console.log('Calling deleteWishlistItemController with WRONG user...');
    await wishlistController.deleteWishlistItemController(req, res);

    if (statusCode === 404) {
      console.log('✅ Controller returned 404 Not Found for unauthorized access');
    } else {
      console.error(`❌ Controller returned status ${statusCode} (Expected 404)`);
      failed = true;
    }

  } catch (err) {
    console.error('❌ Error during controller test:', err);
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
