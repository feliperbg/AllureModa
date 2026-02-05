# Sentinel Journal

## 2024-05-23 - IDOR in Order Management
**Vulnerability:** IDOR (Insecure Direct Object Reference) in `findAllOrders` and `findOrderById`.
**Learning:** `model/order.js` methods were designed to fetch all data without filtering by user, and the controller was blindly calling them even though the route was protected. The `protectRoute` middleware authenticates the user but does not automatically scope data access.
**Prevention:** Always pass `req.user.id` to data access layers for user-specific resources. Use `findFirst` with `{ id, userId }` instead of `findUnique` when enforcing ownership.

## 2024-05-24 - IDOR in Address Management
**Vulnerability:** IDOR in `updateAddress` and `deleteAddress` allowed unauthorized modification of addresses.
**Learning:** Model functions `update` and `delete` relied solely on ID, allowing bypass if the controller failed to verify ownership.
**Prevention:** Modified model signatures to require `userId` and implemented `findFirst` check before mutation.

## 2024-05-25 - Mass Assignment in Review Creation
**Vulnerability:** `createReviewController` passed `req.body` directly to the Prisma model, allowing attackers to inject `userId` and create reviews on behalf of other users.
**Learning:** Prisma models do not automatically strip extra fields if they match the schema. Middleware `protectRoute` populates `req.user`, but it's the controller's responsibility to use it.
**Prevention:** Always destructure specific allowed fields from `req.body` in controllers and explicitly overwrite sensitive fields (like `userId`) with trusted values (e.g., `req.user.id`).
