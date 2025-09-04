import express from "express";
import fetch from "node-fetch";

const app = express();
const PORT = process.env.PORT || 5000;

// API endpoint for transfers
app.get("/transfers", async (req, res) => {
  try {
    const response = await fetch("https://v3.football.api-sports.io/transfers?season=2025", {
      headers: {
        "x-apisports-key": "168b256dfb2f93e4cdda39421e9edb63" // your API key goes here
      }
    });

    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error("Error fetching transfers:", err);
    res.status(500).json({ error: "Failed to fetch transfers" });
  }
});

app.listen(PORT, () => {
  console.log(`⚡ Server running at http://localhost:${PORT}`);
});
