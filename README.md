# Redis Queue and Caching

A full-stack application demonstrating asynchronous background job processing with **BullMQ** and **Redis (`ioredis`)**, complete with an automatic in-memory fallback and a **React + Vite** client.

## Features
- Background job queue and worker powered by **BullMQ** and **Redis**
- Automatic fallback to an in-memory queue and cache when Redis is unavailable
- Request logging with `morgan` and CORS support
- React 19 + Vite frontend with Axios and Lucide icons

## Tech Stack
- **Server:** Node.js, Express 5, BullMQ, ioredis, Morgan, CORS
- **Client:** React 19, Vite, Axios, Lucide React

## Getting Started

### Start the Server
```bash
cd server
npm install
npm start
```

To run the standalone worker (when using Redis):
```bash
cd server
npm run worker
```

### Start the Client
```bash
cd client
npm install
npm run dev
```
