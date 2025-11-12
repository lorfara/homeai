# AI Renovation Advisor - Design Guidelines

## Design Approach

**Reference-Based Approach**: Drawing inspiration from Houzz's visual-rich platform, Airbnb's trust-building patterns, and Pinterest's discovery experience. This renovation platform requires high visual impact to inspire homeowners while maintaining functional clarity for cost estimation and contractor matching.

**Core Principles**:
- **Visual Trust**: Large, high-quality imagery to showcase renovation possibilities and contractor work
- **Progressive Disclosure**: Guide users through complex renovation planning in digestible steps
- **Transparency**: Clear cost breakdowns and contractor credentials build confidence
- **Aspirational yet Accessible**: Balance inspiring design with practical functionality for all budgets

---

## Typography

**Font Stack**: 
- Primary: Inter (400, 500, 600) - Clean, modern, excellent readability for data/costs
- Accent: Playfair Display (600, 700) - Elegant serif for hero sections and emotional impact

**Hierarchy**:
- Hero Headlines: 3xl to 5xl, Playfair Display, font-semibold
- Section Headers: 2xl to 3xl, Inter, font-semibold
- Body Text: base to lg, Inter, font-normal
- UI Labels/Buttons: sm to base, Inter, font-medium
- Cost/Numbers: lg to xl, Inter, font-semibold (tabular numbers)

---

## Layout System

**Spacing Primitives**: Use Tailwind units of **4, 6, 8, 12, 16** for consistency
- Component padding: p-6 to p-8
- Section spacing: py-16 to py-24
- Element gaps: gap-4 to gap-8
- Container max-width: max-w-7xl with px-6

**Grid Structure**:
- Desktop: 3-column grids for design galleries, 2-column for contractor cards
- Mobile: Single column stack with generous spacing

---

## Component Library

### Navigation
**Header**: Sticky top navigation with logo left, primary actions right
- CTA: "Start Project" button (prominent, always visible)
- Secondary nav: How It Works, Browse Designs, Find Contractors
- Mobile: Hamburger menu with full-screen overlay

### Hero Section
**Design Gallery Hero**: Full-width carousel or masonry grid showcasing stunning before/after renovations
- Height: 70vh to 85vh with subtle parallax on scroll
- Overlay: Centered headline with primary CTA and quick-start wizard button
- Background: Blur effect behind text for readability

### Conversational AI Interface
**Chat-Style Wizard**: Modal or side panel with message bubbles
- User inputs: Light background, right-aligned
- AI responses: Slightly darker, left-aligned with avatar
- Input field: Sticky at bottom with auto-resize
- Progress indicator: Stepped progression (1/5, 2/5, etc.)

### Design Visualization Cards
**Before/After Comparison**: 
- Split-screen slider or stacked cards
- Large imagery (aspect ratio 4:3 or 16:9)
- Subtle drop shadow and rounded corners (rounded-lg)
- Hover: Gentle lift effect with increased shadow

### Cost Estimation Display
**Breakdown Tables**: Clean, scannable cost summaries
- Row items: Room name, scope, materials, labor, total
- Totals: Emphasized with heavier font weight and border-top
- Visual indicators: Green for budget-friendly, amber for mid-range, no colors for premium

### Contractor Cards
**Trust-First Layout**:
- Large profile photo (circular, 80px to 100px)
- Star ratings prominent (use star icons from Heroicons)
- Key credentials: Years experience, projects completed, certifications
- Portfolio thumbnails (3-4 small images in grid)
- Primary CTA: "Request Quote" button

### Project Dashboard
**Timeline View**: Horizontal or vertical timeline with milestones
- Phases: Planning → Design → Contractor Selection → Execution
- Status indicators: Checkmark icons for completed, current step highlighted
- Budget tracker: Progress bar showing spent vs. allocated

### Photo Upload
**Drag-and-Drop Zone**: 
- Dashed border with upload icon
- Preview thumbnails in grid after upload
- Remove button overlaid on hover
- Support for multiple photos per room

---

## Page Layouts

### Homepage
1. Hero: Full-width design gallery with inspiring renovations (70vh)
2. How It Works: 3-column process (Chat → Design → Connect)
3. Featured Designs: Masonry grid of popular renovation styles
4. Cost Calculator Teaser: Interactive preview with "Get Started" CTA
5. Social Proof: Contractor count, successful projects, testimonials (2-column)
6. Footer: Newsletter, quick links, trust badges

### Renovation Wizard (Multi-Step Flow)
- Step 1: Room selection with visual icons
- Step 2: Style quiz with large imagery for each style option
- Step 3: Budget slider with real-time cost estimates
- Step 4: AI design generation with loading state
- Step 5: Results with design mockups and cost breakdown

### Contractor Directory
- Filter sidebar: Location, specialization, rating, availability
- Main grid: 2-column cards on desktop, stacked on mobile
- Each card: Portfolio preview, ratings, quick stats, CTA

---

## Images

**Hero Section**: High-quality, professionally staged renovation before/after comparison (kitchen or living room). 70vh height, subtle overlay gradient for text legibility. Buttons with backdrop-blur-sm background.

**Design Gallery**: 8-12 diverse renovation examples across rooms (kitchens, bathrooms, living rooms). Mix of modern, traditional, and Scandinavian styles. Aspect ratio 4:3, optimized for web.

**Contractor Profiles**: Professional headshots and portfolio work images. Each contractor shows 3-4 completed projects.

**Style Quiz**: Large imagery for each style option (modern: clean lines, Scandinavian: light wood, industrial: exposed brick, traditional: classic molding).

---

## Animations

**Minimal, Purposeful Motion**:
- Hero: Subtle fade-in on page load
- Cards: Gentle hover lift (translateY -4px, transition 200ms)
- Wizard progression: Smooth slide transitions between steps
- Cost calculator: Number count-up animation for totals
- Loading states: Skeleton screens for AI generation

---

## Mobile Considerations

- Sticky CTA button at bottom of screen for key actions
- Collapsible filters with bottom sheet on mobile
- Touch-friendly card sizes (minimum 48px tap targets)
- Optimized image sizes for mobile bandwidth

---

This design balances inspirational visual storytelling with practical renovation planning tools, building trust through transparency while maintaining an elevated, professional aesthetic that positions the platform as the premier renovation solution in the Netherlands market.