const express = require("express");
const morgan = require("morgan");
const cors = require("cors");
const { Queue, Worker } = require("bullmq");
const Redis = require("ioredis");

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(morgan("dev"));
app.use(express.json());

// State for Fallback
let useRedis = true;
let redisClient;
let jobQueue;
const memoryCache = new Map();
const memoryQueue = [];

// Initialize Redis
// Initialize Redis
async function initRedis() {
  try {
    redisClient = new Redis({
      host: "localhost",
      port: 6379,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
      lazyConnect: true,
    });

    redisClient.on("error", (err) => {
      if (useRedis) {
        console.warn("Redis error (switching to memory):", err.message);
        useRedis = false;
      }
    });

    await redisClient.connect();
    await redisClient.ping();
    console.log("Connected to Redis");

    // Setup BullMQ
    jobQueue = new Queue("heavy-tasks", { connection: redisClient });

    // Setup Worker
    new Worker(
      "heavy-tasks",
      async (job) => {
        console.log(`Processing job ${job.id} via Redis Queue`);
        const totalSteps = 5;
        for (let i = 1; i <= totalSteps; i++) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          await job.updateProgress((i / totalSteps) * 100);
        }
        return { result: "Job processed successfully (Redis)" };
      },
      { connection: redisClient }
    );
  } catch (e) {
    console.warn(
      "Could not connect to Redis initially, using in-memory mode:",
      e.message
    );
    useRedis = false;
    if (redisClient) {
      try {
        redisClient.disconnect();
      } catch (err) {}
    }
  }
}

// Routes
// 1. Background Jobs
app.post("/api/jobs", async (req, res) => {
  try {
    const { type, data } = req.body;

    if (useRedis && jobQueue) {
      try {
        const job = await jobQueue.add(type || "default", data || {});
        return res.json({
          jobId: job.id,
          message: "Job added to Redis queue",
          status: "pending",
        });
      } catch (e) {
        console.error("Redis add failed", e);
        // Fallback to memory if add fails
      }
    }

    // In-memory fallback
    const jobId = Date.now().toString();
    const job = { id: jobId, status: "pending", result: null, progress: 0 };
    memoryQueue.push(job);

    // Simulate processing
    setTimeout(async () => {
      try {
        job.status = "active";
        console.log(`Processing job ${jobId} (In-Memory)`);
        for (let i = 1; i <= 5; i++) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          job.progress = (i / 5) * 100;
        }
        job.status = "completed";
        job.result = "Job processed successfully (In-Memory)";
        console.log(`Job ${jobId} completed`);
      } catch (e) {
        job.status = "failed";
        console.error(`Job ${jobId} failed:`, e);
      }
    }, 100);

    res.json({
      jobId,
      message: "Job added to in-memory queue",
      status: "pending",
    });
  } catch (err) {
    console.error("Handler error:", err);
    res
      .status(500)
      .json({ error: "Internal Server Error", details: err.message });
  }
});

app.get("/api/jobs/:id", async (req, res) => {
  const { id } = req.params;

  if (useRedis && jobQueue) {
    try {
      const job = await jobQueue.getJob(id);
      if (job) {
        const state = await job.getState();
        const result = job.returnvalue;
        return res.json({ id: job.id, state, result });
      }
    } catch (e) {}
  }

  // Check memory
  const job = memoryQueue.find((j) => j.id === id);
  if (job) {
    return res.json({
      id: job.id,
      state: job.status,
      result: { result: job.result },
    });
  }

  res.status(404).json({ error: "Job not found" });
});

// 2. Slow Endpoint
app.get("/api/heavy-data", async (req, res) => {
  const start = Date.now();
  setTimeout(() => {
    res.json({
      data: "This data was expensive to compute!",
      duration: Date.now() - start,
    });
  }, 2000);
});

// 3. Cached Endpoint
app.get("/api/cached-data", async (req, res) => {
  const cacheKey = "heavy-data-cache";

  // Try Redis
  if (useRedis && redisClient) {
    try {
      const cached = await redisClient.get(cacheKey);
      if (cached) {
        console.log("Redis Cache hit");
        return res.json({
          source: "cache (Redis)",
          duration: 5,
          ...JSON.parse(cached),
        });
      }
    } catch (e) {}
  } else {
    // Try Memory
    if (memoryCache.has(cacheKey)) {
      const cached = memoryCache.get(cacheKey);
      // Check expiry (simple implementation)
      if (Date.now() < cached.expiry) {
        console.log("Memory Cache hit");
        return res.json({
          source: "cache (Memory)",
          duration: 5,
          ...cached.data,
        });
      }
      memoryCache.delete(cacheKey);
    }
  }

  console.log("Cache miss");
  const start = Date.now();

  setTimeout(async () => {
    const data = {
      data: "This data is now cached!",
      timestamp: new Date().toISOString(),
    };

    const responseData = {
      source: "db",
      duration: Date.now() - start,
      ...data,
    };

    // Store in cache
    if (useRedis && redisClient) {
      try {
        await redisClient.set(cacheKey, JSON.stringify(data), "EX", 60);
      } catch (e) {}
    } else {
      memoryCache.set(cacheKey, { data, expiry: Date.now() + 60000 });
    }

    res.json(responseData);
  }, 2000);
});

// Start
initRedis().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Mode: ${useRedis ? "Redis" : "In-Memory Fallback"}`);
  });
});
