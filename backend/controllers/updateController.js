import { ObjectId } from 'mongodb';
import Transaction from '../models/Transaction.js';
import CategoryCorrection from '../models/CategoryCorrection.js';
import { CATEGORY_SET } from '../constants/categories.js';

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export const updateCategory = async (req, res) => {
  try {
    const { category } = req.body;

    if (!OBJECT_ID_PATTERN.test(req.params.id)) {
      return res.status(400).json({ code: 400, error: 'Invalid transaction ID' });
    }

    if (!CATEGORY_SET.has(category)) {
      return res.status(400).json({ code: 400, error: 'Invalid category' });
    }

    const transactionsCollection = Transaction.getCollection();

    const transaction = await transactionsCollection.findOneAndUpdate(
      { _id: new ObjectId(req.params.id), user: new ObjectId(req.user._id) },
      {
        $set: {
          category,
          confidence: 100,
          needsReview: false,
          categorizationSource: 'user_correction',
          updatedAt: new Date(),
        },
      },
      { returnDocument: 'after' }
    );

    if (!transaction) {
      return res.status(404).json({ code: 404, error: 'Transaction not found' });
    }

    try {
      await CategoryCorrection.save(req.user._id, transaction.description, category);
    } catch (correctionError) {
      // The transaction itself was updated successfully; a failed correction
      // write should not make the user think the category change was lost.
      console.error('Failed to save category correction:', correctionError.message);
    }

    res.status(200).json({ code: 200, ...transaction });
  } catch (error) {
    console.error('Failed to update transaction category:', error.message);
    res.status(500).json({ code: 500, error: 'Failed to update category' });
  }
};
