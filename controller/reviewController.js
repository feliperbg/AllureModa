
const { createReview, findAllReviewsByProductId } = require('../model/review');

const createReviewController = async (req, res) => {
  try {
    // 🛡️ Sentinel Security Fix: Mass Assignment Prevention
    // Explicitly destructure allowed fields to prevent users from injecting
    // sensitive fields like 'userId' (impersonation risk).
    const { productId, rating, comment } = req.body;

    if (!productId || !rating) {
      return res.status(400).json({ message: 'ProductId and rating are required.' });
    }

    const data = {
      productId,
      rating: parseInt(rating),
      comment,
      userId: req.user.id // Force userId from authenticated session
    };

    const review = await createReview(data);
    res.status(201).json(review);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const findAllReviewsByProductIdController = async (req, res) => {
  try {
    const reviews = await findAllReviewsByProductId(req.params.productId);
    res.status(200).json(reviews);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createReviewController,
  findAllReviewsByProductIdController,
};
