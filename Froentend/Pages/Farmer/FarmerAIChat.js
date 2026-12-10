// Pages/Farmer/FarmerAIChat.js
import React, { useState, useRef, useEffect } from "react";
import { View, TouchableOpacity, FlatList, StatusBar, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet, Animated } from "react-native";
import { Text, TextInput } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useFonts, Poppins_400Regular, Poppins_500Medium,
  Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";
import { Ionicons } from "@expo/vector-icons";
import { FARMER_URL } from "../../config";
import { useSession } from "../../context/AuthContext";

const THEME = {
  primary:"#4a6741", primaryBg:"#e8f5e9", primaryDark:"#2d4a28",
  gold:"#b07d00", amberBg:"#fff8e1",
  bg:"#f7f9f4", card:"#ffffff", border:"#dce8dc",
  textDark:"#1c3d1a", textMid:"#4a6741", textLight:"#7a9e76",
  userBubble:"#4a6741", aiBubble:"#ffffff",
};

// The system prompt now lives server-side only (Backend/farmer-service/routes/aiChat.js)
// — never ship it (or the API key) inside the app.

// ─── QUICK QUESTION SUGGESTIONS ───────────────────────────────────────────────
const SUGGESTIONS = [
  { icon:"📊", label:"Selling advice", isAgent: true },
  { icon:"🥬", label:"Freshness plan", isFreshnessAgent: true },
  { icon:"🐛", label:"Pest problem",   query:"My vegetable leaves have holes and yellowing. What pests could this be?" },
  { icon:"🌱", label:"Soil health",    query:"How do I improve my soil quality for better vegetable growth?" },
  { icon:"💧", label:"Irrigation",     query:"How often should I water carrots during the dry season?" },
  { icon:"💰", label:"Best price",     query:"When is the best time to sell vegetables for maximum price?" },
  { icon:"🌿", label:"Organic tips",   query:"How can I grow vegetables organically without chemical pesticides?" },
  { icon:"🌦️", label:"Season advice",  query:"What vegetables should I plant during the Maha season?" },
];

// ─── MESSAGE BUBBLE ───────────────────────────────────────────────────────────
function MessageBubble({ message, isLast }) {
  const isUser = message.role === "user";
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <Animated.View style={[
      styles.bubbleWrap,
      isUser ? styles.bubbleWrapUser : styles.bubbleWrapAI,
      { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
    ]}>
      {!isUser && (
        <View style={styles.aiAvatar}>
          <Text style={{ fontSize: 14 }}>🌿</Text>
        </View>
      )}
      <View style={[
        styles.bubble,
        isUser ? styles.bubbleUser : styles.bubbleAI,
      ]}>
        {!isUser && (
          <Text style={styles.botName}>FreshBot</Text>
        )}
        <Text style={[styles.bubbleText, isUser && styles.bubbleTextUser]}>
          {message.content}
        </Text>
        <Text style={[styles.bubbleTime, isUser && { color: "rgba(255,255,255,0.6)" }]}>
          {message.time}
        </Text>
      </View>
    </Animated.View>
  );
}

