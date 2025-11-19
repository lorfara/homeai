# AI Renovation Advisor

## Overview
An AI-powered home renovation platform for the Dutch market that assists homeowners with planning renovations, visualizing designs, estimating costs, and connecting with verified contractors. The platform offers AI-generated design mockups, detailed cost breakdowns, and contractor matching to provide a comprehensive renovation planning experience. It aims to transform existing spaces by applying design concepts directly to user-uploaded photos, providing realistic visualizations.

## User Preferences
Preferred communication style: Simple, everyday language

## Recent Changes
- **November 19, 2025 (Latest)**: Fixed project persistence and reload to ensure all conversation history loads correctly when revisiting saved projects. Changes: (1) Enhanced budget extraction to accept plain numbers like "25000" without currency symbols/keywords when it's the only content in a message (1k-100k range), (2) Enabled refetchOnMount for project query to always fetch latest database state when navigating to a project, (3) Updated message reload logic to refresh data even when revisiting same project ID, not just when switching between different projects. E2E testing confirms all messages, confirmation UI, and user inputs (room/style/budget) persist and reload correctly across navigation cycles.
- **November 19, 2025**: Fixed message disappearing bug where assistant responses would vanish after user sends a message. Root cause: React Query's automatic refetches (refetchOnWindowFocus, refetchOnMount) were triggering useEffect to overwrite local state with database version before auto-save completed. Solution: (1) Added loadedProjectIdRef to track loaded project, only reload messages when project ID changes, (2) Disabled automatic refetch triggers, (3) Added urlProjectIdRef to detect URL project ID changes and only reset when navigating to a different project. Messages now persist in local state correctly until auto-save completes, and navigating back to existing projects properly reloads all messages.
- **November 19, 2025**: Fixed infinite auto-save loop and message duplication bug. Root cause was auto-save invalidating React Query cache, triggering refetch→state update→auto-save cycle. Solution: removed cache invalidation from auto-save mutation's onSuccess callback. Auto-save now silently persists messages to database without triggering refetch, since in-memory state is already current. Manual saves still invalidate project list cache for UI updates. End-to-end testing confirms no message duplication and proper persistence across page reloads.
- **November 19, 2025**: Enhanced project persistence to save ALL user data including designs, photos, budget, and room details. Fixed critical save/load fidelity issues by linking designs and assets to originating messages via jobId field in database schema. Implemented editable project titles with inline editing (pencil icon). Database is now single source of truth for designs/assets - metadata is ignored on load to prevent stale data. All updates use atomic transactions (updateProjectWithMessagesDesignsAndAssets) for data integrity. Users can now fully resume projects with all design variants, uploaded photos, and complete conversation history intact.
- **November 18, 2025**: Implemented iterative design refinement feature allowing users to select and modify individual design variants with natural language requests, supporting progressive refinement through version tracking (v1→v2→v3→...). Added polling logic with baseline version tracking to correctly detect version increments across multiple modifications. Frontend displays version badges and highlights selected designs with ring borders.

## System Architecture

### UI/UX Decisions
The platform features a conversational chat interface (ChatGPT-style) where interactive elements like image uploads and confirmations appear inline. Design comparisons are displayed in a responsive 3-column grid with individual cost estimates for each variant, allowing for easy side-by-side evaluation.

### Technical Implementations

#### Backend Architecture
- **Server Framework**: Express.js with TypeScript.
- **API Endpoints**:
    - `POST /api/design-requests`: Primary endpoint for asynchronous 3-design generation, returning a `jobId`.
    - `GET /api/design-requests/:jobId`: Polls the status of design generation jobs.
    - `POST /api/design-requests/:jobId/designs/:designId/regenerate`: Regenerates a single design variant with user-requested modifications. Validates adjustments, increments version, and updates modification history.
    - `POST /api/chat`: Conversational AI endpoint for natural language interaction.
    - `POST /api/generate-design`: Direct design generation (legacy).
    - `POST /api/estimate-cost`: Returns cost estimates without image generation.
    - `GET /api/contractors`: Lists contractors with filtering options.
    - `GET /api/projects`: Lists all projects for authenticated user.
    - `POST /api/projects`: Creates new project for authenticated user.
    - `GET /api/projects/:id`: Retrieves project with messages, designs, and assets.
    - `PATCH /api/projects/:id`: Updates project metadata and messages atomically using database transaction.
