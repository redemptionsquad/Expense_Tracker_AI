import crypto from 'crypto';
import { ObjectId } from 'mongodb';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import CategoryCorrection from '../models/CategoryCorrection.js';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const hashToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

const publicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  aiEnabled: user.aiEnabled === true,
  notificationsEnabled: user.notificationsEnabled !== false,
  privacyAcceptedAt: user.privacyAcceptedAt || null,
  lastUploadAt: user.lastUploadAt || null,
  hasPushToken: Boolean(user.pushToken),
});

// @desc    Update privacy / AI / notification preferences
// @route   PATCH /api/auth/preferences
export const updatePreferences = async (req, res) => {
  try {
    const updates = { updatedAt: new Date() };

    if (typeof req.body.aiEnabled === 'boolean') {
      updates.aiEnabled = req.body.aiEnabled;
    }
    if (typeof req.body.notificationsEnabled === 'boolean') {
      updates.notificationsEnabled = req.body.notificationsEnabled;
    }
    if (req.body.acceptPrivacy === true) {
      updates.privacyAcceptedAt = new Date();
    }

    const users = User.getCollection();
    const updateResult = await users.updateOne(
      { _id: new ObjectId(req.user._id) },
      { $set: updates },
    );
    if (updateResult.matchedCount === 0) {
      return res.status(404).json({ code: 404, error: 'User not found' });
    }

    const user = await users.findOne(
      { _id: new ObjectId(req.user._id) },
      { projection: { password: 0, resetPasswordToken: 0, resetPasswordExpires: 0 } },
    );

    return res.status(200).json({ code: 200, ...publicUser(user) });
  } catch (error) {
    console.error('Failed to update preferences:', error.message);
    return res.status(500).json({ code: 500, error: 'Failed to update preferences' });
  }
};

// @desc    Register Expo push token for spend reminders
// @route   POST /api/auth/push-token
export const registerPushToken = async (req, res) => {
  try {
    const token = String(req.body.token || '').trim();
    if (!token || token.length < 20 || token.length > 4096) {
      return res.status(400).json({ code: 400, error: 'Invalid push token' });
    }

    const users = User.getCollection();
    await users.updateOne(
      { _id: new ObjectId(req.user._id) },
      {
        $set: {
          pushToken: token,
          pushPlatform: String(req.body.platform || 'unknown').slice(0, 32),
          notificationsEnabled: true,
          pushTokenUpdatedAt: new Date(),
          updatedAt: new Date(),
        },
      },
    );

    return res.status(200).json({ code: 200, message: 'Push token saved', notificationsEnabled: true });
  } catch (error) {
    console.error('Failed to save push token:', error.message);
    return res.status(500).json({ code: 500, error: 'Failed to save push token' });
  }
};

// @desc    Request password reset token
// @route   POST /api/auth/forgot-password
export const forgotPassword = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const users = User.getCollection();
    const user = await users.findOne({ email });

    // Always return the same shape to avoid account enumeration.
    const generic = {
      code: 200,
      message: 'If that email is registered, a password reset link is ready.',
    };

    if (!user) {
      return res.status(200).json(generic);
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    await users.updateOne(
      { _id: user._id },
      {
        $set: {
          resetPasswordToken: hashToken(rawToken),
          resetPasswordExpires: new Date(Date.now() + RESET_TOKEN_TTL_MS),
          updatedAt: new Date(),
        },
      },
    );

    // Without an email provider configured, return the token so the product
    // is usable in self-hosted / local setups. Production deployments should
    // set SMTP and stop returning tokens in the JSON body.
    const response = { ...generic };
    if (process.env.NODE_ENV !== 'production' || process.env.ALLOW_RESET_TOKEN_IN_RESPONSE === 'true') {
      response.resetToken = rawToken;
      response.resetPath = `/reset-password?token=${rawToken}`;
    }

    return res.status(200).json(response);
  } catch (error) {
    console.error('Forgot password failed:', error.message);
    return res.status(500).json({ code: 500, error: 'Failed to start password reset' });
  }
};