// ─── TYPING INDICATOR ────────────────────────────────────────────────────────
function TypingIndicator() {
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = (dot, delay) => Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(dot, { toValue: -6, duration: 300, useNativeDriver: true }),
        Animated.timing(dot, { toValue: 0,  duration: 300, useNativeDriver: true }),
        Animated.delay(600),
      ])
    ).start();
    anim(dot1, 0);
    anim(dot2, 150);
    anim(dot3, 300);
  }, []);

  return (
    <View style={styles.bubbleWrapAI}>
      <View style={styles.aiAvatar}>
        <Text style={{ fontSize: 14 }}>🌿</Text>
      </View>
      <View style={[styles.bubble, styles.bubbleAI, { paddingVertical: 14 }]}>
        <View style={{ flexDirection:"row", gap: 5, alignItems:"center" }}>
          {[dot1, dot2, dot3].map((dot, i) => (
            <Animated.View
              key={i}
              style={[styles.typingDot, { transform: [{ translateY: dot }] }]}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function FarmerAIChat({ navigation, route }) {
  const session = useSession(route);
  const { farmerName, initialQuery, runFreshnessAgent } = route?.params || {};
  const { token, farmerId, district } = session;

  const [messages,  setMessages]  = useState([
    {
      id: "welcome",
      role: "assistant",
      content: "ආයුබෝවන්! 🌿 මම FreshBot, ඔබේ AI ගොවිතැන් සහාය. ගොවිතැන් ගැන ඕනෑම ප්‍රශ්නයක් අහන්න - රෝග, කෘමි, කාලගුණ, ගොවිතැන් ක්‍රම හෝ වෙළෙඳ මිල ගැන!\n\n_Welcome! I'm FreshBot, your AI farming assistant. Ask me anything about crops, pests, weather, farming methods, or market prices!_",
      time: now(),
    },
  ]);
  const [input,    setInput]    = useState("");
  const [loading,  setLoading]  = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [verdicts, setVerdicts] = useState([]); // Selling Assistant Agent: SELL_NOW / WAIT / FIND_BUYER per listing

  const flatListRef = useRef(null);
  const inputRef    = useRef(null);
  const insets      = useSafeAreaInsets();

  const [fontsLoaded] = useFonts({
    Poppins_400Regular, Poppins_500Medium,
    Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
  });

  function now() {
    return new Date().toLocaleTimeString("en-LK", { hour:"2-digit", minute:"2-digit" });
  }

  useEffect(() => {
    if (messages.length > 1) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages]);

  useEffect(() => {
    if (!farmerId) return;
    (async () => {
      try {
        const res  = await fetch(`${FARMER_URL}/api/ai/verdicts?farmerId=${farmerId}&district=${encodeURIComponent(district || "")}`, {
          headers: { "ngrok-skip-browser-warning": "true", Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success) setVerdicts(data.data);
      } catch {
        // non-critical — badges just won't show
      }
    })();
  }, [farmerId, district]);

  // ─── SEND MESSAGE ──────────────────────────────────────────────────────────
  async function sendMessage(text) {
    const userText = (text || input).trim();
    if (!userText || loading) return;

    setInput("");
    setShowSuggestions(false);

    const userMsg = {
      id:      Date.now().toString(),
      role:    "user",
      content: userText,
      time:    now(),
    };

    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    try {
      // Build conversation history for API (exclude welcome message)
      const history = messages
        .filter(m => m.id !== "welcome")
        .map(m => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content }));

      history.push({ role: "user", content: userText });

      const res  = await fetch(`${FARMER_URL}/api/ai/chat`, {
        method:  "POST",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
          Authorization:  `Bearer ${token}`,
        },
        body: JSON.stringify({ messages: history }),
      });
      const data = await res.json();
      const responseText = data.content?.[0]?.text || data.error || "Sorry, I could not get a response.";

      const aiMsg = {
        id:      Date.now().toString() + "_ai",
        role:    "assistant",
        content: responseText,
        time:    now(),
      };

      setMessages(prev => [...prev, aiMsg]);

    } catch (err) {
      setMessages(prev => [...prev, {
        id:      Date.now().toString() + "_err",
        role:    "assistant",
        content: "Sorry, I'm having trouble connecting. Please check your internet connection and try again.\n\n_සමාවෙන්න, සම්බන්ධතා ගැටලුවක් ඇත. නැවත උත්සාහ කරන්න._",
        time:    now(),
      }]);
    } finally {
      setLoading(false);
    }
  }

  // Auto-ask a pre-filled question when navigated here with one (e.g. the
  // Government Subsidy Quick-Ask card on the dashboard). Runs once.
  useEffect(() => {
    if (initialQuery) {
      sendMessage(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── AI SELLING ASSISTANT AGENT ──────────────────────────────────────────
  // Pulls the farmer's real listings + real ML predictions on the server,
  // then asks Claude to turn that into a short selling strategy.
  async function getSellingAdvice() {
    if (loading || !farmerId) return;
    setShowSuggestions(false);
    setMessages(prev => [...prev, {
      id: Date.now().toString() + "_req",
      role: "user",
      content: "📊 Get selling advice based on my current listings",
      time: now(),
    }]);
    setLoading(true);
    try {
      const res  = await fetch(`${FARMER_URL}/api/ai/selling-advice`, {
        method:  "POST",
        headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "true", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ farmerId, district }),
      });
      const data = await res.json();
      if (data.verdicts) setVerdicts(data.verdicts);
      const responseText = data.content?.[0]?.text || data.error || "Sorry, I could not generate selling advice.";
      setMessages(prev => [...prev, {
        id: Date.now().toString() + "_ai",
        role: "assistant",
        content: responseText,
        time: now(),
      }]);
    } catch {
      setMessages(prev => [...prev, {
        id: Date.now().toString() + "_err",
        role: "assistant",
        content: "Sorry, I'm having trouble connecting. Please check your internet connection and try again.",
        time: now(),
      }]);
    } finally {
      setLoading(false);
    }
  }

  // ─── AI FRESHNESS ADVISOR AGENT ──────────────────────────────────────────
  // Real harvest-age data computed on the server; Claude turns it into a
  // concrete bilingual action plan for aging/at-risk listings.
  async function getFreshnessAdvice() {
    if (loading || !farmerId) return;
    setShowSuggestions(false);
    setMessages(prev => [...prev, {
      id: Date.now().toString() + "_req",
      role: "user",
      content: "🥬 Get an action plan for my aging listings",
      time: now(),
    }]);
    setLoading(true);
    try {
      const res  = await fetch(`${FARMER_URL}/api/ai/freshness-advice`, {
        method:  "POST",
        headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "true", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ farmerId }),
      });
      const data = await res.json();
      const responseText = data.content?.[0]?.text || data.error || "Sorry, I could not generate freshness advice.";
      setMessages(prev => [...prev, {
        id: Date.now().toString() + "_ai",
        role: "assistant",
        content: responseText,
        time: now(),
      }]);
    } catch {
      setMessages(prev => [...prev, {
        id: Date.now().toString() + "_err",
        role: "assistant",
        content: "Sorry, I'm having trouble connecting. Please check your internet connection and try again.",
        time: now(),
      }]);
    } finally {
      setLoading(false);
    }
  }

  // Auto-run the Freshness Advisor Agent when navigated here from the
  // dashboard's "Get AI Action Plan" button. Runs once.
  useEffect(() => {
    if (runFreshnessAgent) {
      getFreshnessAdvice();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!fontsLoaded) return null;

  // ─── RENDER ────────────────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.primaryDark} />

      {/* ── HEADER ────────────────────────────────────────────────────── */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity accessibilityLabel="Back" onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <View style={styles.headerAvatar}>
            <Text style={{ fontSize: 18 }}>🌿</Text>
          </View>
          <View>
            <Text style={styles.headerName}>FreshBot</Text>
            <View style={styles.onlineRow}>
              <View style={styles.onlineDot} />
              <Text style={styles.onlineText}>AI Farming Assistant</Text>
            </View>
          </View>
        </View>
        <TouchableOpacity
          onPress={() => {
            setMessages([{
              id: "welcome",
              role: "assistant",
              content: "ආයුබෝවන්! 🌿 නව සංවාදයක් ආරම්භ කළා.\n\n_Started a new conversation. How can I help you today?_",
              time: now(),
            }]);
            setShowSuggestions(true);
          }}
          style={styles.clearBtn}
        >
          <Ionicons name="refresh-outline" size={20} color="rgba(255,255,255,0.8)" />
        </TouchableOpacity>
      </View>

      {/* ── MESSAGES ──────────────────────────────────────────────────── */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={m => m.id}
          contentContainerStyle={styles.messageList}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          renderItem={({ item, index }) => (
            <MessageBubble message={item} isLast={index === messages.length - 1} />
          )}
          ListHeaderComponent={
            verdicts.length > 0 ? (
              <View style={{ marginBottom: 14, gap: 8 }}>
                <Text style={{ fontSize: 12, fontFamily: "Poppins_700Bold", color: "#4a6741", marginLeft: 4 }}>
                  🤖 Selling Assistant — your listings
                </Text>
                {verdicts.map(v => {
                  const cfg = {
                    SELL_NOW:   { bg: "#fdecea", color: "#c0392b", label: "SELL NOW",   icon: "flash" },
                    WAIT:       { bg: "#fff8e1", color: "#b07d00", label: "WAIT",       icon: "time-outline" },
                    FIND_BUYER: { bg: "#e3f2fd", color: "#1565c0", label: "FIND BUYER", icon: "search-outline" },
                  }[v.verdict];
                  return (
                    <View key={v.vegetableId} style={{
                      flexDirection: "row", alignItems: "center", gap: 10,
                      backgroundColor: "#fff", borderRadius: 12, padding: 12,
                      borderWidth: 1, borderColor: "#e0ede0",
                    }}>
                      <View style={{
                        paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14,
                        backgroundColor: cfg.bg, flexDirection: "row", alignItems: "center", gap: 4,
                      }}>
                        <Ionicons name={cfg.icon} size={12} color={cfg.color} />
                        <Text style={{ fontSize: 10, fontFamily: "Poppins_700Bold", color: cfg.color }}>
                          {cfg.label}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13, fontFamily: "Poppins_700Bold", color: "#1c3d1a" }}>
                          {v.vegetable} · Rs {v.currentPrice}/kg
                        </Text>
                        <Text style={{ fontSize: 11, fontFamily: "Poppins_400Regular", color: "#7a9e76", marginTop: 1 }}>
                          Listed {v.daysListed} day(s){v.trend ? ` · trend ${v.trend}` : ""}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : null
          }
          ListFooterComponent={
            loading ? <TypingIndicator /> : null
          }
        />

        {/* ── QUICK SUGGESTIONS ─────────────────────────────────────── */}
        {showSuggestions && !loading && (
          <View style={styles.suggestionsWrap}>
            <Text style={styles.suggestionsLabel}>Quick questions</Text>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              data={SUGGESTIONS}
              keyExtractor={s => s.label}
              contentContainerStyle={{ paddingHorizontal: 14, gap: 8 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.suggestionChip}
                  onPress={() => item.isAgent ? getSellingAdvice() : item.isFreshnessAgent ? getFreshnessAdvice() : sendMessage(item.query)}
                  activeOpacity={0.75}
                >
                  <Text style={{ fontSize: 14 }}>{item.icon}</Text>
                  <Text style={styles.suggestionText}>{item.label}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        )}

        {/* ── INPUT BAR ─────────────────────────────────────────────── */}
        <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <TouchableOpacity
            style={styles.suggestionToggle}
            onPress={() => setShowSuggestions(s => !s)}
          >
            <Ionicons
              name={showSuggestions ? "chevron-down" : "apps-outline"}
              size={20}
              color={THEME.textLight}
            />
          </TouchableOpacity>

          <TextInput
            ref={inputRef}
            style={styles.textInput}
            value={input}
            onChangeText={setInput}
            placeholder="ගොවිතැන් ගැන ප්‍රශ්නයක් අහන්න..."
            placeholderTextColor={THEME.textLight}
            multiline
            maxLength={500}
            returnKeyType="send"
            onFocus={() => {
              setShowSuggestions(false);
              setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 250);
            }}
            onSubmitEditing={() => sendMessage()}
          />

          <TouchableOpacity
            style={[styles.sendBtn, (!input.trim() || loading) && styles.sendBtnDisabled]}
            onPress={() => sendMessage()}
            disabled={!input.trim() || loading}
            activeOpacity={0.8}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            {loading
              ? <ActivityIndicator size="small" color="#fff" />
              : <Ionicons name="send" size={18} color="#fff" />
            }
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f0f4f0" },

  // Header
  header: {
    backgroundColor: THEME.primaryDark,
    flexDirection:"row", alignItems:"center",
    paddingHorizontal: 16, paddingBottom: 14,
    gap: 12,
  },
  backBtn:    {},
  headerInfo: { flex: 1, flexDirection:"row", alignItems:"center", gap: 10 },
  headerAvatar: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: THEME.primaryBg,
    alignItems:"center", justifyContent:"center",
  },
  headerName:  { fontSize: 15, fontFamily:"Poppins_700Bold", color:"#fff" },
  onlineRow:   { flexDirection:"row", alignItems:"center", gap: 5, marginTop: 1 },
  onlineDot:   { width: 7, height: 7, borderRadius: 4, backgroundColor:"#69f0ae" },
  onlineText:  { fontSize: 11, fontFamily:"Poppins_400Regular", color:"rgba(255,255,255,0.7)" },
  clearBtn:    { padding: 6 },

  // Messages
  messageList: { padding: 14, gap: 4, paddingBottom: 8 },

  bubbleWrap:     { flexDirection:"row", alignItems:"flex-end", marginBottom: 10, gap: 8 },
  bubbleWrapUser: { justifyContent:"flex-end" },
  bubbleWrapAI:   { justifyContent:"flex-start" },

  aiAvatar: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: THEME.primaryBg,
    alignItems:"center", justifyContent:"center",
    flexShrink: 0,
  },

  bubble: {
    maxWidth:"78%", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10,
  },
  bubbleUser: {
    backgroundColor: THEME.userBubble,
    borderBottomRightRadius: 4,
  },
  bubbleAI: {
    backgroundColor: THEME.aiBubble,
    borderBottomLeftRadius: 4,
    borderWidth: 1, borderColor: THEME.border,
  },

  botName: {
    fontSize: 10, fontFamily:"Poppins_600SemiBold",
    color: THEME.textLight, marginBottom: 4,
  },
  bubbleText: {
    fontSize: 13, fontFamily:"Poppins_400Regular",
    color: THEME.textDark, lineHeight: 20,
  },
  bubbleTextUser: { color:"#fff" },
  bubbleTime: {
    fontSize: 9, fontFamily:"Poppins_400Regular",
    color: THEME.textLight, marginTop: 4, alignSelf:"flex-end",
  },

  // Typing dots
  typingDot: {
    width: 7, height: 7, borderRadius: 4,
    backgroundColor: THEME.textLight,
  },

  // Suggestions
  suggestionsWrap: {
    paddingTop: 8, paddingBottom: 4,
    backgroundColor:"#f0f4f0",
  },
  suggestionsLabel: {
    fontSize: 11, fontFamily:"Poppins_500Medium",
    color: THEME.textLight, paddingHorizontal: 18, marginBottom: 6,
  },
  suggestionChip: {
    flexDirection:"row", alignItems:"center", gap: 6,
    backgroundColor: THEME.card,
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1, borderColor: THEME.border,
  },
  suggestionText: {
    fontSize: 12, fontFamily:"Poppins_500Medium", color: THEME.textMid,
  },

  // Input bar
  inputBar: {
    flexDirection:"row", alignItems:"flex-end",
    paddingHorizontal: 12, paddingVertical: 10,
    backgroundColor: THEME.card,
    borderTopWidth: 1, borderTopColor: THEME.border,
    gap: 8,
  },
  suggestionToggle: { padding: 8, marginBottom: 2 },
  textInput: {
    flex: 1,
    backgroundColor:"#f7f9f4",
    borderRadius: 22, borderWidth: 1, borderColor: THEME.border,
    paddingHorizontal: 16, paddingVertical: 10,
    fontSize: 13, fontFamily:"Poppins_400Regular",
    color: THEME.textDark, maxHeight: 100,
  },
  sendBtn: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: THEME.primary,
    alignItems:"center", justifyContent:"center",
  },
  sendBtnDisabled: { backgroundColor: THEME.textLight },
});