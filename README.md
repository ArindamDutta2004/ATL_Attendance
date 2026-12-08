# ATL TRACKER – Instructor Workspace

A personal digital teaching diary, attendance register, photo gallery, analytics suite, and Gemini AI teaching assistant built for a single ATL Instructor.

## Tech Stack
- **Frontend**: React 18, Vite, TypeScript, Tailwind CSS, React Router, Framer Motion, Lucide React, Recharts, React Hook Form + Zod, Axios
- **Backend**: Node.js, Express, TypeScript, Mongoose (MongoDB Atlas), JWT (HTTP-only cookies), bcryptjs, Multer, Cloudinary, PDFKit, ExcelJS, Google GenAI SDK (`@google/genai`)

## Setup & Local Development

1. Configure environment variables:
   - Copy `server/.env.example` to `server/.env` and fill in MongoDB Atlas URI, JWT secrets, Gemini API key, Cloudinary credentials, and initial instructor credentials.
   - Copy `client/.env.example` to `client/.env`.
2. Install dependencies:
   ```bash
   npm run install:all
   ```
3. Seed the single instructor account:
   ```bash
   npm run seed
   ```
4. Start both client and server in development:
   ```bash
   npm run dev
   ```

## Security Reminder
Rotate any MongoDB credentials, JWT secrets, or Gemini API keys before deploying publicly. Never commit `.env` files.
