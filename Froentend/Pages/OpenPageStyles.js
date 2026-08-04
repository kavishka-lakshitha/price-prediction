import { StyleSheet } from "react-native";

export const openPageStyles = StyleSheet.create({
  background: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  container: {
    flex: 1,
    justifyContent: "center",
  },
  title: {
    color: "#000000", // main title
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "left",
    marginTop: -350,
    marginBottom: 5,
  },
  greenText: {
    color: "#22c55e", // Tailwind green-500
  },
  subtitle: {
    color: "#111827", // soft black / dark gray
    fontSize: 18,
    marginTop: 8,
    textAlign: "left",
  },

  // Get Started Button
  getStartedButton: {
    width: 350,
    height: 65,
    borderRadius: 40,
    backgroundColor: "#22c55e", // green button
    justifyContent: "center",
    alignItems: "center",
    position: "absolute",
    bottom: 160,

    // Professional button shadow
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 8, // for Android shadow

    // Optional: subtle scale on press (works in TouchableOpacity)
    transform: [{ scale: 1 }],
  },

  getStartedText: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "bold",
    textAlign: "center",
    letterSpacing: 1,
  },

    button: {
    width: 350,                  // button width
    height: 65,                  // button height
    borderRadius: 40,            // rounded corners
    backgroundColor: "#22c55e",  // green color
    justifyContent: "center",    // vertical center
    alignItems: "center",        // horizontal center
    shadowColor: "#000",         // shadow for iOS
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 8,   
    bottom:-350,             // shadow for Android
  },

  buttonText: {
    color: "#ffffff",            // white text
    fontSize: 20,                // text size
    fontWeight: "bold",          // bold text
    textAlign: "center",         // center text
    letterSpacing: 1,            // space between letters
  },


});