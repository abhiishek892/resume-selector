import cors from "cors";
import crypto from "node:crypto";
import dotenv from "dotenv";
import express from "express";
import mongoose from "mongoose";

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(
  cors({
    origin(origin, callback) {
      const allowedOrigins =
        process.env.CLIENT_URL?.split(",").map((item) => item.trim().replace(/\/$/, "")) || [];

      if (!origin || allowedOrigins.includes(origin) || /^http:\/\/localhost:\d+$/.test(origin)) {
        return callback(null, true);
      }

      callback(new Error(`CORS blocked origin: ${origin}`));
    }
  })
);
app.use(express.json({ limit: "1mb" }));

const candidateSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true },
  skills: { type: [String], required: true },
  experience: { type: Number, required: true, min: 0 },
  bio: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now }
});

const Candidate = mongoose.model("Candidate", candidateSchema);
const memoryCandidates = [];

const normalize = (value) => value.trim().toLowerCase();
const useMemoryStore = !process.env.MONGO_URI;

function toPlainCandidate(candidate) {
  return typeof candidate.toObject === "function" ? candidate.toObject() : candidate;
}

async function createCandidate(payload) {
  if (!useMemoryStore) {
    return Candidate.create(payload);
  }

  const emailExists = memoryCandidates.some((candidate) => candidate.email === payload.email);
  if (emailExists) {
    const error = new Error("A candidate with this email already exists.");
    error.code = 11000;
    throw error;
  }

  const candidate = {
    _id: crypto.randomUUID(),
    ...payload,
    createdAt: new Date()
  };
  memoryCandidates.unshift(candidate);
  return candidate;
}

async function findCandidates(search = "") {
  if (!useMemoryStore) {
    const query = search
      ? {
          $or: [
            { name: new RegExp(search, "i") },
            { email: new RegExp(search, "i") },
            { skills: new RegExp(search, "i") }
          ]
        }
      : {};

    return Candidate.find(query).sort({ createdAt: -1 });
  }

  if (!search) {
    return memoryCandidates;
  }

  const needle = normalize(search);
  return memoryCandidates.filter(
    (candidate) =>
      normalize(candidate.name).includes(needle) ||
      normalize(candidate.email).includes(needle) ||
      candidate.skills.some((skill) => normalize(skill).includes(needle))
  );
}

function calculateCandidateMatch(candidate, job) {
  const plainCandidate = toPlainCandidate(candidate);
  const requiredSkills = (job.requiredSkills || []).map(normalize).filter(Boolean);
  const preferredSkills = (job.preferredSkills || []).map(normalize).filter(Boolean);
  const candidateSkills = plainCandidate.skills.map(normalize);

  const matchedSkills = (job.requiredSkills || []).filter((skill) =>
    candidateSkills.includes(normalize(skill))
  );

  const matchedPreferredSkills = (job.preferredSkills || []).filter((skill) =>
    candidateSkills.includes(normalize(skill))
  );

  const requiredScore = requiredSkills.length ? matchedSkills.length / requiredSkills.length : 0;
  const experienceScore = candidate.experience >= Number(job.minExperience || 0) ? 1 : 0;
  const preferredScore = preferredSkills.length
    ? matchedPreferredSkills.length / preferredSkills.length
    : 0;

  const matchScore = Math.round(requiredScore * 70 + experienceScore * 20 + preferredScore * 10);

  let matchLevel = "Low";
  if (matchScore >= 75) matchLevel = "High";
  else if (matchScore >= 45) matchLevel = "Medium";

  return {
    ...plainCandidate,
    matchedSkills,
    matchedPreferredSkills,
    matchScore,
    matchLevel,
    meetsExperience: experienceScore === 1
  };
}

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "resume-selector-backend" });
});