// @desc    Reset password with token
// @route   POST /api/auth/reset-password
export const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    const users = User.getCollection();
    const user = await users.findOne({
      resetPasswordToken: hashToken(token),
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ code: 400, error: 'Reset link is invalid or has expired' });
    }

    const hashedPassword = await User.hashPassword(password);
    await users.updateOne(
      { _id: user._id },
      {
        $set: {
          password: hashedPassword,
          updatedAt: new Date(),
        },
        $unset: {
          resetPasswordToken: '',
          resetPasswordExpires: '',
        },
      },
    );

    return res.status(200).json({ code: 200, message: 'Password updated. You can sign in now.' });
  } catch (error) {
    console.error('Reset password failed:', error.message);
    return res.status(500).json({ code: 500, error: 'Failed to reset password' });
  }
};

// @desc    Change password while logged in
// @route   POST /api/auth/change-password
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const users = User.getCollection();
    const user = await users.findOne({ _id: new ObjectId(req.user._id) });

    if (!user) {
      return res.status(404).json({ code: 404, error: 'User not found' });
    }

    const matches = await User.matchPassword(currentPassword, user.password);
    if (!matches) {
      return res.status(401).json({ code: 401, error: 'Current password is incorrect' });
    }

    const hashedPassword = await User.hashPassword(newPassword);
    await users.updateOne(
      { _id: user._id },
      { $set: { password: hashedPassword, updatedAt: new Date() } },
    );

    return res.status(200).json({ code: 200, message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password failed:', error.message);
    return res.status(500).json({ code: 500, error: 'Failed to change password' });
  }
};

// @desc    Export all transactions as CSV
// @route   GET /api/transactions/export
export const exportTransactions = async (req, res) => {
  try {
    const rows = await Transaction.getCollection()
      .find({ user: new ObjectId(req.user._id) })
      .project({ user: 0, uploadBatchId: 0 })
      .sort({ date: -1 })
      .toArray();

    const escapeCsv = (value) => {
      const text = String(value ?? '');
      if (/[",\n]/.test(text)) {
        return `"${text.replace(/"/g, '""')}"`;
      }
      return text;
    };

    const header = ['Date', 'Description', 'Amount', 'Category', 'Type', 'Bank', 'Confidence'];
    const lines = [header.join(',')];

    for (const row of rows) {
      const date = row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date || '');
      lines.push([
        escapeCsv(date),
        escapeCsv(row.description || ''),
        escapeCsv(Number(row.amount || 0).toFixed(2)),
        escapeCsv(row.category || 'Others'),
        escapeCsv(row.type || (Number(row.amount) < 0 ? 'debit' : 'credit')),
        escapeCsv(row.bank || ''),
        escapeCsv(row.confidence ?? ''),
      ].join(','));
    }

    const csv = `${lines.join('\n')}\n`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="expenseai-export-${new Date().toISOString().slice(0, 10)}.csv"`,
    );
    return res.status(200).send(csv);
  } catch (error) {
    console.error('Export failed:', error.message);
    return res.status(500).json({ code: 500, error: 'Failed to export transactions' });
  }
};

// @desc    Delete account and all related data
// @route   DELETE /api/auth/account
export const deleteAccount = async (req, res) => {
  try {
    const { password } = req.body;
    const userId = new ObjectId(req.user._id);
    const users = User.getCollection();
    const user = await users.findOne({ _id: userId });

    if (!user) {
      return res.status(404).json({ code: 404, error: 'User not found' });
    }

    const matches = await User.matchPassword(password, user.password);
    if (!matches) {
      return res.status(401).json({ code: 401, error: 'Password is incorrect' });
    }

    await Transaction.getCollection().deleteMany({ user: userId });
    try {
      await CategoryCorrection.getCollection().deleteMany({ user: userId });
    } catch {
      // Older deployments may not have this collection yet.
    }
    await users.deleteOne({ _id: userId });

    res.clearCookie('jwt', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      path: '/',
    });

    return res.status(200).json({ code: 200, message: 'Account deleted' });
  } catch (error) {
    console.error('Delete account failed:', error.message);
    return res.status(500).json({ code: 500, error: 'Failed to delete account' });
  }
};
