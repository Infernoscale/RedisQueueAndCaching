const { Worker } = require("bullmq");
const Redis = require("ioredis");

const redis = new Redis({
  host: "localhost",
  port: 6379,
  maxRetriesPerRequest: null,
});

console.log("Worker started, listening for jobs...");

const worker = new Worker(
  "heavy-tasks",
  async (job) => {
    console.log(`Processing job ${job.id} of type ${job.name}`);

    // Simulate heavy processing steps
    const totalSteps = 5;
    for (let i = 1; i <= totalSteps; i++) {
      await new Promise((resolve) => setTimeout(resolve, 1000)); // 1 sec per step
      await job.updateProgress((i / totalSteps) * 100);
      console.log(`Job ${job.id}: Step ${i}/${totalSteps} complete`);
    }

    return { result: "Job processed successfully", processedAt: new Date() };
  },
  { connection: redis }
);

worker.on("completed", (job) => {
  console.log(`Job ${job.id} has completed!`);
});

worker.on("failed", (job, err) => {
  console.log(`Job ${job.id} has failed with ${err.message}`);
});
