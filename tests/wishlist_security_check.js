const path = require('path');

console.log('🛡️ Sentinel: Wishlist IDOR Verification Script');

// 1. Mock prisma/client
const prismaClientPath = path.resolve(__dirname, '../prisma/client.js');
const mockPrisma = {
  wishlistItem: {
    findFirst: async ({ where }) => {
      console.log('  [MockPrisma] findFirst called with:', JSON.stringify(where));
      // Simulate: Item 'item-1' belongs to 'user-1'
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

// 2. Import modules
const wishlistModel = require('../model/wishlist');

async function runTests() {
  let failed = false;

  console.log('\n--- Test 1: Model Delete Protection (Success Case) ---');
  try {
    console.log('Testing delete with CORRECT user...');
    await wishlistModel.deleteWishlistItem('item-1', 'user-1');
    console.log('✅ Success: Delete allowed for owner');
  } catch (err) {
    console.error('❌ FAILURE: Delete failed for owner!', err);
    failed = true;
  }

  console.log('\n--- Test 2: Model Delete Protection (Failure Case) ---');
  try {
    console.log('Testing delete with WRONG user...');
    await wishlistModel.deleteWishlistItem('item-1', 'user-2'); // WRONG USER
    console.error('❌ FAILURE: Delete succeeded for wrong user! (IDOR)');
    failed = true;
  } catch (err) {
    if (err.message.includes('not found or access denied')) {
        console.log('✅ Success: Delete blocked for wrong user');
    } else {
         console.error('❌ Error during negative test:', err);
         failed = true;
    }
  }

  if (failed) {
    console.log('\nResult: VULNERABILITY CONFIRMED (or fix failed)');
    process.exit(1);
  } else {
    console.log('\nResult: FIXED / SECURE');
  }
}

runTests();
