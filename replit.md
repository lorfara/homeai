# AI Renovation Advisor

## Overview

An AI-powered home renovation platform designed for the Dutch market that helps homeowners plan renovations, visualize designs, estimate costs, and connect with verified contractors. The platform combines AI-generated design mockups with detailed cost breakdowns and contractor matching to provide a comprehensive renovation planning experience.

## Recent Changes (November 13, 2025)

### Conversational Chat Interface (Latest)
- **ChatGPT-Style UI**: Replaced step-by-step wizard with conversational chat interface (client/src/pages/Chat.tsx)
- **Natural Language Collection**: AI assistant uses GPT-4o-mini to naturally collect room type, style, and budget through conversation
- **Smart Extraction**: Shared extraction logic (shared/renovationExtractor.ts) processes messages in reverse order to prioritize most recent user inputs
- **Explicit Confirmation**: Button-based confirmation system prevents accidental design generation during data collection
  - "Generate Design" button appears when all information is collected
  - "Modify Details" button allows users to update their choices
  - Confirmation UI reappears after modifications with updated values
- **45-60 Second Generation**: Design generation only triggers on explicit button click with timing warning
- **Chat Endpoint**: POST /api/chat endpoint handles conversational flow and triggers design generation when confirmed

### Backend Implementation
- **OpenAI Integration**: Set up using Replit's AI Integrations service for DALL-E image generation (gpt-image-1 model) and GPT-4o-mini for chat
- **Design Generation API**: POST /api/generate-design endpoint that creates AI-generated renovation visualizations
- **Cost Estimation System**: Implemented room-based cost calculator with style multipliers and detailed breakdowns
- **Contractor API**: Added sample Dutch contractor data with GET /api/contractors endpoint and filtering support
- **Request Validation**: Zod schema validation for all POST endpoints

### Frontend Integration
- **Navigation**: Connected "Start Your Renovation" button to chat page using wouter Link
- **Real-time Chat**: TanStack Query mutations for message sending with loading states
- **Design Display**: Shows actual AI-generated images and detailed cost breakdowns inline with chat messages
- **Error Handling**: Toast notifications for failed generations with recovery flow

## System Architecture

### Backend Architecture

**Server Framework**: Express.js with TypeScript

**API Endpoints**:
- `POST /api/chat` - Conversational AI endpoint for natural language renovation planning
  - Request: `{ message: string, conversationHistory: Message[], isRespondingToConfirmation: boolean }`
  - Response: `{ message: string, askingForConfirmation: boolean, designImageUrl?: string, costBreakdown?: object }`
  - Uses GPT-4o-mini for conversation and triggers DALL-E generation when user confirms
- `POST /api/generate-design` - Direct design generation (legacy endpoint)
  - Request: `{ roomType: string, style: string, budget: number }`
  - Response: `{ designImageUrl: string, estimatedCost: number, costBreakdown: object }`
- `POST /api/estimate-cost` - Returns cost estimate without image generation
  - Request: `{ roomType: string, style: string, budget: number }`
  - Response: `{ estimate: object }`
- `GET /api/contractors` - Lists all contractors with optional filters
  - Query params: `specialization`, `location`
  - Response: `{ contractors: Contractor[] }`
- `GET /api/contractors/:id` - Gets single contractor details

**Middleware**: 
- `express.json()` for JSON body parsing
- `express.urlencoded()` for form data parsing

### Data Storage

**Implementation**: In-memory storage using Map data structures (MemStorage class)

**Schema** (shared/schema.ts):
- `users` - User authentication
- `projects` - Renovation projects
- `contractors` - Contractor profiles with ratings and portfolios

**Sample Data**: 6 Dutch contractors seeded with realistic names, locations, specializations, and experience

### AI Conversation System

**Chat Assistant**: GPT-4o-mini via OpenAI API
- Collects renovation requirements through natural conversation
- Asks follow-up questions to gather missing information
- Summarizes collected details before requesting confirmation
- File: `server/chat.ts`

**Information Extraction**: 
- Shared logic in `shared/renovationExtractor.ts`
- Processes messages in reverse order to prioritize most recent inputs
- Extracts: room type, style preference, and budget
- Detects when all required information is complete

**Confirmation Flow**:
- Backend returns `askingForConfirmation: true` when all info is collected
- Frontend displays "Generate Design" and "Modify Details" buttons
- User can update details multiple times before generating
- Design generation only triggers on explicit button click

### AI Design Generation

**Integration**: OpenAI API via Replit AI Integrations
- Model: `gpt-image-1` (1024x1024 resolution)
- No API key required - uses Replit credits
- Returns base64-encoded PNG images as data URLs
- Generation time: 45-60 seconds

**Prompt Construction**: 
- Includes room type, style, budget tier, and Dutch home interior context
- Budget tiers: budget-friendly (<€10k), mid-range (€10k-€30k), high-end (>€30k)

**File**: `server/openai.ts`

### Cost Estimation Engine

**Algorithm** (server/utils/costEstimator.ts):
- Room-based base costs (kitchen, bathroom, living room, bedroom, office)
- Style multipliers (modern: 1.2x, Scandinavian: 1.15x, industrial: 1.25x, etc.)
- Three budget tiers with different base cost ranges
- Detailed breakdowns: demolition, plumbing, electrical, flooring, cabinetry, fixtures, painting

**Cost Structure**:
- Returns total cost, labor/materials split (40%/60%), and itemized breakdown
- Costs adjusted based on room complexity and style preferences

### Error Handling

All endpoints include:
- Zod validation for request bodies
- Try-catch blocks with detailed error logging
- Appropriate HTTP status codes (400 for validation, 404 for not found, 500 for server errors)
- Structured error responses with success flags

## External Dependencies

### Third-Party Services

**OpenAI API**: Via Replit AI Integrations
- Configuration: `AI_INTEGRATIONS_OPENAI_BASE_URL`, `AI_INTEGRATIONS_OPENAI_API_KEY`
- Used for: 
  - Conversational AI: GPT-4o-mini model for chat assistance
  - Image generation: DALL-E (gpt-image-1 model) for design visualizations
- Billing: Charges billed to Replit credits

### Key NPM Packages

**Backend**:
- Express.js - HTTP server
- OpenAI SDK - AI image generation
- Zod - Request validation
- Drizzle ORM - Database schema (configured for PostgreSQL)

## User Preferences

Preferred communication style: Simple, everyday language

## Development

**Running the Project**: 
- Workflow: "Start application" runs `npm run dev`
- Starts Express server on port 5000
- Auto-restart on file changes

**Testing the API**:
```bash
# Test chat conversation
curl -X POST http://localhost:5000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"I want to renovate my kitchen","conversationHistory":[]}'

# Test direct design generation
curl -X POST http://localhost:5000/api/generate-design \
  -H "Content-Type: application/json" \
  -d '{"roomType":"kitchen","style":"modern","budget":25000}'

# Test cost estimation
curl -X POST http://localhost:5000/api/estimate-cost \
  -H "Content-Type: application/json" \
  -d '{"roomType":"bathroom","style":"scandinavian","budget":15000}'

# Get contractors
curl http://localhost:5000/api/contractors

# Get contractors by specialization
curl "http://localhost:5000/api/contractors?specialization=Kitchen"
```