- **Authentication**: Replit Auth (OAuth) with support for Google, GitHub, X, Apple, and email/password. Session management using PostgreSQL session store (connect-pg-simple). Authentication middleware protects all project endpoints.
- **Middleware**: `express.json()` and `express.urlencoded()` with a 50MB payload limit for image uploads. `isAuthenticated` middleware for protected routes.
- **Data Storage**: PostgreSQL database (Neon-backed) using Drizzle ORM. Tables: sessions, users, projects, project_designs, project_messages, project_assets, contractors. Comprehensive atomic transactions ensure data integrity: `updateProjectWithMessagesDesignsAndAssets` wraps project metadata, messages, designs, and assets in single transaction. Designs and assets are linked to originating messages via `jobId` field for proper reconstruction on load. Database is single source of truth - metadata designs/assets are discarded during load to prevent stale data. Design variants include `designId`, `jobId`, `conceptPrompt`, `version`, and `modificationHistory`.

#### AI Conversation System
- **Chat Assistant**: GPT-4o-mini via OpenAI API for collecting renovation requirements, asking follow-up questions, and summarizing details.
- **Information Extraction**: Shared logic to process messages (in reverse order for recency) and extract room type, style, and budget. Budget extraction supports multiple formats: (1) currency symbols (€25000, €25,000), (2) keyword-based (budget of 25000, 25000 euro), (3) plain numbers when it's the only content in a message (25000), with enforced 1k-100k range to prevent false positives.
- **Confirmation Flow**: Button-based system ("Generate 3 Designs", "Modify Details") ensuring explicit user confirmation before design generation.

#### AI Design Generation
- **Integration**: OpenAI API via Replit AI Integrations (gpt-4o-mini for vision, gpt-image-1 for design generation).
- **Vision Analysis**: Utilizes GPT-4o-mini with vision capabilities to analyze user-uploaded kitchen photos and inspiration images, extracting layout, lighting, colors, materials, and style cues. This is used to enhance DALL-E prompts.
- **Parallel Design Variants**: Generates three unique design concepts concurrently: Classic Elegance, Modern Minimalism, and Warm Contemporary, incorporating vision analysis results. Each variant is assigned a stable `designId` (UUID) and stores its original `conceptPrompt` for regeneration.
- **Design Regeneration**: When users request modifications, the system combines the original `conceptPrompt` with user adjustments, regenerates the image using `images.edit` (or previous design image if no original photo), increments the version number, and recalculates costs. Updates are applied in-place, maintaining single-version storage per job.
- **Async Job System**: Manages design generation jobs asynchronously, tracking status (pending, analyzing, generating, completed/failed) with a 2-minute timeout.

#### Cost Estimation Engine
- **Algorithm**: Room-based cost calculator with style multipliers, providing detailed breakdowns (demolition, plumbing, electrical, flooring, cabinetry, fixtures, painting).
- **Cost Structure**: Returns total cost, labor/materials split, and itemized breakdown, adjusted for room complexity and style preferences.

### Feature Specifications
- **Editable Project Titles**: Inline title editing with pencil icon. Click to edit, save on Enter/blur. Title updates persist immediately via PATCH endpoint.
- **Comprehensive Project Persistence**: All user progress saves automatically including room type, style, budget, uploaded photos, and generated design variants. jobId-based linking ensures designs and photos correctly associate with their originating messages. Database is single source of truth on reload.
- **Side-by-Side Design Comparison**: Each design variant includes individual cost breakdowns.
- **Budget Alignment Notification**: After design generation, displays a helpful notification comparing the user's budget to market prices. Shows one of three messages based on budget scenario: (1) budget below market prices with percentage difference and adjustment suggestions, (2) budget aligns well with market prices, or (3) budget provides flexibility with room for upgrades. Only renders when all designs have valid cost data to ensure accurate guidance.
- **Iterative Design Refinement**: Users can select any of the 3 generated designs and request modifications using natural language (e.g., "make the backsplash whiter"). The system regenerates only that specific design variant, incrementing its version number (v1→v2→v3) while preserving modification history. Supports unlimited iterations for progressive refinement.
- **Image Editing**: Designs are applied directly to user-uploaded kitchen photos for realistic visualization using `openai.images.edit`. Fallback generation uses `openai.images.generate`.
- **Message-Level State Architecture**: Interactive elements and images (`kitchenPhoto`, `inspirationImages`) are isolated within individual messages for improved maintainability and to prevent coupling.
- **Image Upload Flow**: Users can upload a kitchen photo and up to 3 inspiration images, with an option to skip.
- **Error Handling**: Zod validation, try-catch blocks, appropriate HTTP status codes, and structured error responses.

## External Dependencies

### Third-Party Services
- **OpenAI API**: Integrated via Replit AI Integrations for GPT-4o-mini (conversational AI, vision analysis) and DALL-E (gpt-image-1 model for image generation).

### Key NPM Packages
- **Backend**: Express.js, OpenAI SDK, Zod, Drizzle ORM.