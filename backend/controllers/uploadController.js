import fs from 'fs';
import { ObjectId } from 'mongodb';
import Transaction from '../models/Transaction.js';


export const uploadStatement = async (req, res) => {
  console.log("uploading file",req.file)
  if (!req.file) {
    return res.status(400).json({ code: 400, error: 'No file uploaded' });
  }

  const results = [];
  const fileExt = req.file.originalname.split('.').pop().toLowerCase();
  const allowedExts = ['pdf', 'csv', 'xls', 'xlsx'];
  
  if (allowedExts.includes(fileExt)) {
    try {
      // Create built-in FormData and fetch the Python microservice
      const fileBuffer = fs.readFileSync(req.file.path);
      console.log("file buffer",fileBuffer)
      let mimeType = 'application/octet-stream';
      if (fileExt === 'pdf') mimeType = 'application/pdf';
      else if (fileExt === 'csv') mimeType = 'text/csv';
      else if (fileExt === 'xls') mimeType = 'application/vnd.ms-excel';
      else if (fileExt === 'xlsx') mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

      const { password } = req.body;
      const fileBlob = new Blob([fileBuffer], { type: mimeType });
      const formData = new FormData();
      console.log("file blob",fileBlob)
      console.log("form data",formData)
      formData.append('file', fileBlob, req.file.originalname);
      if (password) {
        formData.append('password', password);
      }
      console.log("form data after append",formData)
      // Delete local physical file immediately
      fs.unlinkSync(req.file.path);

      const parserUrl = process.env.PARSER_URL || 'http://localhost:8001/parse';
      const response = await fetch(parserUrl, {
        method: 'POST',
        body: formData,
      });

      if (response.status === 401) {
        return res.status(401).json({ code: 401, error: 'Password required or incorrect.' });
      }

      if (!response.ok) {
        const errorText = await response.text();
        return res.status(500).json({ code: 500, error: 'FastAPI microservice failed to parse statement', details: errorText });
      }

      const parseResult = await response.json();
      const { bank, transactions, summary, insights } = parseResult;

      // Save transactions to database with smart deduplication
      const finalResults = transactions.map(t => ({
        user: new ObjectId(req.user._id),
        date: new Date(t.date),
        description: t.description,
        amount: t.amount,
        category: t.category,
        confidence: t.confidence || 40,
        needsReview: t.needsReview ?? true,
        categorizationSource: t.categorizationSource || 'unknown',
        createdAt: new Date(),
        updatedAt: new Date()
      }));

      const transactionsCollection = Transaction.getCollection();
      
      // Fetch existing transactions for this user to prevent duplicates
      const existingTransactions = await transactionsCollection.find(
        { user: new ObjectId(req.user._id) },
        { projection: { date: 1, description: 1, amount: 1 } }
      ).toArray();

      const makeKey = (dateVal, desc, amt) => {
        const d = new Date(dateVal);
        const dStr = isNaN(d.getTime()) ? String(dateVal) : d.toISOString().slice(0, 10);
        const cleanDesc = (desc || '').trim().toLowerCase().replace(/\s+/g, ' ');
        const amtVal = Number(amt).toFixed(2);
        return `${dStr}|${cleanDesc}|${amtVal}`;
      };

      const existingKeys = new Set(
        existingTransactions.map(t => makeKey(t.date, t.description, t.amount))
      );

      const newTransactions = [];
      let skippedDuplicates = 0;

      for (const t of finalResults) {
        const key = makeKey(t.date, t.description, t.amount);
        if (existingKeys.has(key)) {
          skippedDuplicates++;
        } else {
          existingKeys.add(key);
          newTransactions.push(t);
        }
      }

      if (newTransactions.length > 0) {
        await transactionsCollection.insertMany(newTransactions);
      }

      // Return confirmation message and the parsed data
      return res.status(200).json({ 
        code: 200,
        message: `Processed ${finalResults.length} transactions from ${bank}. Added ${newTransactions.length} new records${skippedDuplicates > 0 ? ` (${skippedDuplicates} existing skipped)` : ''}.`,
        bank,
        addedCount: newTransactions.length,
        skippedCount: skippedDuplicates,
        transactions: newTransactions.length > 0 ? newTransactions : finalResults,
        summary,
        insights
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ code: 500, error: 'Failed to parse statement via microservice', details: error.message });
    }
  } else {
    // Unsupported file type
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ code: 400, error: 'Unsupported file type. Please upload a PDF, CSV, or Excel file.' });
  }
};


