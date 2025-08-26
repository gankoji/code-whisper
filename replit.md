# Replit Configuration

## Overview

This is a TypeScript REPL (Read-Eval-Print Loop) web application that provides an online code editor and execution environment. The application allows users to write, edit, and execute TypeScript code in real-time with features like file management, console output, AI-powered code assistance, and problem detection. It's built as a full-stack application with a React frontend and Express backend, designed to provide a comprehensive coding environment similar to VS Code or other online IDEs.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript using Vite as the build tool
- **UI Library**: Radix UI components with shadcn/ui design system
- **Styling**: Tailwind CSS with custom CSS variables for theming
- **Routing**: Wouter for client-side routing (lightweight alternative to React Router)
- **State Management**: TanStack Query (React Query) for server state management
- **Code Editor**: Monaco Editor (VS Code's editor) for syntax highlighting and IntelliSense

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules
- **API Design**: RESTful endpoints with WebSocket support for real-time features
- **TypeScript Compilation**: Built-in TypeScript compiler service for code execution
- **File System**: Virtual file system with in-memory storage (MemStorage class)

### Data Storage Solutions
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **Schema**: Defined in shared/schema.ts with tables for projects, files, execution sessions, and LLM conversations
- **Development Storage**: In-memory storage implementation for development/testing
- **Session Management**: PostgreSQL session store using connect-pg-simple

### Authentication and Authorization
- **Session-based**: Uses Express sessions with PostgreSQL storage
- **Development Mode**: No authentication required for development environment
- **Cookie Management**: Secure cookie configuration for session persistence

### External Service Integrations

#### LLM Integration (Ollama)
- **Local AI**: Integrates with Ollama for local LLM inference
- **Default Model**: Llama 3.1 8B for code assistance and chat functionality
- **Features**: Code analysis, explanation, debugging suggestions, and conversational assistance
- **Connection**: REST API integration with health checking and model enumeration

#### Real-time Communication
- **WebSocket Server**: Custom WebSocket implementation for real-time features
- **Use Cases**: Live code execution feedback, collaborative editing preparation, and instant error reporting

#### Code Execution Environment
- **TypeScript Compiler**: Server-side TypeScript compilation and execution
- **Sandboxing**: VM2 for secure code execution in isolated environment
- **Output Capture**: Real-time console output, error, and warning capture
- **Line-by-line Execution**: Step-through debugging capabilities

### Key Design Patterns

#### Monorepo Structure
- **Shared Types**: Common TypeScript interfaces and schemas in shared/ directory
- **Code Reuse**: Database schemas and validation logic shared between frontend and backend
- **Type Safety**: End-to-end type safety from database to UI components

#### Component Architecture
- **Resizable Panels**: Split-pane layout with adjustable panel sizes
- **Tab System**: Multi-tab interface for console, AI chat, and problems panel
- **File Explorer**: Tree view with expand/collapse functionality for project navigation

#### Error Handling and Diagnostics
- **TypeScript Diagnostics**: Real-time syntax and type error detection
- **Problems Panel**: Centralized display of errors, warnings, and information messages
- **Console Integration**: Captured runtime errors and console outputs

#### Development Workflow
- **Hot Reloading**: Vite HMR for instant development feedback
- **Database Migrations**: Drizzle Kit for schema migrations and database management
- **Build Process**: Optimized production builds with code splitting and asset optimization

### Performance Considerations
- **Code Splitting**: Dynamic imports for Monaco Editor to reduce initial bundle size
- **Lazy Loading**: Components loaded on demand to improve startup time
- **Query Optimization**: TanStack Query for efficient data fetching and caching
- **WebSocket Efficiency**: Minimal message overhead for real-time communication