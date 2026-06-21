import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment variables from .env file
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const SERPAPI_KEY = process.env.SERPAPI_KEY;

// Get directory name in ES Module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware
app.use(cors());
app.use(express.json());

// Serve index.html statically from the root directory
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// GET /api/leads endpoint
app.get('/api/leads', async (req, res) => {
  const { niche, location } = req.query;

  if (!niche || !location) {
    return res.status(400).json({
      success: false,
      error: 'Both niche and location query parameters are required.'
    });
  }

  if (!SERPAPI_KEY) {
    return res.status(500).json({
      success: false,
      error: 'SERPAPI_KEY is not configured on the server.'
    });
  }

  try {
    const query = `${niche} in ${location}`;
    const url = `https://serpapi.com/search.json?engine=google_maps&q=${encodeURIComponent(query)}&api_key=${SERPAPI_KEY}`;

    console.log(`Fetching leads for query: "${query}"`);
    const response = await fetch(url);
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`SerpApi response error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();

    if (data.error) {
      return res.status(500).json({
        success: false,
        error: data.error
      });
    }

    // Process Google Maps results
    const localResults = data.local_results || [];
    const totalScreened = localResults.length;

    // Count leads where website is missing, null, or undefined
    const websiteLessLeads = localResults.filter(business => {
      return !business.website || business.website.trim() === '';
    });

    res.json({
      success: true,
      totalScreened,
      leadsFound: websiteLessLeads.length,
      leads: localResults.map(lead => ({
        name: lead.title,
        address: lead.address || 'N/A',
        phone: lead.phone || 'N/A',
        website: lead.website || null,
        rating: lead.rating || 0,
        reviews: lead.reviews || 0,
        gps: lead.gps_coordinates || null
      }))
    });

  } catch (error) {
    console.error('Error fetching leads:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'An unexpected error occurred while searching for leads.'
    });
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
