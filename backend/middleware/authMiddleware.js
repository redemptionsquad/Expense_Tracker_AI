import jwt from 'jsonwebtoken';
import { ObjectId } from 'mongodb';
import User from '../models/User.js';

export const protect = async (req, res, next) => {
  console.log(req.user,"user")
  console.log(req.headers["Authorization"],"headers")
  console.log(req.cookies,"cookies")
  let token;

  // Check for Authorization header (for mobile apps)
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }
  // Fallback to cookie (for web app)
  else if (req.cookies && req.cookies.jwt) {
    token = req.cookies.jwt;
  }

  if (token) {
    try {

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');
      console.log(decoded,"decoded")
      // Get user from the token and attach to request
      const usersCollection = User.getCollection();
      const user = await usersCollection.findOne({ _id: new ObjectId(decoded.id) });
      console.log(user,"userrrrr")
      if (user) {
        delete user.password; // Manually remove password
        req.user = user;
        next();
      } else {
        res.status(401).json({ error: 'Not authorized, user not found' });
      }
    } catch (error) {
      res.status(401).json({ error: 'Not authorized, token failed' });
    }
  } else if (!token) {
    res.status(401).json({ error: 'Not authorized, no token' });
  }
};
