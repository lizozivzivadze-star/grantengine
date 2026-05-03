"use client";
import { useState } from "react";

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [opportunities, setOpportunities] = useState<any[]>([]);
  const [error, setError] = useState("");

  const runScan = async () => {
    setLoading(true);
    setError("");
    setOpportunities([]);
    try {
      const res = await fetch("/api/scan", { method: "POST" });
      const data = await res.json();
      if (data.error) setError(data.error);
      else setOpportunities(data.opportunities);
    } catch {
      setError("Something went wrong. Try again.");
    }
    setLoading(false);
  };

  const downloadTxt = () => {
    const lines = opportunities.map((op, i) =>
      `#${i + 1}\n${op.title}\n${op.rationale}\n${op.url}\n${"─".repeat(60)}`
    );
    const content = `GRANTENGINE SCAN RESULTS\n${"═".repeat(60)}\n\n${lines.join("\n\n")}`;
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "grantengine-results.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-3xl mx-auto">

        <div className="mb-10">
          <h1 className="text-5xl font-bold tracking-tight mb-2" style={{fontFamily: "'Inter', sans-serif", background: "linear-gradient(135deg, #16a34a, #15803d, #166534)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent"}}>
            GRANTENGINE
          </h1>
          <p className="text-gray-500 text-base">
            Scans the internet for defense grants, NATO challenges, and funded
            competitions ranked by relevance to your profile.
          </p>
        </div>

        <div className="flex gap-3 mb-10">
          <button
            onClick={runScan}
            disabled={loading}
            className="bg-green-600 hover:bg-green-500 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold px-6 py-3 rounded-lg transition text-sm"
          >
            {loading ? "Scanning... (~30 seconds)" : "Run Scan"}
          </button>

          {opportunities.length > 0 && (
            <button
              onClick={downloadTxt}
              className="bg-white hover:bg-gray-100 text-gray-700 font-semibold px-6 py-3 rounded-lg transition text-sm border border-gray-200"
            >
              Download Results
            </button>
          )}
        </div>

        {loading && (
          <div className="text-center py-16">
            <div className="text-gray-400 text-sm mb-2">Searching NATO, EDF, EU portals...</div>
            <div className="text-gray-300 text-xs">Analyzing each result with AI</div>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 rounded-lg p-4 mb-4 text-sm">
            {error}
          </div>
        )}

        {opportunities.length > 0 && (
          <div className="mb-4 text-sm text-gray-400">
            {opportunities.length} opportunities found — sorted by relevance
          </div>
        )}

        <div className="flex flex-col gap-3">
          {opportunities.map((op, i) => (
            <div key={i} className="bg-white border border-gray-200 rounded-xl p-5">
              <h2 className="text-gray-900 font-semibold text-base mb-1 leading-snug">
                {op.title}
              </h2>
              <p className="text-gray-500 text-sm mb-3 leading-relaxed">
                {op.rationale}
              </p>
              
                <a href={op.url} target="_blank" rel="noopener noreferrer" className="text-green-600 text-sm hover:underline font-medium">Open opportunity</a>
            </div>
          ))}
        </div>

      </div>
    </main>
  );
}