# Candidate Shortlisting System

Full-stack Candidate Profile Shortlisting System using Express, MongoDB, React, and OpenRouter AI.

## Features

- Add and list candidates.
- Search candidates by name, email, or skill.
- Match candidates using required skills, preferred skills, and minimum experience.
- Rank candidates as High, Medium, or Low match.
- Use OpenRouter AI to explain the best-fit candidates.

## Project Structure

```txt
backend/   Express + MongoDB + OpenRouter API
frontend/  React + Vite UI
```

## Local Setup

Install dependencies:

```bash
npm install
npm run install:all
```

Create backend environment file:

```bash
copy backend\.env.example backend\.env
```

Update `backend/.env`:

```env
PORT=5000
MONGO_URI=your_mongodb_atlas_connection_string
OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_MODEL=openai/gpt-5.2
CLIENT_URL=http://localhost:5173
```

The backend can run without `MONGO_URI` for quick local testing, but that data is temporary and disappears when the server restarts. Add MongoDB Atlas before final submission or deployment.

Create frontend environment file:

```bash
copy frontend\.env.example frontend\.env
```

Run both apps:

```bash
npm run dev
```

Frontend:

```txt
http://localhost:5173
```

Backend:

```txt
http://localhost:5000
```

## API Endpoints

### Add Candidate

```http
POST /api/candidates
```

```json
{
  "name": "Rahul Sharma",
  "email": "rahul@gmail.com",
  "skills": ["React", "Node.js", "MongoDB"],
  "experience": 2,
  "bio": "Built MERN stack dashboards."
}
```

### Get Candidates

```http
GET /api/candidates
```

### Basic Match

```http
POST /api/match
```

```json
{
  "requiredSkills": ["React", "Node.js"],
  "preferredSkills": ["MongoDB"],
  "minExperience": 1
}
```

### AI Shortlist

```http
POST /api/ai/shortlist
```

```json
{
  "requiredSkills": ["React", "Node.js"],
  "preferredSkills": ["MongoDB"],
  "minExperience": 1
}
```

## Upload to GitHub

```bash
git init
git add .
git commit -m "Build candidate shortlisting system"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/resume-selector.git
git push -u origin main
```

## Deploy Backend on Render

Create a new Render Web Service:

```txt
Root Directory: backend
Build Command: npm install
Start Command: npm start
```

Add environment variables:

```env
MONGO_URI=your_mongodb_atlas_connection_string
OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_MODEL=openai/gpt-5.2
CLIENT_URL=https://your-frontend-url.onrender.com
```

## Deploy Frontend on Render

Create a new Render Static Site:

```txt
Root Directory: frontend
Build Command: npm install && npm run build
Publish Directory: dist
```

Add environment variable:

```env
VITE_API_URL=https://your-backend-url.onrender.com
```

Redeploy after adding the variable.
