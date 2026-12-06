import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const AUTH_COOKIE = 'jwt';
const COOKIE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }
  return secret;
};

const getCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    // Cross-site deployments need SameSite=None + Secure. Local development
    // uses Lax because it works with the Vite dev server on another port.
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
    maxAge: COOKIE_MAX_AGE_MS,
  };
};

const normalizeEmail = (email) => String(email).trim().toLowerCase();

const wantsMobileToken = (req) => {
  const client = String(req.get('X-Client') || '').toLowerCase();
  const accept = String(req.get('Accept') || '').toLowerCase();
  return client === 'mobile' || accept.includes('application/vnd.expenseai.mobile+json');
};

// Compared against when the email is unknown, so a missing account costs the
// same bcrypt work as a wrong password (no timing oracle for enumeration).
const DUMMY_HASH = '$2b$10$euGhtrNY.e/KhEgb7azkwOHZrfj40TOjkfqL2.3z8WDXZPxSbWcFW';

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '30d',
  });
};

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
export const registerUser = async (req, res) => {
  try {
    const { name, password } = req.body;
    const email = normalizeEmail(req.body.email);

    const usersCollection = User.getCollection();
    const userExists = await usersCollection.findOne({ email });
    if (userExists) {
      return res.status(400).json({ code: 400, error: 'User already exists' });
    }

    const hashedPassword = await User.hashPassword(password);

    const newUser = {
      name: String(name).trim(),
      email,
      password: hashedPassword,
      // Privacy-first default: rule-based categorization only until the user
      // explicitly enables AI in Settings.
      aiEnabled: false,
      notificationsEnabled: true,
      privacyAcceptedAt: req.body.acceptPrivacy === true ? new Date() : null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await usersCollection.insertOne(newUser);

    if (!result.insertedId) {
      return res.status(400).json({ code: 400, error: 'Invalid user data' });
    }

    const token = generateToken(result.insertedId.toString());
    res.cookie(AUTH_COOKIE, token, getCookieOptions());

    // Web keeps the JWT in an httpOnly cookie. Mobile clients (Expo) cannot
    // rely on cookies reliably, so they opt in with X-Client: mobile and
    // receive a Bearer token in the JSON body.
    const payload = {
      code: 201,
      _id: result.insertedId,
      name: newUser.name,
      email: newUser.email,
      aiEnabled: false,
      notificationsEnabled: true,
      privacyAcceptedAt: newUser.privacyAcceptedAt,
    };
    if (wantsMobileToken(req)) {
      payload.token = token;
    }
    return res.status(201).json(payload);
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(400).json({ code: 400, error: 'User already exists' });
    }
    console.error('Registration failed:', error.message);
    return res.status(500).json({ code: 500, error: 'Server error' });
  }
};

// @desc    Authenticate a user
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const { password } = req.body;

    const usersCollection = User.getCollection();
    const user = await usersCollection.findOne({ email });

    const passwordMatches = await User.matchPassword(password, user?.password || DUMMY_HASH);

    if (user && passwordMatches) {
      const token = generateToken(user._id.toString());
      res.cookie(AUTH_COOKIE, token, getCookieOptions());

      const payload = {
        code: 200,
        _id: user._id,
        name: user.name,
        email: user.email,
        aiEnabled: user.aiEnabled === true,
        notificationsEnabled: user.notificationsEnabled !== false,
        privacyAcceptedAt: user.privacyAcceptedAt || null,
        lastUploadAt: user.lastUploadAt || null,
      };
      if (wantsMobileToken(req)) {
        payload.token = token;
      }
      return res.status(200).json(payload);
    }

    return res.status(401).json({ code: 401, error: 'Invalid credentials' });
  } catch (error) {
    console.error('Login failed:', error.message);
    return res.status(500).json({ code: 500, error: 'Server error' });
  }
};

// @desc    Get user data
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req, res) => {
  try {
    res.status(200).json({
      code: 200,
      _id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      aiEnabled: req.user.aiEnabled === true,
      notificationsEnabled: req.user.notificationsEnabled !== false,
      privacyAcceptedAt: req.user.privacyAcceptedAt || null,
      lastUploadAt: req.user.lastUploadAt || null,
      hasPushToken: Boolean(req.user.pushToken),
    });
  } catch (error) {
    console.error('Failed to load current user:', error.message);
    res.status(500).json({ code: 500, error: 'Server error' });
  }
};

// @desc    Logout user / clear cookie
// @route   POST /api/auth/logout
// @access  Public
export const logoutUser = (req, res) => {
  const { maxAge, ...cookieOptions } = getCookieOptions();
  res.clearCookie(AUTH_COOKIE, cookieOptions);
  res.status(200).json({ code: 200, message: 'Logged out successfully' });
};
