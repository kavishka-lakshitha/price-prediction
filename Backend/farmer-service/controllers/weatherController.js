// controllers/weatherController.js
// "Today's Weather" widget for the farmer dashboard — live weather from the
// free Open-Meteo API (no key needed), same district coordinates the ML
// service uses, so the numbers here match what the price prediction model
// actually sees.

const DISTRICT_COORDS = {
  Ampara: [7.30, 81.68], Anuradhapura: [8.31, 80.40], Badulla: [6.99, 81.06],
  Batticaloa: [7.72, 81.70], Colombo: [6.93, 79.85], Galle: [6.05, 80.22],
  Gampaha: [7.09, 80.00], Hambantota: [6.12, 81.12], Jaffna: [9.66, 80.02],
  Kalutara: [6.58, 79.96], Kandy: [7.29, 80.63], Kegalle: [7.25, 80.35],
  Kilinochchi: [9.40, 80.40], Kurunegala: [7.48, 80.36], Mannar: [8.98, 79.90],
  Matale: [7.47, 80.62], Matara: [5.95, 80.55], Monaragala: [6.87, 81.35],
  Mullaitivu: [9.27, 80.81], "Nuwara Eliya": [6.97, 80.77], Polonnaruwa: [7.94, 81.00],
  Puttalam: [8.03, 79.83], Ratnapura: [6.68, 80.40], Trincomalee: [8.57, 81.23],
  Vavuniya: [8.75, 80.50],
};

const FALLBACK = { temperature: 28, humidity: 75, rainfall: 40 };

function farmingTip(temperature, humidity, rainfall) {
  if (rainfall > 15) {
    return {
      icon: "rainy",
      tip: "Rain expected today — hold off on spraying pesticides and protect harvested produce from moisture.",
    };
  }
  if (temperature > 33) {
    return {
      icon: "sunny",
      tip: "High heat today — water crops early morning or evening to reduce evaporation loss.",
    };
  }
  if (humidity > 85) {
    return {
      icon: "cloudy",
      tip: "High humidity — watch for fungal disease risk, especially on leafy vegetables.",
    };
  }
  return {
    icon: "partly-sunny",
    tip: "Good conditions today for regular field work and harvesting.",
  };
}

// GET /api/weather?district=Colombo
const getWeather = async (req, res) => {
  const { district } = req.query;
  if (!district) return res.status(400).json({ success: false, error: "district is required." });

  const coords = DISTRICT_COORDS[district];
  let weather = FALLBACK;
  let source = "estimated";

  if (coords) {
    try {
      const [lat, lon] = coords;
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation`;
      const resp = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (resp.ok) {
        const data = await resp.json();
        weather = {
          temperature: data.current?.temperature_2m ?? FALLBACK.temperature,
          humidity: data.current?.relative_humidity_2m ?? FALLBACK.humidity,
          rainfall: data.current?.precipitation ?? FALLBACK.rainfall,
        };
        source = "live";
      }
    } catch {
      // keep fallback
    }
  }

  const { icon, tip } = farmingTip(weather.temperature, weather.humidity, weather.rainfall);

  res.json({
    success: true,
    data: { district, ...weather, icon, tip, source },
  });
};

module.exports = { getWeather };