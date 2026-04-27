import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  ShieldAlert, 
  ShieldCheck, 
  Info, 
  Mic, 
  Camera, 
  Search, 
  History,
  AlertCircle,
  Clock,
  RefreshCw,
  Plus
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const App = () => {
  const [medicine, setMedicine] = useState('');
  const [food, setFood] = useState('');
  const [condition, setCondition] = useState('General');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);

  const handleCheck = async (e) => {
    e?.preventDefault();
    if (!medicine || !food) return;

    setLoading(true);
    setError(null);
    try {
      const response = await axios.post('/api/check-interaction', {
        medicine_name: medicine,
        food_item: food,
        health_condition: condition
      });
      setResult(response.data);
      setHistory(prev => [response.data, ...prev.slice(0, 4)]);
    } catch (err) {
      setError("Failed to check interaction. Please ensure the backend is running.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getRiskColor = (level) => {
    switch (level) {
      case 'Dangerous': return 'text-error bg-error/10 border-error/20';
      case 'Caution': return 'text-warning bg-warning/10 border-warning/20';
      default: return 'text-success bg-success/10 border-success/20';
    }
  };

  return (
    <div className="min-h-screen bg-background pb-12">
      {/* Header */}
      <header className="bg-white border-b border-surface-dim sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <ShieldCheck className="text-white w-5 h-5" />
            </div>
            <h1 className="text-xl font-display text-primary">MediMeal AI</h1>
          </div>
          <button className="p-2 text-on-surface-variant hover:bg-surface-dim rounded-full">
            <History className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-8">
        <div className="grid grid-cols-1 md:grid-cols-1 gap-8">
          
          {/* Search Card */}
          <section className="glass-card p-6">
            <h2 className="text-2xl mb-6">Interaction Checker</h2>
            <form onSubmit={handleCheck} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold opacity-70">Medicine Name</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant" />
                    <input 
                      type="text" 
                      placeholder="e.g. Warfarin, Metformin"
                      className="w-full pl-10 pr-4 py-3 bg-surface-container rounded-md border-none focus:ring-2 focus:ring-secondary outline-none"
                      value={medicine}
                      onChange={(e) => setMedicine(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold opacity-70">Food Item</label>
                  <div className="relative">
                    <RefreshCw className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant" />
                    <input 
                      type="text" 
                      placeholder="e.g. Spinach, Milk"
                      className="w-full pl-10 pr-4 py-3 bg-surface-container rounded-md border-none focus:ring-2 focus:ring-secondary outline-none"
                      value={food}
                      onChange={(e) => setFood(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-2">
                <div className="flex items-center gap-2">
                  <Mic className="w-5 h-5 text-secondary cursor-pointer hover:scale-110 transition-transform" />
                  <span className="text-xs opacity-60 italic">Voice Input</span>
                </div>
                <div className="flex items-center gap-2 border-l pl-4 border-surface-dim">
                  <Camera className="w-5 h-5 text-secondary cursor-pointer hover:scale-110 transition-transform" />
                  <span className="text-xs opacity-60 italic">Scan Prescription</span>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-between border-t border-surface-dim mt-4">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">Condition:</span>
                  <select 
                    className="bg-surface-container rounded px-2 py-1 text-sm outline-none"
                    value={condition}
                    onChange={(e) => setCondition(e.target.value)}
                  >
                    <option>General</option>
                    <option>Diabetes</option>
                    <option>Pregnancy</option>
                    <option>Kidney Disease</option>
                  </select>
                </div>
                <button 
                  type="submit"
                  disabled={loading}
                  className="btn-primary flex items-center gap-2"
                >
                  {loading ? 'Analyzing...' : 'Check Safety'}
                </button>
              </div>
            </form>
          </section>

          {/* Results Area */}
          <AnimatePresence mode="wait">
            {error && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 bg-error/10 text-error rounded-lg flex items-center gap-3"
              >
                <AlertCircle className="w-5 h-5" />
                <span>{error}</span>
              </motion.div>
            )}

            {result && !loading && (
              <motion.div 
                key={result.medicine + result.food}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                {/* Score Card */}
                <div className={`p-8 rounded-lg border-2 flex flex-col md:flex-row items-center justify-between gap-6 ${getRiskColor(result.risk_level)}`}>
                  <div className="text-center md:text-left">
                    <h3 className="text-lg opacity-80 uppercase tracking-widest mb-1">Safety Score</h3>
                    <div className="text-6xl font-display font-bold">{result.safety_score}%</div>
                    <div className="mt-2 text-xl font-semibold flex items-center gap-2 justify-center md:justify-start">
                      {result.risk_level === 'Safe' ? <ShieldCheck className="w-6 h-6" /> : <ShieldAlert className="w-6 h-6" />}
                      {result.risk_level} Risk
                    </div>
                  </div>
                  <div className="w-32 h-32 relative flex items-center justify-center">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle cx="64" cy="64" r="58" stroke="currentColor" strokeWidth="8" fill="transparent" className="opacity-20" />
                      <circle 
                        cx="64" cy="64" r="58" stroke="currentColor" strokeWidth="8" fill="transparent" 
                        strokeDasharray={364} 
                        strokeDashoffset={364 - (364 * result.safety_score) / 100}
                        strokeLinecap="round"
                        className="transition-all duration-1000 ease-out"
                      />
                    </svg>
                  </div>
                </div>

                {/* Explanation Card */}
                <div className="glass-card p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="mt-1 p-2 bg-secondary/10 rounded-lg">
                      <Info className="w-5 h-5 text-secondary" />
                    </div>
                    <div>
                      <h3 className="text-lg mb-2">Analysis & Recommendation</h3>
                      <p className="text-on-surface-variant leading-relaxed">
                        {result.explanation}
                      </p>
                    </div>
                  </div>

                  {result.side_effects.length > 0 && (
                    <div className="pl-12 space-y-2">
                      <h4 className="text-sm font-bold uppercase tracking-wider text-error">Possible Side Effects</h4>
                      <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {result.side_effects.map((effect, i) => (
                          <li key={i} className="text-sm flex items-center gap-2">
                            <span className="w-1.5 h-1.5 bg-error rounded-full" />
                            {effect}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="bg-surface-container-low p-4 rounded-lg flex items-center gap-4">
                    <Clock className="w-5 h-5 opacity-60" />
                    <div>
                      <span className="text-xs font-bold uppercase block opacity-50">Timing Recommendation</span>
                      <span className="text-sm font-medium">{result.timing_recommendation}</span>
                    </div>
                  </div>

                  {result.safer_alternatives.length > 0 && (
                    <div className="pt-4 border-t border-surface-dim">
                      <h4 className="text-sm font-bold mb-3">Safer Alternatives</h4>
                      <div className="flex flex-wrap gap-2">
                        {result.safer_alternatives.map((alt, i) => (
                          <span key={i} className="px-3 py-1 bg-success/10 text-success rounded-full text-sm font-medium border border-success/20">
                            {alt}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Emergency Alert */}
                {result.emergency_alert && (
                  <div className="p-6 bg-error text-white rounded-lg shadow-lg flex items-center gap-4">
                    <AlertCircle className="w-10 h-10 animate-pulse" />
                    <div>
                      <h4 className="text-xl font-bold mb-1 underline">EMERGENCY ALERT</h4>
                      <p className="text-sm opacity-90">{result.emergency_alert}</p>
                    </div>
                  </div>
                )}
                
                <p className="text-[10px] text-center opacity-40 px-12 leading-tight">
                  {result.disclaimer}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
};

export default App;