app.post("/api/candidates", async (req, res, next) => {
  try {
    const { name, email, skills, experience, bio } = req.body;

    if (!name || !email || !Array.isArray(skills) || skills.length === 0) {
      return res.status(400).json({
        message: "Name, email, and at least one skill are required."
      });
    }

    const savedCandidate = await createCandidate({
      name,
      email: email.toLowerCase(),
      skills: skills.map((skill) => skill.trim()).filter(Boolean),
      experience: Number(experience),
      bio
    });

    res.status(201).json(savedCandidate);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "A candidate with this email already exists." });
    }
    next(error);
  }
});

app.get("/api/candidates", async (req, res, next) => {
  try {
    const search = req.query.search?.toString().trim() || "";
    const candidates = await findCandidates(search);
    res.json(candidates);
  } catch (error) {
    next(error);
  }
});

app.post("/api/match", async (req, res, next) => {
  try {
    const { requiredSkills, minExperience, preferredSkills } = req.body;

    if (!Array.isArray(requiredSkills) || requiredSkills.length === 0) {
      return res.status(400).json({ message: "At least one required skill is needed." });
    }

    const candidates = await findCandidates();
    const rankedCandidates = candidates
      .map((candidate) => calculateCandidateMatch(candidate, { requiredSkills, minExperience, preferredSkills }))
      .sort((a, b) => b.matchScore - a.matchScore);

    res.json(rankedCandidates);
  } catch (error) {
    next(error);
  }
});

app.post("/api/ai/shortlist", async (req, res, next) => {
  try {
    const { requiredSkills, minExperience = 0, preferredSkills = [] } = req.body;

    if (!process.env.OPENROUTER_API_KEY) {
      return res.status(400).json({
        message: "OPENROUTER_API_KEY is missing on the backend."
      });
    }

    if (!Array.isArray(requiredSkills) || requiredSkills.length === 0) {
      return res.status(400).json({ message: "At least one required skill is needed." });
    }

    const candidates = await findCandidates();
    const basicRanking = candidates
      .map((candidate) => calculateCandidateMatch(candidate, { requiredSkills, minExperience, preferredSkills }))
      .sort((a, b) => b.matchScore - a.matchScore);

    const prompt = `
You are helping a recruiter shortlist candidates.

Job requirement:
- Required skills: ${requiredSkills.join(", ")}
- Minimum experience: ${minExperience} years
- Preferred skills: ${preferredSkills.length ? preferredSkills.join(", ") : "None"}

Candidates with basic matching score:
${basicRanking
  .map(
    (candidate, index) =>
      `${index + 1}. ${candidate.name} <${candidate.email}> | Skills: ${candidate.skills.join(", ")} | Experience: ${candidate.experience} years | Basic score: ${candidate.matchScore}% | Bio: ${candidate.bio || "N/A"}`
  )
  .join("\n")}

Return:
1. Top 3 candidates ranked from best to weakest.
2. A short reason for each recommendation.
3. Any concern or missing skill for each candidate.
Keep the answer concise and recruiter-friendly.
`;

    const aiResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.CLIENT_URL || "http://localhost:5173",
        "X-Title": "Candidate Shortlisting System"
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || "openai/gpt-5.2",
        max_tokens: 800,
        messages: [
          {
            role: "user",
            content: prompt
          }
        ]
      })
    });

    const data = await aiResponse.json();

    if (!aiResponse.ok) {
      return res.status(aiResponse.status).json({
        message: data.error?.message || "OpenRouter request failed.",
        details: data
      });
    }

    res.json({
      recommendation: data.choices?.[0]?.message?.content || "No AI recommendation returned.",
      basicRanking
    });
  } catch (error) {
    next(error);
  }
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ message: error.message || "Something went wrong." });
});

async function startServer() {
  if (useMemoryStore) {
    console.warn("MONGO_URI is missing. Backend is running with temporary in-memory data.");
  } else {
    await mongoose.connect(process.env.MONGO_URI);
  }

  app.listen(port, () => {
    console.log(`Backend running on http://localhost:${port}`);
  });
}

startServer().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
