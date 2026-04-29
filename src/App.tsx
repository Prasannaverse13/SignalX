import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { GoogleGenAI, Type } from "@google/genai";
import { 
  Search, 
  Sparkles, 
  Brain, 
  Activity, 
  BarChart3, 
  AlertTriangle, 
  ArrowUp, 
  Minus, 
  Rss, 
  Globe,
  Loader2,
  Bell, 
  BellRing, 
  Trash2, 
  X,
  Download,
  Twitter
} from "lucide-react";

// Initialize Gemini SDK
const ai = new GoogleGenAI({ apiKey: (process.env as any).GEMINI_API_KEY });

interface Alert {
  id: string;
  symbol: string;
  type: "price" | "sentiment";
  threshold: number;
  condition: "above" | "below";
  triggered?: boolean;
}

interface NewsSentiment {
  score: number;
  summary: string;
  headlines: string[];
}

interface MarketData {
  live_data: {
    stock_price: number;
    interest_rate: number;
    polymarket_sentiment: number;
  };
  prediction: string;
  confidence: number;
  key_signals: string[];
  risk_factors: string[];
  summary: string;
  symbol?: string;
  updatedAt: string;
  history?: { name: string; price: number }[];
  news_sentiment?: NewsSentiment;
  status?: "SUCCESS" | "THROTTLED" | "FAILED" | "ANALYZING";
}

