<div align="center">
  <br />
  <a href="https://youtu.be/NiwawEe92Co" target="_blank">
    <img src="public/readme/readme-hero-new.webp" alt="Bookified Banner">
  </a>
  <br />

  <div>
    <img src="https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=Next.js&logoColor=white" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/ElevenLabs-FFFFFF?style=for-the-badge&logo=ElevenLabs&logoColor=black" alt="ElevenLabs" />
    <img src="https://img.shields.io/badge/Vapi_AI-62F6B5?style=for-the-badge&logo=Vapi&logoColor=black" alt="Vapi AI" />
    <img src="https://img.shields.io/badge/Clerk-6C47FF?style=for-the-badge&logo=Clerk&logoColor=white" alt="Clerk" />
    <img src="https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=MongoDB&logoColor=white" alt="MongoDB" />
    <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=TypeScript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=Tailwind-CSS&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/Shadcn_UI-000000?style=for-the-badge&logo=shadcnui&logoColor=white" alt="Shadcn UI" />
  </div>

  <h2 align="center">Bookified | Real Time AI Conversational Voice Companion for Books</h2>

  <p align="center">
    Transform static PDF books into interactive vocal entities. Upload your reading material, choose natural ElevenLabs voice personas, and hold back and forth spoken conversations in real time powered by Vapi AI, Next.js 16, and MongoDB.
  </p>
</div>

---

## Table of Contents

