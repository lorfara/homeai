# AI Renovation Advisor

## Overview

An AI-powered home renovation platform designed for the Dutch market that helps homeowners plan renovations, visualize designs, estimate costs, and connect with verified contractors. The platform combines AI-generated design mockups with detailed cost breakdowns and contractor matching to provide a comprehensive renovation planning experience.

## Recent Changes (November 15, 2025)

### Side-by-Side Design Comparison with Individual Cost Estimates (Latest)
- **Grid Layout**: Designs now displayed side-by-side in a responsive 3-column grid (stacks on mobile)
- **Individual Cost Estimates**: Each design variant has unique cost breakdowns:
  - Classic Elegance: 1.15x multiplier (€42,550 for €37k base) - premium materials
  - Modern Minimalism: 0.95x multiplier (€35,150 for €37k base) - efficient simplicity
  - Warm Contemporary: 1.05x multiplier (€38,850 for €37k base) - natural materials
- **Inline Cost Display**: Each design card shows total, labor, materials, and expandable detailed breakdown
- **Better Comparison**: Users can easily compare design concepts and their associated costs at a glance
- **Removed Aggregate Cost**: Old single cost breakdown removed to avoid confusion with per-design costs

### Image Editing Feature (November 15, 2025)
- **Transform Existing Space**: Designs now applied directly to user's uploaded kitchen photo using `openai.images.edit` API
- **Realistic Visualizations**: Shows actual space transformed with each design concept
- **Fallback Generation**: When no photo uploaded, generates designs from scratch using `openai.images.generate`
- **Enhanced Prompts**: Incorporates vision analysis results and concept-specific styling

### Conversation Flow Fix (November 18, 2025)
- **Budget Question Fixed**: Budget extraction now only reads from user messages, not assistant messages
- **Correct Flow**: Image upload UI now appears AFTER user answers budget question (was appearing prematurely)
- **Prevents False Detection**: Assistant's example ranges (e.g., "€5,000 to €50,000") no longer trigger premature confirmation

## Previous Changes (November 13, 2025)

### Message-Level State Architecture (Latest)
- **Inline Chat UI**: All interactive elements (image upload, confirmation) now appear inline within assistant messages instead of separate footer sections
- **Message-Level Image Isolation**: Each message owns its own images (`kitchenPhoto`, `inspirationImages`) instead of global component state
  - Prevents coupling between multiple confirmations in the same conversation
  - Image uploads/removals operate on specific message via message index
  - Design generation finds most recent confirmation message and uses its images
  - Lazy initialization with safe defaults (`message.inspirationImages ?? []`)
- **Improved Maintainability**: Cleaner architecture with explicit message-level flags (`showImageUpload`, `showConfirmation`) replacing global state
- **Budget Before Images**: Conversation flow ensures budget question is asked before image upload UI appears

### Image Upload & 3-Design Generation
- **Image Upload Flow**: After collecting room/style/budget, users can optionally upload:
  - Kitchen photo (required for best results, but can skip)
  - Up to 3 inspiration images (optional)
  - "Skip Images" button to proceed without images
- **Async Job System**: Design generation runs asynchronously to avoid blocking chat
  - POST /api/design-requests creates job and returns immediately
  - GET /api/design-requests/:jobId polls status every 2 seconds
  - Job states: pending → analyzing → generating → completed/failed
  - 2-minute timeout with clear error handling
- **GPT-4 Vision Analysis**: Analyzes uploaded images to extract:
  - Kitchen features: layout, lighting, colors, materials, existing features
  - Style cues: themes, color palettes, patterns, mood from inspiration images
  - Analysis results incorporated into DALL-E prompts
- **3 Parallel Design Variants**: Generates unique concepts in parallel:
  - Classic Elegance: Timeless, sophisticated approach
  - Modern Minimalism: Clean, functional aesthetic  
  - Warm Contemporary: Cozy, inviting modern style
- **Enhanced UI Display**:
  - Each design shown in card with concept name, image, and narrative
  - Cost breakdown displayed below all 3 designs
  - Real-time status updates during generation ("analyzing", "generating")
  - Failed jobs show clear error messages in chat
- **Technical Improvements**:
  - 25MB JSON payload limit for base64 images
  - Fixed GET request bug (removed body from polling requests)
  - Improved error handling with toast notifications
  - Proper cleanup of loading states

### Conversational Chat Interface
- **ChatGPT-Style UI**: Replaced step-by-step wizard with conversational chat interface (client/src/pages/Chat.tsx)
- **Natural Language Collection**: AI assistant uses GPT-4o-mini to naturally collect room type, style, and budget through conversation
- **Smart Extraction**: Shared extraction logic (shared/renovationExtractor.ts) processes messages in reverse order to prioritize most recent user inputs
- **Explicit Confirmation**: Button-based confirmation system prevents accidental design generation during data collection
  - "Generate 3 Designs" button appears when all information is collected
  - "Modify Details" button allows users to update their choices
  - Confirmation UI reappears after modifications with updated values
- **2-3 Minute Generation**: Design generation only triggers on explicit button click with timing warning
- **Legacy Endpoint**: POST /api/chat endpoint still exists for single-design flow (deprecated)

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
- `POST /api/design-requests` - **Primary endpoint** for async 3-design generation
  - Request: `{ roomType, style, budget, kitchenPhoto?, inspirationImages[] }`
  - Response: `{ jobId: string }`
  - Creates async job and returns immediately
- `GET /api/design-requests/:jobId` - Poll job status for async generation
  - Response: `{ status, job: { status, results?, error? } }`
  - Poll every 2 seconds until status is 'completed' or 'failed'
  - Results include: designs[] with conceptName/imageUrl/narrative, costBreakdown
- `POST /api/chat` - Conversational AI endpoint (legacy single-design flow)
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
- `express.json({ limit: '25mb' })` for JSON body parsing with large payload support
- `express.urlencoded({ extended: true, limit: '25mb' })` for form data parsing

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
- Models: 
  - `gpt-4o-mini` with Vision for image analysis
  - `gpt-image-1` for design generation (1024x1024 resolution)
- No API key required - uses Replit credits
- Returns base64-encoded PNG images as data URLs
- Generation time: 2-3 minutes for 3 variants

**Vision Analysis** (server/visionAnalysis.ts):
- `analyzeKitchenPhoto()`: Extracts layout, lighting, colors, materials, features
- `analyzeInspirationImages()`: Extracts themes, colors, patterns, mood
- Uses GPT-4o-mini with vision capabilities
- Structured JSON output

**Design Generation** (server/designGenerator.ts):
- Orchestrates Phase 1 (Vision analysis) + Phase 2 (3 parallel generations)
- Three unique concepts:
  1. Classic Elegance: Timeless, sophisticated
  2. Modern Minimalism: Clean, functional
  3. Warm Contemporary: Cozy, inviting modern
- Enhanced prompts incorporate analysis results
- Narrative descriptions for each design

**Async Job System** (server/jobs.ts):
- In-memory job storage with status tracking
- Job lifecycle: pending → analyzing → generating → completed/failed
- Stores full results including 3 designs and cost breakdown
- No automatic cleanup (jobs persist in memory)

**Prompt Construction**: 
- Includes room type, style, budget tier, and Dutch home interior context
- Incorporates vision analysis results when images provided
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
