import { useState, useEffect } from "react";
import axios from "axios";
import {
  Activity,
  Server,
  Zap,
  Database,
  Clock,
  Terminal,
  ChevronRight,
} from "lucide-react";

const API_URL = "http://localhost:3000/api";

function App() {
  // Job State
  const [jobId, setJobId] = useState(null);
  const [jobStatus, setJobStatus] = useState(null);
  const [jobResult, setJobResult] = useState(null);
  const [isJobLoading, setIsJobLoading] = useState(false);
  const [error, setError] = useState(null);

  // Performance State
  const [perfData, setPerfData] = useState(null);
  const [isPerfLoading, setIsPerfLoading] = useState(false);
  const [lastCallType, setLastCallType] = useState(null);

  // Poll for job status
  useEffect(() => {
    let interval;
    if (jobId && jobStatus !== "completed" && jobStatus !== "failed") {
      interval = setInterval(async () => {
        try {
          const res = await axios.get(`${API_URL}/jobs/${jobId}`);
          setJobStatus(res.data.state);
          if (res.data.state === "completed") {
            setJobResult(res.data.result);
            setIsJobLoading(false);
          }
        } catch (err) {
          console.error(err);
          if (err.response && err.response.status === 404) {
            setError("Job lost (server restart?): " + err.message);
            setIsJobLoading(false);
            setJobStatus("failed");
          }
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [jobId, jobStatus]);

  const startJob = async () => {
    setIsJobLoading(true);
    setJobStatus("initializing");
    setJobResult(null);
    setError(null);
    try {
      const res = await axios.post(`${API_URL}/jobs`, {
        type: "heavy-calc",
        data: { value: 100 },
      });
      setJobId(res.data.jobId);
      setJobStatus(res.data.status);
    } catch (err) {
      console.error(err);
      setError("Failed to start job: " + (err.message || "Unknown error"));
      setIsJobLoading(false);
      setJobStatus(null);
    }
  };

  const fetchSlow = async () => {
    setIsPerfLoading(true);
    setLastCallType("DB (Slow)");
    setPerfData(null);
    setError(null);
    try {
      const res = await axios.get(`${API_URL}/heavy-data`, { timeout: 10000 });
      setPerfData(res.data);
    } catch (err) {
      console.error(err);
      setError("Fetch failed: " + (err.message || "Timeout/Error"));
    } finally {
      setIsPerfLoading(false);
    }
  };

  const fetchCached = async () => {
    setIsPerfLoading(true);
    setLastCallType("Redis (Cached)");
    setPerfData(null);
    setError(null);
    try {
      const res = await axios.get(`${API_URL}/cached-data`, { timeout: 10000 });
      setPerfData(res.data);
    } catch (err) {
      console.error(err);
      setError("Fetch failed: " + (err.message || "Timeout/Error"));
    } finally {
      setIsPerfLoading(false);
    }
  };

  return (
    <div className="container">
      <header className="fade-in">
        <h1>Server-Side Intelligence</h1>
        <p>Advanced Backend Capability Demonstration</p>
      </header>

      {error && (
        <div
          style={{
            background: "rgba(239, 68, 68, 0.2)",
            color: "#ef4444",
            padding: "1rem",
            borderRadius: "0.5rem",
            border: "1px solid #ef4444",
            marginBottom: "1rem",
          }}
        >
          <strong>Error:</strong> {error}
        </div>
      )}

      <div className="grid">
        {/* Background Tasks Module */}
        <div className="card glass fade-in" style={{ animationDelay: "0.1s" }}>
          <div className="card-header">
            <Activity
              className="text-secondary"
              size={24}
              color="var(--secondary)"
            />
            <h2 className="card-title">Background Processor</h2>
          </div>
          <p className="text-muted">
            Offload heavy computations to a Redis-backed job queue. The main
            thread remains unblocked.
          </p>

          <div className="metric">
            <span className="metric-label">Queue Status</span>
            <div className="flex items-center gap-2">
              {jobStatus ? (
                <span className={`status-badge status-${jobStatus}`}>
                  {jobStatus}
                </span>
              ) : (
                <span className="text-muted text-sm">IDLE</span>
              )}
            </div>
          </div>

          {jobResult && (
            <div className="metric fade-in">
              <span className="metric-label">Result</span>
              <span className="metric-value">{jobResult.result}</span>
            </div>
          )}

          <button
            className="btn-primary"
            onClick={startJob}
            disabled={
              isJobLoading &&
              jobStatus !== "completed" &&
              jobStatus !== "failed"
            }
          >
            {isJobLoading && jobStatus !== "completed" ? (
              <div className="loader"></div>
            ) : (
              <Terminal size={18} />
            )}
            {isJobLoading && jobStatus !== "completed"
              ? "Processing..."
              : "Dispatch Heavy Job"}
          </button>
        </div>

        {/* Caching Module */}
        <div className="card glass fade-in" style={{ animationDelay: "0.2s" }}>
          <div className="card-header">
            <Zap className="text-primary" size={24} color="var(--primary)" />
            <h2 className="card-title">Performance Lab</h2>
          </div>
          <p className="text-muted">
            Compare direct database access vs Redis caching strategies.
          </p>

          <div className="metric">
            <span className="metric-label">Last Operation</span>
            <span className="metric-value" style={{ fontSize: "0.9rem" }}>
              {lastCallType || "Waiting..."}
            </span>
          </div>

          <div className="metric">
            <span className="metric-label">Response Time</span>
            <span
              className={`metric-value ${
                perfData && perfData.duration < 100 ? "text-success" : ""
              }`}
            >
              {perfData ? `${perfData.duration}ms` : "---"}
            </span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "1rem",
            }}
          >
            <button
              className="btn-secondary"
              onClick={fetchSlow}
              disabled={isPerfLoading}
            >
              {isPerfLoading && lastCallType === "DB (Slow)" ? (
                <div className="loader"></div>
              ) : (
                <Database size={18} />
              )}
              Fetch DB
            </button>
            <button
              className="btn-primary"
              onClick={fetchCached}
              disabled={isPerfLoading}
            >
              {isPerfLoading && lastCallType === "Redis (Cached)" ? (
                <div className="loader"></div>
              ) : (
                <Zap size={18} />
              )}
              Fetch Cached
            </button>
          </div>
        </div>
      </div>

      <div className="card glass fade-in" style={{ animationDelay: "0.3s" }}>
        <div className="card-header">
          <Server size={24} color="#fff" />
          <h2 className="card-title">System Architecture</h2>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-around",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "1rem",
            marginTop: "1rem",
          }}
        >
          <div style={{ textAlign: "center" }}>
            <div
              style={{
                background: "rgba(255,255,255,0.1)",
                padding: "1rem",
                borderRadius: "0.5rem",
                marginBottom: "0.5rem",
              }}
            >
              Client (React)
            </div>
          </div>
          <ChevronRight color="var(--text-muted)" />
          <div style={{ textAlign: "center" }}>
            <div
              style={{
                background: "rgba(99, 102, 241, 0.2)",
                padding: "1rem",
                borderRadius: "0.5rem",
                marginBottom: "0.5rem",
                border: "1px solid var(--primary)",
              }}
            >
              Express API
            </div>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.5rem",
              alignItems: "center",
            }}
          >
            <span style={{ fontSize: "2rem", lineHeight: "1rem" }}>&#125;</span>
          </div>
          <div
            style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
          >
            <div
              style={{
                background: "rgba(236, 72, 153, 0.2)",
                padding: "0.8rem",
                borderRadius: "0.5rem",
                border: "1px solid var(--secondary)",
                minWidth: "150px",
                textAlign: "center",
              }}
            >
              Redis Cache
            </div>
            <div
              style={{
                background: "rgba(16, 185, 129, 0.2)",
                padding: "0.8rem",
                borderRadius: "0.5rem",
                border: "1px solid var(--success)",
                minWidth: "150px",
                textAlign: "center",
              }}
            >
              BullMQ Worker
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