1. [Overview](#overview)
2. [Characters and Actors in the System](#characters-and-actors-in-the-system)
3. [Architecture and Entire Application Workflow](#architecture-and-entire-application-workflow)
   - [High Level System Architecture](#high-level-system-architecture)
   - [Book Ingestion and Segmentation Workflow](#book-ingestion-and-segmentation-workflow)
   - [Real Time Voice Conversation and Retrieval Workflow](#real-time-voice-conversation-and-retrieval-workflow)
4. [Tech Stack](#tech-stack)
5. [Core Features](#core-features)
6. [Testing Suite](#testing-suite)
7. [Environment Variables Setup](#environment-variables-setup)
8. [Local Development](#local-development)
9. [Project Directory Layout](#project-directory-layout)

---

## Overview

Bookified bridges the gap between passive reading and active learning. By breaking books down into searchable context segments and pairing them with high fidelity speech engines, readers can ask questions, brainstorm concepts, request summaries, and listen to spoken insights directly through a microphone interface.

---

## Characters and Actors in the System

Every entity in Bookified has a distinct role and function within the application lifecycle:

```mermaid
flowchart LR
    Reader["👤 The Reader (User)"]
    ClerkActor["🔐 Clerk Auth & Billing"]
    NextApp["⚡ Next.js 16 Web Engine"]
    VercelStorage["📦 Vercel Blob Storage"]
    MongoActor["🍃 MongoDB Database"]
    VapiActor["🎙️ Vapi AI Voice Agent"]
    ElevenLabsActor["🗣️ ElevenLabs Persona"]

    Reader --> NextApp
    Reader --> VapiActor
    NextApp --> ClerkActor
    NextApp --> VercelStorage
    NextApp --> MongoActor
    VapiActor --> NextApp
    VapiActor --> ElevenLabsActor
```

### 1. The Reader (User)
* **Who they are:** The person exploring the library, uploading material, and conversing with their books.
* **How they function:**
  * Navigates the library and searches through available books by title or author.
  * Uploads PDF documents and selects an AI companion voice persona.
  * Initiates voice sessions by clicking the interactive microphone button.
  * Speaks through their browser microphone, listens to vocal responses, and follows real time live transcription.
  * Manages their subscription plan (Free, Standard, Pro) to access higher book quotas and longer voice sessions.

### 2. Clerk Authentication and Billing
* **Who it is:** The security boundary and subscription manager.
* **How it functions:**
  * Manages user identity, session tokens, and protected routes through Next.js proxy middleware.
  * Tracks and verifies user subscription tiers (`free`, `standard`, `pro`).
  * Enforces monthly usage boundaries, including maximum uploaded books and maximum session duration minutes per plan.

### 3. Next.js 16 Application Engine (Frontend and Server Actions)
* **Who it is:** The central coordinator between the user interface, file storage, database, and background services.
* **How it functions:**
  * Runs client side rendering with React 19 and Shadcn UI components.
  * Parses uploaded PDF files directly via `pdfjs-dist` to extract raw text and render the first page as a book cover image.
  * Splits full book content into context rich segments with overlapping windows to prevent fragmented context.
  * Coordinates safe server actions for book creation, slug generation, quota validation, and segment queries.
  * Hosts the `/api/vapi/search-book` tool webhook endpoint that answers queries during active voice calls.

### 4. Vercel Blob Storage
* **Who it is:** The cloud object storage provider for heavy assets.
* **How it functions:**
  * Receives authorized PDF uploads and auto generated cover images directly from the client.
  * Secures uploads using ephemeral server generated client tokens via `/api/upload`.
  * Serves media assets with global content delivery network performance.

### 5. MongoDB and Mongoose Database
* **Who it is:** The durable data layer holding metadata, content chunks, and metrics.
* **How it functions:**
  * **Book Collection:** Stores titles, authors, slugs, blob file keys, persona choices, and segment counts.
  * **BookSegment Collection:** Stores indexed text chunks tagged with page numbers, segment indices, word counts, and compound text search indexes.
  * **VoiceSession Collection:** Records session timestamps, user IDs, monthly billing period starts, and call duration in seconds to guard against quota overruns.

### 6. Vapi AI Voice Agent
* **Who it is:** The orchestrator of low latency, real time conversational audio.
* **How it functions:**
  * Establishes a bidirectional WebSocket connection with the reader's browser.
  * Transcribes spoken audio into text in real time with speech detection and turn taking models.
  * When questions about the book are asked, executes a function call to the Next.js `/api/vapi/search-book` webhook.
  * Ingests the returned book segments as relevant context into its language model to craft accurate answers.

### 7. ElevenLabs Voice Personas
* **Who it is:** The synthetic speech rendering engine.
* **How it functions:**
  * Transforms the text generated by the voice agent into expressive, human sounding audio.
  * Delivers distinct character personas including Rachel, Dave, Daniel, Chris, and Sarah.
  * Employs custom stability, similarity boost, and style configurations tailored for fluid conversational delivery.

---

## Architecture and Entire Application Workflow

### High Level System Architecture

```mermaid
graph TD
    subgraph ClientBrowser["Client Web Browser (React 19)"]
        UI["Library & Upload UI"]
        MicCtrl["Vapi Audio Controls & Audio Stream"]
        LiveTranscript["Real Time Transcript Display"]
    end

    subgraph SecurityLayer["Security & Gateway"]
        NextProxy["Next.js proxy.ts Boundary"]
        ClerkService["Clerk Authentication & Pricing Table"]
    end

    subgraph ApplicationBackend["Next.js 16 Server"]
        UploadRoute["/api/upload (Blob Token Issuer)"]
        VapiWebhook["/api/vapi/search-book (Tool Endpoint)"]
        BookActions["Server Actions (Book & Session CRUD)"]
    end

    subgraph StorageAndDatabase["Persistence Tier"]
        VercelBlob["Vercel Blob Storage (PDFs & Covers)"]
        MongoDB[(MongoDB Atlas & Mongoose)]
    end

    subgraph VoiceAI["External Voice Intelligence"]
        VapiEngine["Vapi WebRTC / Audio Pipeline"]
        ElevenLabsEngine["ElevenLabs TTS Persona Voice Engine"]
    end

    UI --> NextProxy
    NextProxy --> ClerkService
    UI --> UploadRoute
    UploadRoute --> VercelBlob
    UI --> BookActions
    BookActions --> MongoDB
    MicCtrl <--> VapiEngine
    VapiEngine <--> VapiWebhook
    VapiWebhook --> MongoDB
    VapiEngine <--> ElevenLabsEngine
    VapiEngine --> LiveTranscript
```

---

### Book Ingestion and Segmentation Workflow

This diagram illustrates how a PDF book moves from the reader's file system into parsed segments stored in MongoDB:

```mermaid
sequenceDiagram
    autonumber
    actor Reader as Reader
    participant Form as Upload Form (Client)
    participant PDFParser as PDF.js Engine
    participant UploadAPI as /api/upload
    participant BlobStore as Vercel Blob
    participant ServerAction as createBook & saveBookSegments
    participant DB as MongoDB Atlas

    Reader->>Form: Drops PDF & selects Voice Persona
    Form->>Form: Validates schema via Zod (size, format, fields)
    Form->>PDFParser: Extracts text pages & renders Page 1 cover canvas
    PDFParser-->>Form: Returns text content and cover data URL
    Form->>UploadAPI: Requests upload client token
    UploadAPI-->>Form: Issues scoped signed token
    Form->>BlobStore: Uploads PDF file and cover image directly
    BlobStore-->>Form: Returns public asset URLs
    Form->>ServerAction: Calls createBook(metadata, clerkId)
    ServerAction->>DB: Validates book limit for user plan and creates Book doc
    DB-->>ServerAction: Returns created Book document
    Form->>ServerAction: Calls saveBookSegments(bookId, textSegments)
    ServerAction->>DB: Performs insertMany() for segments & updates totalSegments
    DB-->>ServerAction: Confirmation
    ServerAction-->>Form: Ingestion complete
    Form->>Reader: Redirects to /books/[slug] for voice conversation
```

---

### Real Time Voice Conversation and Retrieval Workflow

This diagram illustrates how vocal dialogue, database tool queries, and speech generation operate synchronously during a live call:

```mermaid
sequenceDiagram
    autonumber
    actor Reader as Reader
    participant Mic as Browser Audio
    participant VapiSDK as Vapi Web Client
    participant VapiServer as Vapi Voice Core
    participant SearchEndpoint as /api/vapi/search-book
    participant DB as MongoDB BookSegment Collection
    participant ElevenLabs as ElevenLabs Audio Engine

    Reader->>Mic: Clicks microphone to begin
    Mic->>VapiSDK: Invokes startVoiceSession action
    VapiSDK->>VapiServer: Opens WebRTC / WebSocket audio session
    VapiServer->>ElevenLabs: Generates introductory greeting
    ElevenLabs-->>Mic: Speaks greeting audio
    Reader->>Mic: "Can you explain the main idea of chapter two?"
    Mic->>VapiServer: Streams speech audio
    VapiServer->>VapiServer: Converts speech to text & identifies intent
    Note over VapiServer,SearchEndpoint: Agent triggers tool call to retrieve book context
    VapiServer->>SearchEndpoint: POST { functionCall: searchBook(bookId, query) }
    SearchEndpoint->>DB: Executes MongoDB text search with regex fallback
    DB-->>SearchEndpoint: Returns matching book excerpt segments
    SearchEndpoint-->>VapiServer: Returns combined segment context
    VapiServer->>VapiServer: LLM synthesizes answer using retrieved excerpts
    VapiServer->>ElevenLabs: Synthesizes response with chosen persona
    ElevenLabs-->>VapiServer: Encoded voice stream
    VapiServer-->>Mic: Streams speech audio to reader
    VapiServer-->>VapiSDK: Sends transcript events to UI display
    Reader->>Mic: Clicks stop when finished
    Mic->>VapiSDK: Invokes endVoiceSession(durationSeconds)
```

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Framework** | Next.js 16 (App Router, Server Actions, Turbopack) |
| **Language** | TypeScript 5 (Strict mode) |
| **Styling & UI** | Tailwind CSS 4, Shadcn UI, Radix UI primitives, Lucide Icons |
| **Authentication** | Clerk (Next.js server SDK, client buttons, pricing table, proxy middleware) |
| **Database** | MongoDB Atlas, Mongoose 9 (Optimized indexing, text search, lean queries) |
| **File Storage** | Vercel Blob Client (Direct client to blob uploads with token authorization) |
| **PDF Processing** | PDF.js (`pdfjs-dist` v5) with canvas cover generation and chunking |
| **Conversational Voice** | Vapi AI Web SDK (Real time WebSocket audio streaming and tool calls) |
| **Voice Synthesis** | ElevenLabs (Turbo v2.5 conversational personas) |
| **Forms & Validation** | React Hook Form, Zod schema validation |
| **Testing** | Node.js native test runner (`node:test`, `node:assert`) powered by `jiti` |

---

## Core Features

- **Document Ingestion**: Drag and drop PDF uploads with client side thumbnail extraction and intelligent windowed text chunking.
- **Natural AI Personas**: Choose from curated ElevenLabs voices (Dave, Daniel, Chris, Rachel, Sarah) tailored for reading rhythm and clarity.
- **Real Time Audio Streaming**: Low latency conversational loop with instant speech interruptibility and turn taking.
- **Context Retrieval via Webhooks**: Real time function calling queries MongoDB segments dynamically so answers remain grounded in the uploaded book.
- **Live Transcriptions**: Synchronized word by word visual transcript display as the AI speaks.
- **Subscription and Quota Guarding**: Tiered plans (`free`, `standard`, `pro`) with limits enforced for book library count and session duration minutes.

---

## Testing Suite

Bookified includes an automated 3 tier test suite with **69 tests across 11 test suites** covering every layer of the system.

### Running Tests

Run all tests across the entire project:
```bash
npm test
```

Run only unit tests:
```bash
npm run test:unit
```

Run endpoint and database integration tests:
```bash
npm run test:integration
```

Run the end to end user workflow test:
```bash
npm run test:e2e
```

### Test Coverage Highlights

- **Unit Tests**:
  - `tests/unit/utils.test.ts`: Slug creation, regex escaping, sliding window segment chunking, duration formatters, class name mergers.
  - `tests/unit/subscription.test.ts`: Quota calculation, plan constants, billing cycle month start calculations.
  - `tests/unit/zod.test.ts`: Form validation, file size limits (50MB for PDFs, 10MB for images), MIME type checks.
  - `tests/unit/models.test.ts`: Mongoose schema validation, indexes, and default values.
  - `tests/unit/database.test.ts`: Database connection caching, missing URI error handling, connection failure recovery.
  - `tests/unit/book-actions.test.ts`: All book server actions with query mocks and error paths.
  - `tests/unit/session-actions.test.ts`: Voice session starts, duration updates, and billing limits.
- **Integration Tests**:
  - `tests/integration/api-search-book.test.ts`: Both Vapi functionCall format and toolCallList batch formats.
  - `tests/integration/api-upload.test.ts`: Upload token generation, authentication verification, and error responses.
  - `tests/integration/endpoints-db.test.ts`: Complete database round trip linking books, segments, sessions, and search.
- **End to End Test**:
  - `tests/e2e/e2e-workflow.test.ts`: Simulates full user flow from library viewing, book upload, segment chunking, voice conversation start, and session recording.

---

## Environment Variables Setup

Create a file named `.env.local` in the project root and populate the following keys:

```env
# Application Settings
NODE_ENV=development
NEXT_PUBLIC_BASE_URL=http://localhost:3000

# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/

# MongoDB
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/bookified?retryWrites=true&w=majority

# Vercel Blob Storage
BOOK_READ_WRITE_TOKEN=vercel_blob_rw_...

# Vapi Voice Assistant
NEXT_PUBLIC_VAPI_API_KEY=your_vapi_public_key
NEXT_PUBLIC_ASSISTANT_ID=your_vapi_assistant_id
VAPI_SERVER_SECRET=your_vapi_server_secret

# ElevenLabs (Optional / Previews)
ELEVENLABS_API_KEY=your_elevenlabs_api_key

# Google Gemini (Optional / Embeddings)
GOOGLE_GEMINI_API_KEY=your_gemini_api_key
```

---

## Local Development

1. **Clone the repository:**
   ```bash
   git clone https://github.com/adrianhajdin/jsm_bookified.git
   cd bookified
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Verify tests and compile:**
   ```bash
   npm test
   ```

4. **Start the local development server:**
   ```bash
   npm run dev
   ```

5. **Open your browser:**
   Navigate to [http://localhost:3000](http://localhost:3000).

---

## Project Directory Layout

```
bookified/
├── app/
│   ├── (root)/
│   │   ├── books/new/page.tsx      # Add new book upload screen
│   │   ├── subscriptions/page.tsx  # Pricing and Clerk plan table
│   │   └── page.tsx                # Main library page with search
│   ├── api/
│   │   ├── upload/route.ts         # Vercel Blob token generation endpoint
│   │   └── vapi/search-book/       # Vapi conversational tool webhook
│   ├── books/[slug]/page.tsx       # Interactive voice reader screen
│   ├── layout.tsx                  # Root layout with Clerk and Sonner
│   └── globals.css                 # Styling and theme tokens
├── components/
│   ├── BookCard.tsx                # Book card presentation component
│   ├── FileUploader.tsx            # Drag and drop upload zone
│   ├── HeroSection.tsx             # Library hero banner
│   ├── Navbar.tsx                  # Top navigation with Clerk authentication
│   ├── Search.tsx                  # Live debounced search input
│   ├── Transcript.tsx              # Real time transcription bubble stream
│   ├── UploadForm.tsx              # Form coordinator with PDF parser
│   ├── VapiControls.tsx            # Floating mic button and audio state
│   ├── VoiceSelector.tsx           # Voice persona selector
│   └── ui/                         # Shadcn primitive components
├── database/
│   ├── models/
│   │   ├── book.model.ts           # Book schema definition
│   │   ├── book-segment.model.ts   # Segment schema with text indexes
│   │   └── voice-session.model.ts  # Voice session billing schema
│   └── mongoose.ts                 # Cached MongoDB connection pool
├── hooks/
│   ├── useSubscription.ts          # Client subscription tier helper
│   └── useVapi.ts                  # Core voice call lifecycle hook
├── lib/
│   ├── actions/
│   │   ├── book.actions.ts         # Book and segment server actions
│   │   └── session.actions.ts      # Voice session server actions
│   ├── constants.ts                # Voice options and application constants
│   ├── subscription-constants.ts   # Tier limits and billing cycles
│   ├── subscription.server.ts      # Server side plan validation
│   ├── utils.ts                    # PDF parsing, slug, duration, regex utils
│   └── zod.ts                      # Book upload validation schema
├── proxy.ts                        # Next.js 16 network proxy boundary
└── tests/                          # Automated 3 tier test suite
    ├── unit/                       # Unit tests for functions and models
    ├── integration/                # API and database communication tests
    ├── e2e/                        # End to end user lifecycle simulation
    └── runner.js                   # Node test runner configuration
```