export default function App() {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [comparisonData, setComparisonData] = useState<MarketData[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [timeframe, setTimeframe] = useState<"1D" | "7D" | "30D" | "90D">("1D");
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  const [activeNotifications, setActiveNotifications] = useState<string[]>([]);

  const addNotification = (message: string) => {
    setActiveNotifications(prev => [...prev, message]);
    setTimeout(() => {
      setActiveNotifications(prev => prev.filter(m => m !== message));
    }, 5000);
  };

  const checkAlerts = (newData: MarketData) => {
    alerts.forEach(alert => {
      if (alert.symbol.toUpperCase() === newData.symbol?.toUpperCase() && !alert.triggered) {
        let triggered = false;
        if (alert.type === "price") {
          if (alert.condition === "above" && newData.live_data.stock_price >= alert.threshold) triggered = true;
          if (alert.condition === "below" && newData.live_data.stock_price <= alert.threshold) triggered = true;
        } else if (alert.type === "sentiment") {
          if (alert.condition === "above" && newData.live_data.polymarket_sentiment >= alert.threshold) triggered = true;
          if (alert.condition === "below" && newData.live_data.polymarket_sentiment <= alert.threshold) triggered = true;
        }

        if (triggered) {
          addNotification(`ALERT: ${alert.symbol} ${alert.type} has crossed ${alert.threshold}!`);
          setAlerts(prev => prev.map(a => a.id === alert.id ? { ...a, triggered: true } : a));
        }
      }
    });
  };

  const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  const getGeminiIntelligence = async (query: string, period: string = "1D", retryCount = 0): Promise<Partial<MarketData> | null> => {
    const prompt = `
      Perform a deep-dive real-time analysis for: ${query} over a ${period} period.
      Use Google Search results to find the most recent:
      1. Current price or value indicator.
      2. Macro indicators (interest rates, inflation impact).
      3. Global news sentiment.
      4. At least 8 specific Intelligence Signals (e.g., "Unusual whale activity in options," "Supply chain breakthroughs," "Regulatory clearance in Asia").
      5. At least 8 specific Risk Factors (e.g., "Impending litigation," "Macro liquidity dry-up," "Competitive displacement").
      6. A 2-sentence executive summary synthesizing current volatility.
      7. A historical trend array of 15 data points for the timeframe.

      Return ONLY a JSON object:
      {
        "symbol": "TICKER",
        "live_data": {
          "stock_price": 0.0,
          "interest_rate": 0.0,
          "polymarket_sentiment": 0.0
        },
        "prediction": "STANCE",
        "confidence": 0.0,
        "key_signals": ["Signal 1", "Signal 2", "Signal 3", "Signal 4", "Signal 5", "Signal 6", "Signal 7", "Signal 8"],
        "risk_factors": ["Risk 1", "Risk 2", "Risk 3", "Risk 4", "Risk 5", "Risk 6", "Risk 7", "Risk 8"],
        "summary": "...",
        "history": [{"name": "Label", "price": 0.0}, ...],
        "news_sentiment": {
          "score": 0.0,
          "summary": "...",
          "headlines": ["...", "...", "..."]
        }
      }
    `;

    try {
      const response = await ai.models.generateContent({
        model: "gemini-flash-latest",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
          tools: [{ googleSearch: {} } as any],
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              symbol: { type: Type.STRING },
              live_data: {
                type: Type.OBJECT,
                properties: {
                  stock_price: { type: Type.NUMBER },
                  interest_rate: { type: Type.NUMBER },
                  polymarket_sentiment: { type: Type.NUMBER }
                }
              },
              prediction: { type: Type.STRING },
              confidence: { type: Type.NUMBER },
              key_signals: { type: Type.ARRAY, items: { type: Type.STRING } },
              risk_factors: { type: Type.ARRAY, items: { type: Type.STRING } },
              summary: { type: Type.STRING },
              history: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    price: { type: Type.NUMBER }
                  }
                }
              },
              news_sentiment: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.NUMBER },
                  summary: { type: Type.STRING },
                  headlines: { type: Type.ARRAY, items: { type: Type.STRING } }
                }
              }
            }
          }
        }
      });
      
      const text = response.text;
      return JSON.parse(text || "{}");
    } catch (err: any) {
      if (err?.message?.includes("429") || err?.message?.includes("RESOURCE_EXHAUSTED")) {
        if (retryCount < 3) {
          const delay = Math.pow(2, retryCount) * 2000;
          addNotification(`High AI demand. Retrying for ${query} in ${delay/1000}s...`);
          await sleep(delay);
          return getGeminiIntelligence(query, period, retryCount + 1);
        }
      } else if (err?.message?.includes("404") || err?.message?.includes("NOT_FOUND")) {
        addNotification(`Model updating. Switching to stable signal engine...`);
        // We already updated the model, but this handles any transients
      }
      console.error("Gemini intelligence enrichment failed:", err);
      return null;
    }
  };

  const handleAnalyze = async (symbol: string = searchQuery, period: "1D" | "7D" | "30D" | "90D" = timeframe, isRefresh = false) => {
    if (!symbol) return;
    
    // Check if symbol already exists when ADDING (not refreshing)
    if (!isRefresh && comparisonData.some(d => d.symbol?.toUpperCase() === symbol.toUpperCase())) {
      setError(`${symbol.toUpperCase()} is already in comparison.`);
      return;
    }

    if (!isRefresh && comparisonData.length >= 3) {
      setError("Maximum 3 stocks can be compared at once.");
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setTimeframe(period);

    // Shared update function to merge data incrementally
    const generateHeuristics = (base: MarketData | null) => {
      if (!base) return { signals: ["Initializing signal discovery..."], risks: ["Bootstrapping risk parameters..."] };
      
      const isBullish = (base.prediction?.toLowerCase().includes("growth") || base.live_data.polymarket_sentiment > 0.5);
      const isMacroTight = base.live_data.interest_rate > 3.5;

      const signals = isBullish 
        ? ["Positive sentiment bias detected in prediction markets", "Buying pressure accumulating on recent price handles", "Favorable technical divergence emerging"]
        : ["Speculative caution observed in signal channels", "Neutral consolidation pattern forming", "Volatility compression ahead of next macro cycle"];
      
      const risks = isMacroTight
        ? ["Liquidity tightening due to high interest rate environment", "Macro yield sensitivity increasing", "Potential for valuation compression"]
        : ["Standard market volatility risks", "Competitive displacement vectors", "Regulatory landscape shifts"];

      return { signals, risks };
    };

    const updateMergedData = (base: MarketData | null, gemini: Partial<MarketData> | null, status: "SUCCESS" | "THROTTLED" | "FAILED" | "ANALYZING") => {
      const heuristics = generateHeuristics(base);
      
      const merged: MarketData = {
        symbol: base?.symbol || gemini?.symbol || symbol.toUpperCase(),
        live_data: {
          stock_price: base?.live_data?.stock_price ?? gemini?.live_data?.stock_price ?? 0,
          interest_rate: base?.live_data?.interest_rate ?? gemini?.live_data?.interest_rate ?? 0,
          polymarket_sentiment: base?.live_data?.polymarket_sentiment ?? gemini?.live_data?.polymarket_sentiment ?? 0,
        },
        prediction: gemini?.prediction || base?.prediction || (base ? "NEUTRAL" : "FETCHING..."),
        confidence: gemini?.confidence || base?.confidence || 0.5,
        key_signals: (gemini?.key_signals && gemini.key_signals.length > 0) 
          ? gemini.key_signals 
          : (base?.key_signals && base.key_signals.length > 0) 
            ? base.key_signals 
            : status === "ANALYZING" ? heuristics.signals : ["Intelligence feed temporarily unavailable."],
        risk_factors: (gemini?.risk_factors && gemini.risk_factors.length > 0) 
          ? gemini.risk_factors 
          : (base?.risk_factors && base.risk_factors.length > 0) 
            ? base.risk_factors 
            : status === "ANALYZING" ? heuristics.risks : ["Risk mitigation analysis delayed."],
        summary: gemini?.summary || base?.summary || (status === "ANALYZING" ? "Engaging Gemini Intelligence Engine for deep signal synthesis..." : "AI SignalX enrichment is currently unavailable."),
        history: (gemini?.history && gemini.history.length > 0) 
          ? gemini.history 
          : (base?.history && base.history.length > 0) 
            ? base.history 
            : Array.from({ length: 15 }, (_, i) => ({ name: `Pt ${i+1}`, price: (base?.live_data?.stock_price ?? (gemini?.live_data?.stock_price ?? 0)) })),
        news_sentiment: gemini?.news_sentiment || base?.news_sentiment || { score: 0.5, summary: status === "ANALYZING" ? "Processing global news sentiment..." : "News aggregation throttled.", headlines: [] },
        updatedAt: new Date().toLocaleTimeString(),
        status: status === "ANALYZING" ? "ANALYZING" : (gemini ? "SUCCESS" : (base ? "FAILED" : "THROTTLED"))
      };

      setComparisonData(prev => {
        const index = prev.findIndex(d => d.symbol?.toUpperCase() === merged.symbol?.toUpperCase());
        if (index >= 0) {
          const next = [...prev];
          next[index] = merged;
          return next;
        }
        return [...prev, merged];
      });

      if (status !== "ANALYZING") {
        checkAlerts(merged);
      }
    };

    try {
      let finalBase: MarketData | null = null;
      let finalGemini: Partial<MarketData> | null = null;

      // Start Gemini in background but don't await yet if we want base first
      const geminiPromise = getGeminiIntelligence(symbol, period);

      // 1. Fetch from base API first (usually faster)
      try {
        const baseResponse = await fetch("/api/predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ symbol })
        });
        if (baseResponse.ok) {
          finalBase = await baseResponse.json();
          // Update UI with base data immediately and stop global loading
          updateMergedData(finalBase, null, "ANALYZING");
          setIsAnalyzing(false); 
        }
      } catch (err) {
        console.warn("Base API failed:", err);
      }

      // 2. Wait for Gemini to finish
      finalGemini = await geminiPromise;

      if (!finalBase && !finalGemini) {
        throw new Error("AI Signal Limit exceeded. Please try again in 60s.");
      }

      // 3. Final merge
      updateMergedData(finalBase, finalGemini, finalGemini ? "SUCCESS" : "FAILED");
      
      setSearchQuery("");
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Unable to fetch data. Try again.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const removeSymbol = (symbol: string) => {
    setComparisonData(prev => prev.filter(d => d.symbol?.toUpperCase() !== symbol.toUpperCase()));
  };

  const exportToCSV = () => {
    if (comparisonData.length === 0) return;
    
    let csvContent = "Symbol,Price,Sentiment,InterestRate,Prediction,Confidence,Timestamp,History(Time:Price)\n";
    
    comparisonData.forEach(d => {
      const historyStr = (d.history || []).map(h => `${h.name}:${h.price}`).join("|");
      const row = [
        d.symbol,
        d.live_data.stock_price,
        d.live_data.polymarket_sentiment,
        d.live_data.interest_rate,
        d.prediction,
        d.confidence,
        d.updatedAt,
        `"${historyStr}"`
      ].join(",");
      csvContent += row + "\n";
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `signalx_report_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addNotification("Report exported as CSV successfully.");
  };

  const shareToTwitter = (d: MarketData) => {
    const text = `🚀 SignalX Alpha Report: $${d.symbol}\n\nPrediction: ${d.prediction} (Conf: ${d.confidence.toFixed(2)})\n\nSignal: "${d.summary.slice(0, 120)}..."\n\nAnalyzed via #SignalX #MarketAlpha #Trading`;
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank");
  };

  const shareCombinedToTwitter = () => {
    if (comparisonData.length === 0) return;
    const symbols = comparisonData.map(d => `$${d.symbol}`).join(", ");
    const predictions = comparisonData.map(d => `${d.symbol}: ${d.prediction}`).join(" | ");
    const text = `📊 SignalX Comparative Alpha\n\nAssets: ${symbols}\n\nPredictions: ${predictions}\n\nAnalyzing live market signals via #SignalX #Alpha #Investing`;
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank");
  };

  const getPredictionColor = (prediction: string) => {
    const p = (prediction || "").toLowerCase();
    if (p.includes("growth") || p.includes("up") || p.includes("bullish") || p.includes("positive") || p.includes("breakout")) return "text-[#4ADE80]";
    if (p.includes("decline") || p.includes("down") || p.includes("bearish") || p.includes("negative") || p.includes("risk")) return "text-error";
    return "text-gray-400";
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { 
      opacity: 1,
      transition: { 
        staggerChildren: 0.1 
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20, scale: 0.95 },
    visible: { 
      opacity: 1, 
      y: 0, 
      scale: 1,
      transition: {
        type: "spring",
        stiffness: 260,
        damping: 20
      }
    }
  };

  return (
    <div className="min-h-screen bg-background text-on-surface selection:bg-primary/30">
      {/* Notifications */}
      <div className="fixed top-24 right-8 z-[100] flex flex-col gap-2">
        <AnimatePresence>
          {activeNotifications.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.5 }}
              className="flex items-center gap-3 rounded-lg bg-primary/90 px-4 py-3 text-sm font-bold text-white shadow-lg backdrop-blur-md"
            >
              <BellRing className="h-4 w-4 animate-bounce" />
              {msg}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Alert Modal */}
      <AnimatePresence>
        {isAlertModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0a0a0a] p-8"
            >
              <div className="mb-6 flex items-center justify-between">
                <h3 className="text-xl font-bold text-white">Market Alerts</h3>
                <button onClick={() => setIsAlertModalOpen(false)}><X className="h-5 w-5 text-gray-500 hover:text-white" /></button>
              </div>

              <div className="mb-8 space-y-4">
                <div className="rounded-xl bg-white/5 p-4">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-gray-500">Active Alerts</p>
                  {alerts.length === 0 ? (
                    <p className="text-sm text-gray-600">No active alerts set.</p>
                  ) : (
                    <div className="space-y-2">
                      {alerts.map(alert => (
                        <div key={alert.id} className="flex items-center justify-between rounded-lg bg-black/40 p-3">
                          <div className="text-sm">
                            <span className="font-bold text-primary">{alert.symbol}</span> {alert.type} {alert.condition} {alert.threshold}
                            {alert.triggered && <span className="ml-2 text-[10px] text-green-500 uppercase font-black tracking-tighter">(Triggered)</span>}
                          </div>
                          <button 
                            onClick={() => setAlerts(prev => prev.filter(a => a.id !== alert.id))}
                            className="text-gray-500 hover:text-error"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <form className="space-y-4" onSubmit={(e) => {
                  e.preventDefault();
                  const formData = new FormData(e.currentTarget);
                  const newAlert: Alert = {
                    id: Math.random().toString(36).substr(2, 9),
                    symbol: (formData.get("symbol") as string || searchQuery).toUpperCase(),
                    type: formData.get("type") as any,
                    threshold: parseFloat(formData.get("threshold") as string),
                    condition: formData.get("condition") as any,
                  };
                  setAlerts(prev => [...prev, newAlert]);
                  e.currentTarget.reset();
                }}>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] font-bold uppercase text-gray-500">Symbol</label>
                      <input name="symbol" defaultValue={searchQuery} placeholder="e.g. NVDA" className="rounded-lg bg-white/5 border-none p-2 text-sm text-white focus:ring-1 focus:ring-primary" required />
                    </div>
                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] font-bold uppercase text-gray-500">Type</label>
                      <select name="type" className="rounded-lg bg-white/5 border-none p-2 text-sm text-white focus:ring-1 focus:ring-primary">
                        <option value="price">Price ($)</option>
                        <option value="sentiment">Sentiment (0-1)</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] font-bold uppercase text-gray-500">Condition</label>
                      <select name="condition" className="rounded-lg bg-white/5 border-none p-2 text-sm text-white focus:ring-1 focus:ring-primary">
                        <option value="above">Above</option>
                        <option value="below">Below</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] font-bold uppercase text-gray-500">Value</label>
                      <input name="threshold" type="number" step="0.01" className="rounded-lg bg-white/5 border-none p-2 text-sm text-white focus:ring-1 focus:ring-primary" required />
                    </div>
                  </div>
                  <button type="submit" className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-white transition-opacity hover:opacity-90">Create Alert</button>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <header className="fixed top-0 z-50 w-full liquid-glass transition-all duration-500">
        <div className="mx-auto grid max-w-(--spacing-container-max) grid-cols-3 items-center px-8 py-4">
          <div className="text-xl font-black italic tracking-tighter text-white">SignalX</div>
          
          <nav className="flex justify-center gap-8">
            {["Market Insights", "Alpha Feed", "About"].map((link) => (
              <a 
                key={link} 
                href="#" 
                className="text-xs font-bold tracking-[0.2em] uppercase text-on-surface-variant transition-all hover:scale-105 hover:text-white"
              >
                {link}
              </a>
            ))}
          </nav>

          <div className="flex justify-end items-center gap-4">
            <button 
              onClick={() => setIsAlertModalOpen(true)}
              className="relative rounded-full bg-white/5 p-2 transition-colors hover:bg-white/10"
            >
              <Bell className="h-5 w-5 text-on-surface-variant" />
              {alerts.some(a => !a.triggered) && (
                <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-primary shadow-[0_0_8px_#b3c5ff]"></span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-(--spacing-container-max) px-8 pt-32 pb-16">
        {/* Hero Section */}
        <section className="mx-auto mb-24 max-w-4xl text-center">
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 font-display text-5xl font-semibold tracking-tight text-white lg:text-6xl"
          >
            Ask the market. Get intelligence.
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mx-auto mb-12 max-w-2xl text-xl text-on-surface-variant opacity-80"
          >
            SignalX combines real-time market data, macro signals, and prediction intelligence to generate AI-powered insights.
          </motion.p>

          {/* Search Bar */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
            className="group relative"
          >
            <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-primary to-secondary blur opacity-20 transition duration-1000 group-focus-within:opacity-40"></div>
            <div className="glass relative flex flex-col gap-2 rounded-2xl p-2">
              <div className="flex items-center gap-4">
                <Search className="ml-4 h-5 w-5 text-outline" />
                <input 
                  type="text" 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAnalyze()}
                  placeholder={comparisonData.length === 0 ? "Analyze NVDA, Tesla, or any market signal..." : "Add another symbol to compare (max 3)..."}
                  className="w-full border-none bg-transparent py-3 text-base text-white placeholder:text-gray-600 focus:ring-0"
                />
                <button 
                  onClick={() => handleAnalyze()}
                  disabled={isAnalyzing || !searchQuery}
                  className="flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-xs font-semibold tracking-widest uppercase text-on-primary transition-all hover:opacity-90 active:scale-95 disabled:opacity-50"
                >
                  {isAnalyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {isAnalyzing ? "Analyzing..." : comparisonData.length > 0 ? "Add" : "Analyze"}
                </button>
              </div>
              
              {comparisonData.length > 0 && (
                <div className="flex flex-wrap gap-2 px-4 pb-2">
                  {comparisonData.map((d) => (
                    <motion.div 
                      layout
                      key={d.symbol}
                      className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-[10px] font-black tracking-tighter uppercase transition-colors ${d.status === 'THROTTLED' ? 'bg-error/20 text-error' : d.status === 'ANALYZING' ? 'bg-primary/20 text-primary animate-pulse' : 'bg-white/10 text-white'}`}
                    >
                      {d.status === 'THROTTLED' ? <AlertTriangle className="h-3 w-3" /> : d.status === 'ANALYZING' ? <Loader2 className="h-3 w-3 animate-spin text-primary" /> : <Sparkles className="h-3 w-3 text-primary" />}
                      {d.symbol}
                      {d.status === 'ANALYZING' && <span className="text-[8px] font-bold opacity-60 ml-1">ENRICHING...</span>}
                      {d.status === 'THROTTLED' && (
                        <button 
                          onClick={() => handleAnalyze(d.symbol, timeframe, true)} 
                          className="ml-1 hover:scale-110 active:scale-95"
                          title="Retry AI Analysis"
                        >
                          <Loader2 className={`h-3 w-3 ${isAnalyzing ? 'animate-spin' : ''}`} />
                        </button>
                      )}
                      <button onClick={() => removeSymbol(d.symbol!)} className="ml-1 text-gray-500 hover:text-white">
                        <X className="h-3 w-3" />
                      </button>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>

          <AnimatePresence>
            {error && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-4 text-xs font-semibold tracking-wide text-error"
              >
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Trending */}
          <div className="mt-6 flex justify-center gap-4">
            <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-gray-500">Trending:</span>
            {[
              { label: "#NVDA", color: "text-primary" },
              { label: "#FED_PIVOT", color: "text-secondary" },
              { label: "#BTC_HALVING", color: "text-tertiary" }
            ].map((tag) => (
              <span 
                key={tag.label} 
                onClick={() => setSearchQuery(tag.label.replace("#", ""))}
                className={`cursor-pointer text-[10px] font-semibold tracking-[0.05em] uppercase transition-colors hover:underline ${tag.color}`}
              >
                {tag.label}
              </span>
            ))}
          </div>
        </section>

        {/* Results Grid */}
        <AnimatePresence mode="wait">
          {!isAnalyzing || comparisonData.length > 0 ? (
            <motion.div key="content" className="space-y-6">
            {comparisonData.length > 0 && (
                <div className="flex flex-col items-center justify-center gap-4">
                  <div className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.1em] uppercase text-on-surface-variant/60">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#4ADE80] opacity-75"></span>
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-[#4ADE80]"></span>
                    </span>
                    Live comparative feed • Updates synthesized locally
                  </div>
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={exportToCSV}
                      className="flex items-center gap-2 rounded-full bg-white/5 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-gray-400 transition-all hover:bg-white/10 hover:text-white"
                    >
                      <Download className="h-3 w-3 text-primary" />
                      Export CSV
                    </button>
                    <button 
                      onClick={shareCombinedToTwitter}
                      className="flex items-center gap-2 rounded-full bg-[#1DA1F2]/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-[#1DA1F2] transition-all hover:bg-[#1DA1F2]/20"
                    >
                      <Twitter className="h-3 w-3" />
                      Share Full Report (X)
                    </button>
                    {comparisonData.map(d => (
                      <button 
                        key={d.symbol}
                        onClick={() => shareToTwitter(d)}
                        className="flex items-center gap-2 rounded-full bg-white/5 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-gray-400 transition-all hover:bg-white/10 hover:text-[#1DA1F2]"
                      >
                        <Twitter className="h-3 w-3" />
                        ${d.symbol}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              {comparisonData.length > 0 && (
                <motion.section 
                  key="results"
                  variants={containerVariants}
                  initial="hidden"
                  animate="visible"
                  exit={{ opacity: 0, transition: { duration: 0.2 } }}
                  className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
                >
                  {/* Card 1: Comparative Predictions */}
                  <motion.div variants={itemVariants} className="glass glass-hover rounded-xl p-8 transition-all duration-500">
                    <div className="mb-6 flex items-start justify-between">
                      <span className="text-[10px] font-semibold tracking-[0.1em] uppercase text-gray-400">Market Prediction</span>
                      <Sparkles className="h-5 w-5 text-primary" />
                    </div>
                    <div className="space-y-6">
                      {comparisonData.map(d => (
                        <div key={d.symbol} className="flex flex-col border-l-2 border-white/5 pl-4">
                          <span className="text-[10px] font-black tracking-widest text-gray-500 uppercase">{d.symbol}</span>
                          <span className={`text-2xl font-black tracking-tighter uppercase ${getPredictionColor(d.prediction)}`}>
                            {d.prediction}
                          </span>
                        </div>
                      ))}
                    </div>
                  </motion.div>

                  {/* Card 2: Confidence Matrix */}
                  <motion.div variants={itemVariants} className="glass glass-hover rounded-xl p-8 transition-all duration-500">
                    <div className="mb-6 flex items-start justify-between">
                      <span className="text-[10px] font-semibold tracking-[0.1em] uppercase text-gray-400">AI Confidence</span>
                      <Brain className="h-5 w-5 text-secondary" />
                    </div>
                    <div className="space-y-6">
                      {comparisonData.map(d => (
                        <div key={d.symbol} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black tracking-widest text-gray-500 uppercase">{d.symbol}</span>
                            <span className="text-xl font-bold text-white tracking-widest">{d.confidence.toFixed(2)}</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${d.confidence * 100}%` }}
                              className="h-full rounded-full bg-gradient-to-r from-primary to-secondary"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>

                  {/* Card 3: Metrics Side-by-Side */}
                  <motion.div variants={itemVariants} className="glass glass-hover rounded-xl p-6 transition-all duration-500 md:col-span-2 lg:col-span-1">
                    <div className="mb-6 flex items-start justify-between">
                      <span className="text-[10px] font-semibold tracking-[0.1em] uppercase text-gray-400">Comparative Metrics</span>
                      <Activity className="h-5 w-5 text-tertiary" />
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-white/5 text-[10px] font-bold uppercase tracking-widest text-gray-500">
                            <th className="pb-4 pr-2">Asset</th>
                            <th className="pb-4 px-2">Price</th>
                            <th className="pb-4 px-2">Rate</th>
                            <th className="pb-4 pl-2">Sent.</th>
                          </tr>
                        </thead>
                        <tbody className="text-white">
                          {comparisonData.map(d => (
                            <tr key={d.symbol} className="border-b border-white/5 last:border-none">
                              <td className="py-4 pr-2 font-black tracking-widest uppercase text-primary">{d.symbol}</td>
                              <td className="py-4 px-2 tabular-nums">${d.live_data.stock_price.toLocaleString()}</td>
                              <td className="py-4 px-2 tabular-nums">{d.live_data.interest_rate}%</td>
                              <td className="py-4 pl-2 tabular-nums">{d.live_data.polymarket_sentiment.toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </motion.div>

                  {/* Combined Signals */}
                  <motion.div variants={itemVariants} className="glass glass-hover rounded-xl p-8 transition-all duration-500 lg:col-span-1">
                    <div className="mb-6 flex items-start justify-between">
                      <span className="text-[10px] font-semibold tracking-[0.1em] uppercase text-gray-400">Key Intelligence</span>
                      <BarChart3 className="h-5 w-5 text-primary" />
                    </div>
                    <div className="space-y-8">
                      {comparisonData.map(d => (
                        <div key={d.symbol} className="space-y-4">
                          <div className="text-[10px] font-black tracking-[0.3em] uppercase text-gray-500 border-b border-white/10 pb-1">{d.symbol}</div>
                          <ul className="space-y-2">
                            {d.key_signals && d.key_signals.length > 0 ? d.key_signals.slice(0, 6).map((sig, i) => (
                              <li key={i} className="flex items-start gap-2 text-[11px] leading-relaxed text-gray-400">
                                <ArrowUp className="mt-1 h-3 w-3 shrink-0 text-primary" />
                                {sig}
                              </li>
                            )) : (
                              <li className="text-[11px] italic text-gray-600">Collecting signals...</li>
                            )}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </motion.div>

                  {/* Combined Risks */}
                  <motion.div variants={itemVariants} className="glass glass-hover rounded-xl p-8 transition-all duration-500 lg:col-span-1">
                    <div className="mb-6 flex items-start justify-between">
                      <span className="text-[10px] font-semibold tracking-[0.1em] uppercase text-gray-400">Risk Mitigation</span>
                      <AlertTriangle className="h-5 w-5 text-error" />
                    </div>
                    <div className="space-y-8">
                      {comparisonData.map(d => (
                        <div key={d.symbol} className="space-y-4">
                          <div className="text-[10px] font-black tracking-[0.3em] uppercase text-gray-500 border-b border-white/10 pb-1">{d.symbol}</div>
                          <ul className="space-y-2">
                            {d.risk_factors && d.risk_factors.length > 0 ? d.risk_factors.slice(0, 6).map((risk, i) => (
                              <li key={i} className="flex items-start gap-2 text-[11px] leading-relaxed text-gray-400">
                                <Minus className="mt-1 h-3 w-3 shrink-0 text-error" />
                                {risk}
                              </li>
                            )) : (
                              <li className="text-[11px] italic text-gray-600">Assessing risks...</li>
                            )}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                </motion.section>
              )}
            </motion.div>
          ) : (
            <motion.div 
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex min-h-[400px] flex-col items-center justify-center gap-4 text-on-surface-variant"
            >
              <Loader2 className="h-12 w-12 animate-spin text-primary" />
              <p className="font-medium tracking-widest uppercase">Synthesizing Alpha Intelligence...</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Decorative Background Element */}
        <div className="pointer-events-none fixed top-1/2 left-1/2 -z-10 h-[800px] w-[800px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/5 blur-[120px]"></div>
      </main>

      {/* Footer */}
      <footer className="mt-32 w-full border-t border-white/5 bg-background font-sans text-xs tracking-wide uppercase text-gray-500">
        <div className="mx-auto flex max-w-(--spacing-container-max) flex-col items-center justify-between gap-4 px-8 py-12 md:flex-row">
          <div className="flex gap-8">
          </div>
          <div>Built with AI • SignalX © 2026</div>
          <div className="flex items-center gap-4">
            <Rss className="h-5 w-5" />
            <Globe className="h-5 w-5" />
          </div>
        </div>
      </footer>
    </div>
  );
}
