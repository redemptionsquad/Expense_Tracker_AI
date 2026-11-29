import jwt from 'jsonwebtoken';
import User from '../models/User.js';

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'fallback_secret', {
    expiresIn: '30d',
  });
};

// @desc    Register new user
// @route   POST //register
// @access  Public
export const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Check if user exists
    const usersCollection = User.getCollection();
    const userExists = await usersCollection.findOne({ email });
    if (userExists) {
      return res.status(400).json({ code: 400, error: 'User already exists' });
    }

    // Hash password manually since we removed Mongoose hooks
    const hashedPassword = await User.hashPassword(password);

    // Create user
    const newUser = {
      name,
      email,
      password: hashedPassword,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const result = await usersCollection.insertOne(newUser);

    if (result.insertedId) {
      const token = generateToken(result.insertedId.toString());
      // console.log(token,"token")
      res.cookie('jwt', token, {
        httpOnly: false,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
      });
      res.status(201).json({
        code: 201,
        _id: result.insertedId,
        name: newUser.name,
        email: newUser.email,
        token, // Added for mobile apps
      });
    } else {
      res.status(400).send({ code: 400, error: 'Invalid user data' });
    }
  } catch (error) {
    res.status(500).json({ code: 500, error: 'Server error' });
  }
};

// @desc    Authenticate a user
// @route   POST //login
// @access  Public
export const loginUser = async (req, res) => {
  // console.log("login successfully")
  try {
    const { email, password } = req.body;

    // Check for user email
    const usersCollection = User.getCollection();
    const user = await usersCollection.findOne({ email });
    // console.log(user,"user")

    if (user && (await User.matchPassword(password, user.password))) {
      const token = generateToken(user._id.toString());
      res.cookie('jwt', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
      });
      res.status(200).json({
        code: 200,
        _id: user._id,
        name: user.name,
        email: user.email,
        token, // Added for mobile apps
      });
    } else {
      res.status(401).json({ code: 401, error: 'Invalid credentials' });
    }
  } catch (error) {
    res.status(500).json({ code: 500, error: 'Server error' });
  }
};

// @desc    Get user data
// @route   GET //me
// @access  Private
export const getMe = async (req, res) => {
  try {
    res.status(200).json({ code: 200, ...req.user });
  } catch (error) {
    res.status(500).json({ code: 500, error: 'Server error' });
  }
};

// @desc    Logout user / clear cookie
// @route   POST //logout
// @access  Public
export const logoutUser = async (req, res) => {
  res.cookie('jwt', '', {
    httpOnly: true,
    expires: new Date(0)
  });
  res.status(200).json({ code: 200, message: 'Logged out successfully' });
};
