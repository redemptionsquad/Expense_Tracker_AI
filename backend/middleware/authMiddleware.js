import jwt from 'jsonwebtoken';
import { ObjectId } from 'mongodb';
import User from '../models/User.js';

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }
  return secret;
};

export const protect = async (req, res, next) => {
  let token;

  // Check for Authorization header (for mobile apps)
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }
  // Fallback to cookie (for web app)
  else if (req.cookies && req.cookies.jwt) {
    token = req.cookies.jwt;
  }

  if (!token) {
    return res.status(401).json({ error: 'Not authorized, no token' });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());

    if (!decoded?.id || !OBJECT_ID_PATTERN.test(String(decoded.id))) {
      return res.status(401).json({ error: 'Not authorized, token failed' });
    }

    // A database outage is not an authentication failure: answering 401 would
    // make every client treat it as an expired session.
    let user;
    try {
      user = await User.getCollection().findOne(
        { _id: new ObjectId(decoded.id) },
        { projection: { password: 0 } }
      );
    } catch (dbError) {
      console.error('Authentication lookup failed:', dbError.message);
      return res.status(503).json({ error: 'Service temporarily unavailable' });
    }

    if (!user) {
      return res.status(401).json({ error: 'Not authorized, user not found' });
    }

    req.user = user;
    return next();
  } catch (error) {
    if (error.message === 'JWT_SECRET is not configured') {
      console.error('Authentication is misconfigured: JWT_SECRET is missing.');
    }
    return res.status(401).json({ error: 'Not authorized, token failed' });
  }
};
