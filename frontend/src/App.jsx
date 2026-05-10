import { useState } from "react";

function App() {
  const [medicine, setMedicine] = useState("");
  const [food, setFood] = useState("");
  const [detectedMeds, setDetectedMeds] = useState([]);

  // 🎤 VOICE INPUT
  const handleVoiceInput = () => {
    if (!("webkitSpeechRecognition" in window)) {
      alert("Speech Recognition not supported in this browser");
      return;
    }

    const recognition = new window.webkitSpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.start();
    console.log("🎤 Listening...");

    recognition.onresult = async (event) => {
      const transcript = event.results[0][0].transcript;
      console.log("Heard:", transcript);

      try {
        const response = await fetch(
          "http://127.0.0.1:8000/parse-voice-query",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ audio_text: transcript }),
          }
        );

        const data = await response.json();
        console.log("Parsed:", data);

        if (data.medicine) setMedicine(data.medicine);
        if (data.food) setFood(data.food);

      } catch (err) {
        console.error("Voice API error:", err);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      console.warn("Voice error:", event.error);
    };

    recognition.onend = () => {
      console.log("🎤 Voice stopped");
    };
  };

  // 📸 PRESCRIPTION UPLOAD (FIXED)
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.readAsDataURL(file);

    reader.onloadend = async () => {
      const base64 = reader.result.split(",")[1];

      try {
        const response = await fetch(
          "http://127.0.0.1:8000/scan-prescription",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ image_b64: base64 }),
          }
        );

        const data = await response.json();
        console.log("Prescription result:", data);

        // ✅ FIX: correct key
        if (data.detected_medicines) {
          setDetectedMeds(data.detected_medicines);
          setMedicine(data.detected_medicines[0] || "");
        }

      } catch (err) {
        console.error("Upload error:", err);
      }
    };
  };

  return (
    <div style={{ padding: "20px", fontFamily: "Arial" }}>
      <h2>💊 MediMeal AI</h2>

      {/* Medicine Input */}
      <input
        placeholder="Medicine"
        value={medicine}
        onChange={(e) => setMedicine(e.target.value)}
      />
      <br /><br />

      {/* Food Input */}
      <input
        placeholder="Food"
        value={food}
        onChange={(e) => setFood(e.target.value)}
      />
      <br /><br />

      {/* Voice Button */}
      <button onClick={handleVoiceInput}>🎤 Voice Input</button>

      <br /><br />

      {/* File Upload */}
      <input type="file" onChange={handleFileUpload} />

      <br /><br />

      {/* 🔥 SHOW DETECTED MEDICINES */}
      {detectedMeds.length > 0 && (
        <div>
          <h4>Detected Medicines:</h4>
          <ul>
            {detectedMeds.map((med, index) => (
              <li key={index}>{med}</li>
            ))}
          </ul>
        </div>
      )}

      <br />

      {/* Action Button */}
      <button>Check Safety</button>
    </div>
  );
}

export default App;